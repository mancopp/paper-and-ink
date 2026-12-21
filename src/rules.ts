import type { Rule } from './settings';

export const OVERRIDE_PROPERTY = 'paper-and-ink';
const OFF_VALUES = new Set(['off', 'none', 'false', 'no']);

export interface NoteInfo {
	path: string;
	tags: readonly string[];
	frontmatter: Readonly<Record<string, unknown>> | undefined;
	isDailyNote: boolean;
}

const normalizeTag = (tag: string) => tag.replace(/^#/, '').toLowerCase();

const normalizeFolder = (folder: string) =>
	folder
		.trim()
		.replace(/\/{2,}/g, '/')
		.replace(/^\/|\/$/g, '');

const withoutExtension = (path: string) => path.replace(/\.[^/.]+$/, '');

function wildcard(pattern: string): RegExp {
	const source = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
	return new RegExp(`^${source}$`, 'i');
}

function property(frontmatter: NoteInfo['frontmatter'], name: string): unknown {
	if (!frontmatter) return undefined;
	const lower = name.toLowerCase();
	const key = Object.keys(frontmatter).find((k) => k.toLowerCase() === lower);
	return key === undefined ? undefined : frontmatter[key];
}

const isSet = (value: unknown) =>
	value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);

function propertyMatches(value: unknown, expected: string): boolean {
	const want = expected.trim().toLowerCase();
	const values: unknown[] = Array.isArray(value) ? value : [value];
	return values.some((v) => isSet(v) && String(v).trim().toLowerCase() === want);
}

export function matches(rule: Rule, note: NoteInfo): boolean {
	switch (rule.type) {
		case 'daily-note':
			return note.isDailyNote;
		case 'folder': {
			const folder = normalizeFolder(rule.folder).toLowerCase();
			return folder === '' || note.path.toLowerCase().startsWith(`${folder}/`);
		}
		case 'tag': {
			const tag = normalizeTag(rule.tag);
			return note.tags.some((t) => {
				const own = normalizeTag(t);
				return own === tag || own.startsWith(`${tag}/`);
			});
		}
		case 'property': {
			const value = property(note.frontmatter, rule.property);
			return rule.value === undefined ? isSet(value) : propertyMatches(value, rule.value);
		}
		case 'file-name': {
			const target = rule.pattern.includes('/') ? note.path : (note.path.split('/').pop() ?? '');
			return wildcard(rule.pattern).test(withoutExtension(target));
		}
	}
}

/** The note's own on/off choice, or undefined when it leaves the decision to the rules. */
export function override(note: NoteInfo): boolean | undefined {
	const value = property(note.frontmatter, OVERRIDE_PROPERTY);
	if (typeof value === 'boolean') return value;
	if (typeof value === 'string' && value.trim()) return !OFF_VALUES.has(value.trim().toLowerCase());
	return undefined;
}

export const matchesRules = (note: NoteInfo, rules: readonly Rule[]) => rules.some((rule) => matches(rule, note));

export function isStyled(note: NoteInfo, rules: readonly Rule[]): boolean {
	return override(note) ?? matchesRules(note, rules);
}

/**
 * The override value that flips a note's look: 'on' or 'off', or null to remove the
 * property when the rules alone already give the flipped result.
 */
export function toggledOverride(note: NoteInfo, rules: readonly Rule[]): 'on' | 'off' | null {
	const target = !isStyled(note, rules);
	// Judge the rules without the override, since a property rule could match the override itself.
	const frontmatter = Object.fromEntries(
		Object.entries(note.frontmatter ?? {}).filter(([key]) => key.toLowerCase() !== OVERRIDE_PROPERTY),
	);
	if (target === matchesRules({ ...note, frontmatter }, rules)) return null;
	return target ? 'on' : 'off';
}
