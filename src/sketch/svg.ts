export type Point = [number, number];

export const fmt = (n: number) => Math.round(n * 100) / 100;

export function svgUrl(width: number, height: number, body: string, stretch = false): string {
	const aspect = stretch ? ' preserveAspectRatio="none"' : '';
	return `url("data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"${aspect}>${body}</svg>`,
	)}")`;
}

// Catmull-Rom spline converted to cubic Bezier segments; `at` must handle indices -1..count+1.
export function catmullRom(at: (i: number) => Point, count: number): string {
	let d = '';
	for (let i = 0; i < count; i++) {
		const [ax, ay] = at(i - 1);
		const [bx, by] = at(i);
		const [cx, cy] = at(i + 1);
		const [dx, dy] = at(i + 2);
		d += `C${fmt(bx + (cx - ax) / 6)} ${fmt(by + (cy - ay) / 6)} ${fmt(cx - (dx - bx) / 6)} ${fmt(cy - (dy - by) / 6)} ${fmt(cx)} ${fmt(cy)}`;
	}
	return d;
}
