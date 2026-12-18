import { RoughGenerator } from 'roughjs/bin/generator';
import type { Drawable } from 'roughjs/bin/core';
import { svgUrl } from './svg';

// Per-element SVG outlines for callouts and tables (measured in read phase, applied in write phase).
export interface Sketch {
	el: HTMLElement;
	variable: string;
	key: string;
	render(): string;
}

const VARIABLES = ['--pai-sketch', '--pai-table-sketch'];
const inset = (pen: number) => 3 + pen / 2;
const TINT_OPACITY = 0.08;
const generator = new RoughGenerator();
const drawn = new WeakMap<HTMLElement, string>();

// FNV-1a hash of block text so sketch wobble stays stable across redraws.
function seedFor(text: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
	return ((hash >>> 0) % 2147483646) + 1;
}

function svg(width: number, height: number, drawables: Drawable[]): string {
	const paths = drawables.flatMap((d) =>
		generator
			.toPaths(d)
			.map((p) =>
				p.fill && p.fill !== 'none'
					? `<path d="${p.d}" fill="${p.fill}" fill-opacity="${TINT_OPACITY}"/>`
					: `<path d="${p.d}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" fill="none" stroke-linecap="round"/>`,
			),
	);
	return svgUrl(width, height, paths.join(''));
}

const penWidth = (style: CSSStyleDeclaration) => parseFloat(style.getPropertyValue('--pai-pen-width')) || 2;

export function touchesFor(el: Element): Set<string> {
	return new Set((el.closest<HTMLElement>('.pai-page')?.dataset.paiTouches ?? '').split(' '));
}

export function measureSketches(root: Element, touches: Set<string>, out: Sketch[]): void {
	if (touches.has('callouts')) {
		for (const el of Array.from(root.querySelectorAll<HTMLElement>('.callout'))) {
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			const style = getComputedStyle(el);
			const ink = style.getPropertyValue('--pai-ink').trim();
			const pen = penWidth(style);
			// Older Obsidian uses an "r, g, b" triplet; newer versions use a CSS color.
			const color = style.getPropertyValue('--callout-color').trim();
			const tint = /^\d+\s*,/.test(color) ? `rgb(${color})` : color || 'transparent';
			const [w, h] = [Math.round(rect.width), Math.round(rect.height)];
			const seed = seedFor(el.textContent ?? '');
			const at = inset(pen);
			out.push({
				el,
				variable: '--pai-sketch',
				key: `${w}x${h}|${ink}|${tint}|${seed}|${pen}`,
				render: () =>
					svg(w, h, [
						generator.rectangle(at, at, w - 2 * at, h - 2 * at, {
							seed,
							roughness: 1,
							bowing: 1,
							stroke: ink,
							strokeWidth: pen,
							fill: tint,
							fillStyle: 'solid',
						}),
					]),
			});
		}
	}
	if (touches.has('tables')) {
		for (const el of Array.from(root.querySelectorAll<HTMLTableElement>('table'))) {
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			const style = getComputedStyle(el);
			const ink = style.getPropertyValue('--pai-ink').trim();
			const pen = penWidth(style);
			const [w, h] = [Math.round(rect.width), Math.round(rect.height)];
			const rows = Array.from(el.rows)
				.slice(0, -1)
				.map((r) => Math.round(r.getBoundingClientRect().bottom - rect.top));
			const cols = Array.from(el.rows[0]?.cells ?? [])
				.slice(0, -1)
				.map((c) => Math.round(c.getBoundingClientRect().right - rect.left));
			const seed = seedFor(el.textContent ?? '');
			const at = inset(pen);
			out.push({
				el,
				variable: '--pai-table-sketch',
				key: `${w}x${h}|${rows.join()}|${cols.join()}|${ink}|${seed}|${pen}`,
				render: () => {
					const line = (i: number) => ({ seed: seed + i, roughness: 1, bowing: 1, stroke: ink, strokeWidth: pen });
					return svg(w, h, [
						generator.rectangle(at, at, w - 2 * at, h - 2 * at, line(0)),
						...rows.map((y, i) => generator.line(at + 1, y, w - at - 1, y, line(i + 1))),
						...cols.map((x, i) => generator.line(x, at + 1, x, h - at - 1, line(i + 50))),
					]);
				},
			});
		}
	}
}

export function drawSketch(sketch: Sketch): void {
	if (drawn.get(sketch.el) === sketch.key) return;
	drawn.set(sketch.el, sketch.key);
	sketch.el.setCssProps({ [sketch.variable]: sketch.render() });
}

export function clearSketches(root: Element): void {
	for (const el of Array.from(root.querySelectorAll<HTMLElement>('.callout, table'))) {
		for (const name of VARIABLES) el.style.removeProperty(name);
		drawn.delete(el);
	}
}
