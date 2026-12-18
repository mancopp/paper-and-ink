export interface Rgba {
	r: number;
	g: number;
	b: number;
	a: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Supports #rgb, #rgba, #rrggbb, #rrggbbaa, and rgb()/rgba() (comma or space syntax).
export function parseColor(input: string): Rgba | null {
	const s = input.trim().toLowerCase();
	const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)?.[1];
	if (hex) {
		const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
		const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
		return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) / 255 : 1 };
	}
	const fn = /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
	if (!fn) return null;
	const channel = (v: string) => clamp(v.endsWith('%') ? (parseFloat(v) * 255) / 100 : parseFloat(v), 0, 255);
	const alpha = fn[4] === undefined ? 1 : fn[4].endsWith('%') ? parseFloat(fn[4]) / 100 : parseFloat(fn[4]);
	return { r: channel(fn[1] ?? '0'), g: channel(fn[2] ?? '0'), b: channel(fn[3] ?? '0'), a: clamp(alpha, 0, 1) };
}

function formatColor({ r, g, b, a }: Rgba): string {
	const c = (v: number) => Math.round(clamp(v, 0, 255));
	return a >= 1 ? `rgb(${c(r)}, ${c(g)}, ${c(b)})` : `rgba(${c(r)}, ${c(g)}, ${c(b)}, ${Math.round(a * 1000) / 1000})`;
}

export function withAlpha(color: string, alpha: number): string {
	const c = parseColor(color);
	return c ? formatColor({ ...c, a: c.a * alpha }) : color;
}

const toLinear = (c: number) => {
	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
function luminance({ r, g, b }: Rgba): number {
	return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

// WCAG contrast ratio, compositing translucent text over the background first.
export function contrast(text: string, background: string): number {
	const t = parseColor(text);
	const bg = parseColor(background);
	if (!t || !bg) return 1;
	const mix = (fg: number, under: number) => fg * t.a + under * (1 - t.a);
	const blended = { r: mix(t.r, bg.r), g: mix(t.g, bg.g), b: mix(t.b, bg.b), a: 1 };
	const [hi, lo] = [luminance(blended), luminance(bg)].sort((x, y) => y - x) as [number, number];
	return (hi + 0.05) / (lo + 0.05);
}

// WCAG AA threshold for body text.
export const MIN_CONTRAST = 4.5;

const fromLinear = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);

// OKLCH -> sRGB with out-of-gamut channel clipping.
function fromOklch(lightness: number, chroma: number, hue: number): string {
	const a = chroma * Math.cos((hue * Math.PI) / 180);
	const b = chroma * Math.sin((hue * Math.PI) / 180);
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return formatColor({
		r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
		g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
		b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
		a: 1,
	});
}

// Cap theme accent chroma on paper so saturated colors don't glare.
export const ACCENT_CHROMA = 0.17;
const HUES = Array.from({ length: 24 }, (_, i) => i * 15);
const CHROMAS = [0, ACCENT_CHROMA / 2, ACCENT_CHROMA];

export function readableAtLightness(lightness: number, paper: string): boolean {
	return HUES.every((h) => CHROMAS.every((c) => contrast(fromOklch(lightness, c, h), paper) >= MIN_CONTRAST));
}

// Returns the OKLCH lightness range where any hue stays readable (>= 4.5:1) on `paper`.
export function accentRange(paper: string): [number, number] {
	const bg = parseColor(paper);
	const dark = bg ? luminance(bg) < 0.18 : false;
	for (let step = 0; step <= 50; step++) {
		const lightness = Math.round((dark ? 0.55 + step * 0.01 : 0.6 - step * 0.01) * 100) / 100;
		if (readableAtLightness(lightness, paper)) return dark ? [lightness, 1] : [0, lightness];
	}
	return dark ? [1, 1] : [0, 0];
}
