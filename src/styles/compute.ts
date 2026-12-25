import { ACCENT_CHROMA, accentRange, withAlpha } from './color';
import { checkboxImage } from '../sketch/checkbox';
import { iconVars } from '../sketch/icons';
import { divider, externalArrow, highlight, penLine, quoteLine, quoteTile, underline } from '../sketch/shapes';
import { edge, texture } from './textures';
import { TOUCHES, type CheckboxShape, type Palette, type PaperStyle } from './types';

export interface GridMetrics {
	line: number;
	baseline: number;
}

export interface FontRatios {
	// Baseline offset from the middle of the line box, as a fraction of font size.
	ink: number;
	code: number;
}

export interface ComputedStyle {
	grid: GridMetrics;
	vars: Record<string, string>;
	touches: string;
}

const LINE_PITCH = { narrow: 26, normal: 30, wide: 35 } as const;
const PITCH_SIZE = 16;
const HEADINGS = [
	{ scale: 1.75, lines: 2 },
	{ scale: 1.45, lines: 2 },
	{ scale: 1.25, lines: 1 },
	{ scale: 1.1, lines: 1 },
	{ scale: 1, lines: 1 },
	{ scale: 1, lines: 1 },
] as const;
const CODE_SCALE = 0.82;
const HIGHLIGHTER = { light: 'rgba(255, 210, 0, 0.42)', dark: 'rgba(255, 200, 40, 0.28)' } as const;

const checkboxes = new Map<CheckboxShape, Record<string, string>>();
// Three alternating variants and the status icons, cached per shape; masks inherit color from CSS.
function checkboxVars(shape: CheckboxShape): Record<string, string> {
	let vars = checkboxes.get(shape);
	if (!vars) {
		vars = iconVars(shape);
		for (const v of [0, 1, 2]) {
			vars[`--pai-box-${v + 1}`] = checkboxImage(shape, v, false);
			vars[`--pai-box-checked-${v + 1}`] = checkboxImage(shape, v, true);
		}
		checkboxes.set(shape, vars);
	}
	return vars;
}

const shapes = new Map<number, Record<string, string>>();
function shapeVars(penWidth: number): Record<string, string> {
	let vars = shapes.get(penWidth);
	if (!vars) {
		vars = {
			'--pai-divider': divider(penWidth),
			'--pai-underline': underline(penWidth),
			'--pai-quote-line': quoteLine(penWidth),
			'--pai-quote-tile': quoteTile(penWidth),
			'--pai-highlight-light': highlight(HIGHLIGHTER.light),
			'--pai-highlight-dark': highlight(HIGHLIGHTER.dark),
		};
		shapes.set(penWidth, vars);
	}
	return vars;
}

const PROBE_TEXT = 'Hg';

// Measures baseline ratio using a zero-size inline image marker (independent of styles.css).
export function measureBaselineRatio(parent: HTMLElement, fontFamily: string): number {
	const probe = parent.createDiv({ cls: 'pai-probe', text: PROBE_TEXT });
	probe.setCssProps({ '--pai-probe-font': fontFamily });
	const marker = probe.createEl('img', { attr: { width: 0, height: 0, alt: '' } });
	const box = probe.getBoundingClientRect();
	const baseline = marker.getBoundingClientRect().bottom - box.top;
	const fontSize = parseFloat(getComputedStyle(probe).fontSize);
	probe.remove();
	return (baseline - box.height / 2) / fontSize;
}

const round = (n: number) => Math.round(n * 100) / 100;

// Vertical shift needed to align a line box's baseline with the nearest ruled line.
function shiftToRule(grid: GridMetrics, lineHeight: number, fontSize: number, ratio: number): number {
	const offset = grid.baseline - (lineHeight / 2 + ratio * fontSize);
	const mod = ((offset % grid.line) + grid.line) % grid.line;
	return round(mod > grid.line / 2 ? mod - grid.line : mod);
}

