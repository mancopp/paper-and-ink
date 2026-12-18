import { TOUCHES, type CheckboxShape, type LineKind, type Palette, type PaperColor, type PaperStyle, type PenWeight, type Touch } from './types';

type PaperPalette = Pick<Palette, 'paper' | 'line' | 'margin'> & Partial<Palette>;

// Line colors are tuned for dots; solid lines are scaled down via LINE_OPACITY.
export const PAPERS: Record<PaperColor, { light: PaperPalette; dark: PaperPalette }> = {
	cream: {
		light: { paper: '#f7f2e4', line: 'rgba(110, 100, 80, 0.55)', margin: 'rgba(110, 100, 80, 0.5)' },
		dark: { paper: '#23211d', line: 'rgba(214, 200, 170, 0.3)', margin: 'rgba(214, 200, 170, 0.3)' },
	},
	white: {
		light: { paper: '#fdfcf7', line: 'rgba(66, 115, 196, 0.55)', margin: 'rgba(214, 69, 69, 0.55)' },
		dark: { paper: '#1d2129', line: 'rgba(122, 152, 214, 0.36)', margin: 'rgba(226, 96, 96, 0.45)' },
	},
	yellow: {
		light: { paper: '#fbf3b4', line: 'rgba(80, 120, 190, 0.62)', margin: 'rgba(210, 60, 60, 0.6)' },
		dark: { paper: '#29261a', line: 'rgba(140, 160, 210, 0.36)', margin: 'rgba(226, 96, 96, 0.45)' },
	},
	green: {
		light: { paper: '#eef5e9', line: 'rgba(92, 150, 104, 0.58)', margin: 'rgba(92, 150, 104, 0.7)' },
		dark: { paper: '#1b231d', line: 'rgba(120, 180, 135, 0.33)', margin: 'rgba(120, 180, 135, 0.45)' },
	},
	kraft: {
		light: { paper: '#d4b68f', line: 'rgba(80, 50, 20, 0.42)', margin: 'rgba(80, 50, 20, 0.35)', link: '#1f3a80' },
		dark: { paper: '#2b2118', line: 'rgba(220, 190, 150, 0.3)', margin: 'rgba(220, 190, 150, 0.25)' },
	},
};

const LINE_OPACITY: Record<LineKind, number> = { blank: 1, dotted: 1, ruled: 0.6, grid: 0.5 };

const PEN_WIDTH: Record<PenWeight, number> = { thin: 1, bold: 2, 'extra-bold': 4 };

export const STYLE: PaperStyle = {
	paper: { texture: 'fine', edge: 'shadow', holes: false },
	lines: { kind: 'dotted', spacing: 'narrow', opacity: 1, margin: 'none', header: 'none' },
	ink: { opacity: 1, bleed: false },
	font: { size: 23, weight: 400, headingWeight: 650 },
	colors: {
		light: { ...PAPERS.cream.light, ink: '#1d1d1f', heading: '#111113', link: '#2c4fa3' },
		dark: { ...PAPERS.cream.dark, ink: '#e8e3d6', heading: '#f5f1e6', link: '#9cb6ec' },
	},
	hand: {
		touches: Object.fromEntries(TOUCHES.map((t) => [t, true])) as Record<Touch, boolean>,
		pen: PEN_WIDTH.bold,
		checkbox: { shape: 'circle', size: 1.75 },
	},
};

export const SIZE = { min: 14, max: 32 } as const;

// Normal weight stops at 600 so bold (+200) hits the font's 800 max.
export const WEIGHT = { min: 200, max: 600, step: 25 } as const;
const headingWeight = (weight: number) => Math.min(weight + 250, 800);

export interface Look {
	size: number;
	weight: number;
	paper: PaperColor;
	lines: LineKind;
	pen: PenWeight;
	checkbox: CheckboxShape;
	touches: Record<Touch, boolean>;
}

export const DEFAULT_LOOK: Look = {
	size: STYLE.font.size,
	weight: STYLE.font.weight,
	paper: 'cream',
	lines: STYLE.lines.kind,
	pen: 'bold',
	checkbox: STYLE.hand.checkbox.shape,
	touches: { ...STYLE.hand.touches },
};

export function styleWithLook(look: Look): PaperStyle {
	const paper = PAPERS[look.paper];
	return {
		...STYLE,
		lines: { ...STYLE.lines, kind: look.lines, opacity: LINE_OPACITY[look.lines] },
		font: { size: look.size, weight: look.weight, headingWeight: headingWeight(look.weight) },
		colors: { light: { ...STYLE.colors.light, ...paper.light }, dark: { ...STYLE.colors.dark, ...paper.dark } },
		hand: { touches: { ...look.touches }, pen: PEN_WIDTH[look.pen], checkbox: { ...STYLE.hand.checkbox, shape: look.checkbox } },
	};
}
