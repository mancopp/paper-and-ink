import { DEFAULT_LOOK, SIZE, WEIGHT, type Look } from './styles/style';
import { CHECKBOX_SHAPES, LINE_KINDS, PAPER_COLORS, PEN_WEIGHTS, TOUCHES } from './styles/types';

export type Rule =
	| { type: 'daily-note' }
	| { type: 'folder'; folder: string }
	| { type: 'tag'; tag: string }
	| { type: 'property'; property: string; value?: string }
	| { type: 'file-name'; pattern: string };

const APPEARANCES = ['theme', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export interface Settings {
	enabled: boolean;
	appearance: Appearance;
	rules: Rule[];
	dailyNotes: { folder: string; format: string };
	look: Look;
	welcomed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
	enabled: true,
	appearance: 'theme',
	rules: [],
	dailyNotes: { folder: '', format: 'YYYY-MM-DD' },
	look: DEFAULT_LOOK,
	welcomed: false,
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function parseRule(raw: unknown): Rule | null {
	if (!isObject(raw)) return null;
	switch (raw.type) {
		case 'daily-note':
			return { type: 'daily-note' };
		case 'folder': {
			const folder = typeof raw.folder === 'string' ? raw.folder : null;
			return folder === null ? null : { type: 'folder', folder };
		}
		case 'tag': {
			const tag = str(raw.tag);
			return tag ? { type: 'tag', tag } : null;
		}
		case 'property': {
			const property = str(raw.property);
			if (!property) return null;
			const { value } = raw;
			if (value === undefined || value === null) return { type: 'property', property };
			const scalar = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
			return scalar ? { type: 'property', property, value: String(value) } : null;
		}
		case 'file-name': {
			const pattern = str(raw.pattern);
			return pattern ? { type: 'file-name', pattern } : null;
		}
		default:
			return null;
	}
}

function boundedInt(v: unknown, { min, max }: { min: number; max: number }, fallback: number): number {
	return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
}

function parseLook(data: unknown): Look {
	const raw = isObject(data) ? data : {};
	const touches = isObject(raw.touches) ? raw.touches : {};
	return {
		size: boundedInt(raw.size, SIZE, DEFAULT_LOOK.size),
		weight: boundedInt(raw.weight, WEIGHT, DEFAULT_LOOK.weight),
		paper: PAPER_COLORS.find((p) => p === raw.paper) ?? DEFAULT_LOOK.paper,
		lines: LINE_KINDS.find((k) => k === raw.lines) ?? DEFAULT_LOOK.lines,
		pen: PEN_WEIGHTS.find((w) => w === raw.pen) ?? DEFAULT_LOOK.pen,
		checkbox: CHECKBOX_SHAPES.find((s) => s === raw.checkbox) ?? DEFAULT_LOOK.checkbox,
		touches: Object.fromEntries(
			TOUCHES.map((t) => [t, typeof touches[t] === 'boolean' ? touches[t] : DEFAULT_LOOK.touches[t]]),
		) as Look['touches'],
	};
}

export function parseSettings(data: unknown): Settings {
	const raw = isObject(data) ? data : {};
	const daily = isObject(raw.dailyNotes) ? raw.dailyNotes : {};
	return {
		enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
		appearance: APPEARANCES.find((a) => a === raw.appearance) ?? DEFAULT_SETTINGS.appearance,
		rules: Array.isArray(raw.rules) ? raw.rules.map(parseRule).filter((r): r is Rule => r !== null) : [],
		dailyNotes: {
			folder: typeof daily.folder === 'string' ? daily.folder : DEFAULT_SETTINGS.dailyNotes.folder,
			format: str(daily.format) ?? DEFAULT_SETTINGS.dailyNotes.format,
		},
		look: parseLook(raw.look),
		// Saved settings from before the welcome window existed count as answered.
		welcomed: typeof raw.welcomed === 'boolean' ? raw.welcomed : isObject(data),
	};
}
