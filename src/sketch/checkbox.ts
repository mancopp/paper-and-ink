import type { CheckboxShape } from '../styles/types';
import { random } from './random';
import { catmullRom, fmt, svgUrl, type Point } from './svg';

const SIZE = 24;
const STROKE = 2.3;
const TICK = 3;

function curve(points: Point[], closed = false): string {
	const at = (i: number): Point =>
		closed ? (points[(i + points.length) % points.length] as Point) : (points[Math.max(0, Math.min(points.length - 1, i))] as Point);
	const [x0, y0] = at(0);
	const d = `M${fmt(x0)} ${fmt(y0)}${catmullRom(at, closed ? points.length : points.length - 1)}`;
	return closed ? `${d}Z` : d;
}

const line = (d: string, width: number) =>
	`<path d="${d}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

function square(jitter: () => number): string {
	const lo = 4;
	const hi = SIZE - 4;
	const r = 3.2;
	const k = r * 0.3;
	const corners: Point[][] = [
		[[hi - r, lo], [hi - k, lo + k], [hi, lo + r]],
		[[hi, hi - r], [hi - k, hi - k], [hi - r, hi]],
		[[lo + r, hi], [lo + k, hi - k], [lo, hi - r]],
		[[lo, lo + r], [lo + k, lo + k], [lo + r, lo]],
	];
	const mids: Point[] = [[SIZE / 2, lo], [hi, SIZE / 2], [SIZE / 2, hi], [lo, SIZE / 2]];
	const loop: Point[] = [];
	corners.forEach((corner, i) => {
		const next = mids[(i + 1) % 4] as Point;
		loop.push(...corner, next);
	});
	const wobbly = loop.map(([x, y]): Point => [x + jitter() * 0.35, y + jitter() * 0.35]);
	const start = wobbly.slice(-2);
	const [sx, sy] = start[0] as Point;
	const points: Point[] = [[sx - 1.2, sy + 0.3], ...start, ...wobbly, [sx + 1.6, sy - 0.4 + jitter() * 0.3]];
	return line(curve(points), STROKE);
}

function circle(jitter: () => number): string {
	const c = SIZE / 2;
	const radius = 8.3;
	const steps = 12;
	const from = -Math.PI * 0.62;
	const sweep = Math.PI * 2 + 0.45;
	const points: Point[] = [];
	for (let i = 0; i <= steps; i++) {
		const angle = from + (sweep * i) / steps;
		const r = radius + jitter() * 0.3 + (i === steps ? 0.5 : 0);
		points.push([c + r * Math.cos(angle), c + r * Math.sin(angle)]);
	}
	return line(curve(points), STROKE);
}

function tick(jitter: () => number): string {
	const points: Point[] = [
		[7.6 + jitter() * 0.3, 12.2 + jitter() * 0.3],
		[11 + jitter() * 0.3, 16.3 + jitter() * 0.2],
		[20.6 + jitter() * 0.3, 4.3 + jitter() * 0.3],
	];
	const [a, b, c] = points as [Point, Point, Point];
	const bend: Point = [(b[0] + c[0]) / 2 - 0.5, (b[1] + c[1]) / 2 + 0.3];
	return line(`M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}Q${fmt(bend[0])} ${fmt(bend[1])} ${fmt(c[0])} ${fmt(c[1])}`, TICK);
}

function dot(jitter: () => number): string {
	const c = SIZE / 2;
	const points: Point[] = [];
	for (let i = 0; i < 9; i++) {
		const angle = (Math.PI * 2 * i) / 9;
		const r = 5.3 + jitter() * 0.45;
		points.push([c + r * Math.cos(angle), c + r * Math.sin(angle)]);
	}
	return `<path d="${curve(points, true)}" fill="#000"/>`;
}

export function checkboxImage(shape: CheckboxShape, variant: number, checked: boolean): string {
	const next = random(97 + variant * 31);
	const jitter = () => next() * 2 - 1;
	let body = shape === 'circle' ? circle(jitter) : square(jitter);
	if (checked) body += shape === 'circle' ? dot(jitter) : tick(jitter);
	return svgUrl(SIZE, SIZE, body);
}
