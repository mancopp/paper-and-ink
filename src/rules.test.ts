import { describe, expect, it } from 'vitest';
import { isStyled, matches, toggledOverride, type NoteInfo } from './rules';
import { DEFAULT_SETTINGS, parseSettings, type Rule } from './settings';
import { DEFAULT_LOOK, SIZE, WEIGHT } from './styles/style';

const note = (over: Partial<NoteInfo> = {}): NoteInfo => ({
	path: 'Journal/2026/Trip notes.md',
	tags: [],
	frontmatter: undefined,
	isDailyNote: false,
	...over,
});

describe('matches', () => {
	it('folder rules include subfolders, ignore case and stray slashes', () => {
		const rule: Rule = { type: 'folder', folder: '/journal/' };
		expect(matches(rule, note())).toBe(true);
		expect(matches(rule, note({ path: 'Journals/x.md' }))).toBe(false);
		expect(matches({ ...rule, folder: '' }, note({ path: 'root.md' }))).toBe(true);
	});

	it('tag rules match nested tags, with or without #', () => {
		const rule: Rule = { type: 'tag', tag: '#Sketch' };
		expect(matches(rule, note({ tags: ['#sketch/ideas'] }))).toBe(true);
		expect(matches(rule, note({ tags: ['sketch'] }))).toBe(true);
		expect(matches(rule, note({ tags: ['#sketchbook'] }))).toBe(false);
	});

	it('property rules match presence, values and list items', () => {
		const present: Rule = { type: 'property', property: 'Mood' };
		const valued: Rule = { type: 'property', property: 'type', value: 'Journal' };
		expect(matches(present, note({ frontmatter: { mood: 'calm' } }))).toBe(true);
		expect(matches(present, note({ frontmatter: { mood: null } }))).toBe(false);
		expect(matches(present, note({ frontmatter: { mood: [] } }))).toBe(false);
		expect(matches(valued, note({ frontmatter: { type: 'journal' } }))).toBe(true);
		expect(matches(valued, note({ frontmatter: { type: ['work', 'journal'] } }))).toBe(true);
		expect(matches(valued, note({ frontmatter: { type: 'journaling' } }))).toBe(false);
	});

	it('file name rules use wildcards on the name, or the path when the pattern has a slash', () => {
		expect(matches({ type: 'file-name', pattern: 'trip *' }, note())).toBe(true);
		expect(matches({ type: 'file-name', pattern: 'Trip notes' }, note())).toBe(true);
		expect(matches({ type: 'file-name', pattern: 'Trip' }, note())).toBe(false);
		expect(matches({ type: 'file-name', pattern: 'Journal/*/Trip?notes' }, note())).toBe(true);
		expect(matches({ type: 'file-name', pattern: 'a.b(c)' }, note({ path: 'a.b(c).md' }))).toBe(true);
	});
});

describe('isStyled', () => {
	const rules: Rule[] = [{ type: 'daily-note' }, { type: 'folder', folder: 'Journal' }];

	it('styles notes that any rule matches', () => {
		expect(isStyled(note({ isDailyNote: true, path: 'x.md' }), rules)).toBe(true);
		expect(isStyled(note(), rules)).toBe(true);
		expect(isStyled(note({ path: 'Other/x.md' }), rules)).toBe(false);
	});

	it('lets the override property win, on or off', () => {
		expect(isStyled(note({ path: 'Other/x.md', frontmatter: { 'Paper-and-ink': 'on' } }), rules)).toBe(true);
		expect(isStyled(note({ path: 'Other/x.md', frontmatter: { 'paper-and-ink': true } }), rules)).toBe(true);
		expect(isStyled(note({ frontmatter: { 'paper-and-ink': 'Off' } }), rules)).toBe(false);
		expect(isStyled(note({ frontmatter: { 'paper-and-ink': false } }), rules)).toBe(false);
	});

	it('ignores an empty override', () => {
		expect(isStyled(note({ frontmatter: { 'paper-and-ink': '' } }), rules)).toBe(true);
		expect(isStyled(note({ path: 'Other/x.md', frontmatter: { 'paper-and-ink': null } }), rules)).toBe(false);
	});
});

describe('toggledOverride', () => {
	const rules: Rule[] = [{ type: 'folder', folder: 'Journal' }];

	it('turns on a note that no rule matches', () => {
		expect(toggledOverride(note({ path: 'Other/x.md' }), rules)).toBe('on');
	});

	it('turns off a note that a rule matches', () => {
		expect(toggledOverride(note(), rules)).toBe('off');
	});

	it('removes an override once the rules give the flipped result', () => {
		expect(toggledOverride(note({ path: 'Other/x.md', frontmatter: { 'paper-and-ink': 'on' } }), rules)).toBeNull();
		expect(toggledOverride(note({ frontmatter: { 'Paper-and-ink': false } }), rules)).toBeNull();
	});

	it('keeps an override when the rules agree with the current look', () => {
		expect(toggledOverride(note({ frontmatter: { 'paper-and-ink': 'on' } }), rules)).toBe('off');
		expect(toggledOverride(note({ path: 'Other/x.md', frontmatter: { 'paper-and-ink': 'off' } }), rules)).toBe('on');
	});

	it('judges the rules without the override property itself', () => {
		const own: Rule[] = [{ type: 'property', property: 'paper-and-ink' }];
		expect(toggledOverride(note({ frontmatter: { 'paper-and-ink': 'off' } }), own)).toBe('on');
	});
});

describe('parseSettings', () => {
	it('falls back to defaults for missing or malformed data', () => {
		expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(parseSettings({ enabled: 'yes', rules: 'x' })).toEqual({ ...DEFAULT_SETTINGS, welcomed: true });
	});

	it('keeps valid rules and drops broken ones', () => {
		const settings = parseSettings({
			enabled: false,
			rules: [{ type: 'tag', tag: 'sketch', style: 'kraft' }, { type: 'tag' }, { type: 'unknown' }, 'x'],
		});
		expect(settings.enabled).toBe(false);
		expect(settings.rules).toEqual([{ type: 'tag', tag: 'sketch' }]);
	});

	it('keeps the look within its limits', () => {
		const { look } = parseSettings({ look: { size: 99, weight: 50, paper: 'kraft', lines: 'wavy', pen: 'thin', checkbox: 'square', touches: { links: false, tables: 'no' } } });
		expect(look.size).toBe(SIZE.max);
		expect(look.weight).toBe(WEIGHT.min);
		expect(look.paper).toBe('kraft');
		expect(look.lines).toBe(DEFAULT_LOOK.lines);
		expect(look.pen).toBe('thin');
		expect(look.checkbox).toBe('square');
		expect(look.touches.links).toBe(false);
		expect(look.touches.tables).toBe(true);
		// Settings saved before a touch existed get its default.
		expect(look.touches.icons).toBe(true);
	});
});