function patterns(style: PaperStyle): Record<string, string> {
	const hline = 'linear-gradient(to bottom, var(--pai-rule) 0 1px, transparent 1px)';
	const vline = 'linear-gradient(to right, var(--pai-rule) 0 1px, transparent 1px)';
	const full = '100% var(--pai-line)';
	const square = 'var(--pai-line) var(--pai-line)';
	const doubled = (direction: string) =>
		`linear-gradient(${direction}, var(--pai-margin) 0 1px, transparent 1px 4px, var(--pai-margin) 4px 5px, transparent 5px)`;
	const single = (direction: string) => `linear-gradient(${direction}, var(--pai-margin) 0 1px, transparent 1px)`;
	const { kind, margin, header } = style.lines;
	return {
		'--pai-hpattern':
			kind === 'ruled' || kind === 'grid'
				? hline
				: kind === 'dotted'
					? 'radial-gradient(circle at 1.5px 1px, var(--pai-rule) 0 1.3px, transparent 1.8px)'
					: 'none',
		'--pai-hpattern-size': kind === 'dotted' ? square : full,
		'--pai-vpattern': kind === 'grid' ? vline : 'none',
		'--pai-margin-image': margin === 'double' ? doubled('to right') : margin === 'single' ? single('to right') : 'none',
		'--pai-margin-width': margin === 'double' ? '5px' : '1px',
		'--pai-header-line': header === 'double' ? doubled('to bottom') : header === 'single' ? single('to bottom') : 'none',
		'--pai-holes': style.paper.holes
			? 'radial-gradient(circle at 22px 50%, var(--pai-hole) 0 7px, rgba(0, 0, 0, 0.18) 7px 8.5px, transparent 9px)'
			: 'none',
		'--pai-text-shadow': style.ink.bleed ? '0 0 0.6px var(--pai-ink), 0 0 1.5px color-mix(in srgb, var(--pai-ink) 35%, transparent)' : 'none',
	};
}

function accentVars(paper: string, mode: 'light' | 'dark'): Record<string, string> {
	const [lo, hi] = accentRange(paper);
	return { [`--pai-accent-lo-${mode}`]: `${lo}`, [`--pai-accent-hi-${mode}`]: `${hi}` };
}

function palette(style: PaperStyle, mode: 'light' | 'dark'): Record<string, string> {
	const p: Palette = style.colors[mode];
	const dark = mode === 'dark';
	const { pen } = style.hand;
	return {
		[`--pai-paper-${mode}`]: p.paper,
		[`--pai-rule-${mode}`]: withAlpha(p.line, style.lines.opacity),
		[`--pai-margin-${mode}`]: p.margin,
		[`--pai-ink-${mode}`]: withAlpha(p.ink, style.ink.opacity),
		[`--pai-heading-ink-${mode}`]: withAlpha(p.heading, style.ink.opacity),
		[`--pai-texture-${mode}`]: texture(style.paper.texture, dark),
		[`--pai-edge-${mode}`]: edge(style.paper.edge, dark),
		[`--pai-strike-${mode}`]: penLine(withAlpha(p.ink, style.ink.opacity), 53, pen),
		[`--pai-link-${mode}`]: withAlpha(p.link, style.ink.opacity),
		...accentVars(p.paper, mode),
		[`--pai-link-line-${mode}`]: penLine(withAlpha(p.link, style.ink.opacity), 71, pen),
		[`--pai-link-arrow-${mode}`]: externalArrow(withAlpha(p.link, style.ink.opacity), pen),
	};
}

export function computeStyle(style: PaperStyle, fontFamily: string, ratios: FontRatios): ComputedStyle {
	const { size } = style.font;
	const line = Math.round(LINE_PITCH[style.lines.spacing] * (size / PITCH_SIZE));
	const grid: GridMetrics = { line, baseline: round(line / 2 + ratios.ink * size) };
	const codeSize = round(size * CODE_SCALE);
	const penWidth = round((style.hand.pen * size) / 20);
	const vars: Record<string, string> = {
		'--pai-font': fontFamily,
		'--pai-size': `${size}px`,
		'--pai-weight': `${style.font.weight}`,
		'--pai-heading-weight': `${style.font.headingWeight}`,
		'--pai-line': `${line}px`,
		'--pai-code-size': `${codeSize}px`,
		'--pai-code-shift': `${shiftToRule(grid, line, codeSize, ratios.code)}px`,
		...patterns(style),
		...palette(style, 'light'),
		...palette(style, 'dark'),
		...shapeVars(penWidth),
		'--pai-pen-width': `${penWidth}`,
		'--pai-accent-chroma': `${ACCENT_CHROMA}`,
		...checkboxVars(style.hand.checkbox.shape),
		'--pai-checkbox-scale': `${style.hand.checkbox.size}`,
	};
	HEADINGS.forEach(({ scale, lines }, i) => {
		const fontSize = round(size * scale);
		const lineHeight = lines * line;
		vars[`--pai-h${i + 1}-size`] = `${fontSize}px`;
		vars[`--pai-h${i + 1}-lh`] = `${lineHeight}px`;
		vars[`--pai-h${i + 1}-shift`] = `${shiftToRule(grid, lineHeight, fontSize, ratios.ink)}px`;
		vars[`--pai-h${i + 1}-under`] = `${round(lineHeight / 2 - ratios.ink * fontSize)}px`;
	});
	const touches = TOUCHES.filter((t) => style.hand.touches[t]).join(' ');
	return { grid, vars, touches };
}
