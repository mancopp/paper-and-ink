import type { PaperStyle } from './types';

const GRAIN: Record<Exclude<PaperStyle['paper']['texture'], 'none'>, { frequency: number; octaves: number; strength: number }> = {
	fine: { frequency: 0.85, octaves: 2, strength: 0.9 },
	recycled: { frequency: 0.5, octaves: 3, strength: 1.4 },
	rough: { frequency: 0.22, octaves: 4, strength: 1.8 },
};

// Tiling SVG noise filter for paper grain (dark specks on light paper, light on dark).
export function texture(kind: PaperStyle['paper']['texture'], dark: boolean): string {
	if (kind === 'none') return 'none';
	const { frequency, octaves, strength } = GRAIN[kind];
	const tone = dark ? 1 : 0;
	// Alpha comes from the noise's red channel, shifted so only its upper part shows as specks.
	const alpha = `${strength} 0 0 0 ${-0.45 * strength}`;
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">` +
		`<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" stitchTiles="stitch"/>` +
		`<feColorMatrix values="0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 0 ${tone} ${alpha}"/></filter>` +
		`<rect width="100%" height="100%" filter="url(#n)" opacity="${dark ? 0.2 : 0.14}"/></svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function edge(kind: PaperStyle['paper']['edge'], dark: boolean): string {
	switch (kind) {
		case 'clean':
			return 'none';
		case 'shadow':
			return dark
				? 'inset 0 0 0 1px rgba(0, 0, 0, 0.35), inset 0 0 28px rgba(0, 0, 0, 0.45)'
				: 'inset 0 0 0 1px rgba(0, 0, 0, 0.06), inset 0 0 28px rgba(0, 0, 0, 0.12)';
		case 'aged':
			return dark ? 'inset 0 0 90px rgba(0, 0, 0, 0.5)' : 'inset 0 0 90px rgba(120, 72, 20, 0.28)';
	}
}
