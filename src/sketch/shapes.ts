import { RoughGenerator } from 'roughjs/bin/generator';
import type { Drawable, Options } from 'roughjs/bin/core';
import { random } from './random';
import { catmullRom, svgUrl as url } from './svg';

const generator = new RoughGenerator();

// Non-scaling mask stroke so stretched lines keep a uniform stroke weight.
const maskStroke = (d: string, width: number) =>
	`<path d="${d}" stroke="#000" stroke-width="${width}" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;

function paths(drawable: Drawable, fill?: string): string {
	return generator
		.toPaths(drawable)
		.map((p) => (p.fill && p.fill !== 'none' ? `<path d="${p.d}" fill="${fill ?? p.fill}"/>` : maskStroke(p.d, p.strokeWidth)))
		.join('');
}

const SKETCH: Options = { roughness: 1, bowing: 1, stroke: '#000' };

export function divider(width: number): string {
	return url(400, 16, paths(generator.line(4, 8, 396, 8, { ...SKETCH, seed: 5, strokeWidth: width })), true);
}

export function underline(width: number): string {
	return url(300, 16, paths(generator.line(2, 7, 296, 8.5, { ...SKETCH, seed: 21, strokeWidth: width })), true);
}

const QUOTE_LINE_WIDTH = 12;
const QUOTE_TILE = 100;

// Period-matched vertical curve so tiled editor quote lines join seamlessly.
function seamlessStroke(next: () => number, x: number, wobble: number): string {
	const xs = [x, x + (next() * 2 - 1) * wobble];
	const at = (i: number): [number, number] => [xs[((i % 2) + 2) % 2] as number, (i * QUOTE_TILE) / 2];
	return `M${x} 0${catmullRom(at, 2)}`;
}

export function quoteTile(width: number): string {
	const next = random(61);
	const mid = QUOTE_LINE_WIDTH / 2;
	const body = maskStroke(seamlessStroke(next, mid, 0.7), width) + maskStroke(seamlessStroke(next, mid + 0.7, 0.8), width * 0.8);
	return url(QUOTE_LINE_WIDTH, QUOTE_TILE, body, true);
}

export function quoteLine(width: number): string {
	return url(QUOTE_LINE_WIDTH, 400, paths(generator.line(6, 3, 6, 397, { ...SKETCH, seed: 61, strokeWidth: width })), true);
}

// Colored strokes that scale with the image (drawn at text scale).
function strokes(drawable: Drawable, color: string): string {
	return generator
		.toPaths(drawable)
		.map((p) => `<path d="${p.d}" stroke="${color}" stroke-width="${p.strokeWidth}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`)
		.join('');
}

// 60em x 1em strip in 1/20em units (1 unit = 1px at 20px text).
const STRIP = { length: 1200, height: 20 };

// Fixed-scale multi-segment strip for strikethroughs and underlines so wobble doesn't stretch with width.
export function penLine(color: string, seed: number, width: number): string {
	const next = random(seed);
	const mid = STRIP.height / 2;
	const jitter = () => (next() * 2 - 1) * 0.8;
	let x = 1;
	let body = '';
	for (let i = 0; x < STRIP.length; i++) {
		const end = x + 260 + next() * 80;
		body += strokes(generator.line(x, mid + jitter(), end, mid + jitter(), { ...SKETCH, seed: seed + i, strokeWidth: width }), color);
		x = end - 6 - next() * 6;
	}
	return url(STRIP.length, STRIP.height, body);
}

const ARROW_SIZE = 0.7;

export function externalArrow(color: string, width: number): string {
	// 24 viewBox units over 0.7em => 1px at 20px text is 24 / 14 units.
	const options = { ...SKETCH, strokeWidth: (width * 24) / (ARROW_SIZE * 20), maxRandomnessOffset: 1 };
	const shaft = generator.line(5, 19, 19, 5, { ...options, seed: 81 });
	const top = generator.line(10, 5, 19, 5, { ...options, seed: 82 });
	const side = generator.line(19, 5, 19, 14, { ...options, seed: 83 });
	return url(24, 24, strokes(shaft, color) + strokes(top, color) + strokes(side, color));
}

export function highlight(color: string): string {
	const shape = generator.polygon(
		[
			[0.5, 6],
			[99, 4.5],
			[99.5, 21.5],
			[1.5, 22.5],
		],
		{ seed: 31, fill: color, fillStyle: 'solid', stroke: 'none', roughness: 0.7 },
	);
	return url(100, 26, paths(shape, color), true);
}
