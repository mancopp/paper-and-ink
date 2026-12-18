import { describe, expect, it } from 'vitest';
import { accentRange, contrast, MIN_CONTRAST, readableAtLightness } from './color';
import { DEFAULT_LOOK, styleWithLook } from './style';
import { PAPER_COLORS } from './types';

describe('paper colors', () => {
	it('keep ink, headings and links readable in both versions', () => {
		for (const paper of PAPER_COLORS) {
			const { colors } = styleWithLook({ ...DEFAULT_LOOK, paper });
			for (const mode of ['light', 'dark'] as const) {
				const p = colors[mode];
				for (const key of ['ink', 'heading', 'link'] as const) {
					expect(contrast(p[key], p.paper), `${paper} ${mode} ${key}`).toBeGreaterThanOrEqual(MIN_CONTRAST);
				}
				// Clamped theme accents should still keep distinct lightness rather than collapsing into ink.
				const [lo, hi] = accentRange(p.paper);
				const l = mode === 'light' ? hi : lo;
				expect(readableAtLightness(l, p.paper), `${paper} ${mode} accent`).toBe(true);
				expect(l, `${paper} ${mode} accent`).toBeGreaterThan(mode === 'light' ? 0.3 : 0.6);
				expect(l, `${paper} ${mode} accent`).toBeLessThan(mode === 'light' ? 0.6 : 0.95);
			}
		}
	});
});
