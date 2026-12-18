import { describe, expect, it } from 'vitest';
import { contrast, parseColor, withAlpha } from './color';

describe('parseColor', () => {
	it('reads hex and rgb() forms', () => {
		expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
		expect(parseColor('#1f3a8a80')).toEqual({ r: 31, g: 58, b: 138, a: 128 / 255 });
		expect(parseColor('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
		expect(parseColor('rgb(10 20 30 / 50%)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
		expect(parseColor('blue')).toBeNull();
	});

	it('applies alpha on top of existing alpha', () => {
		expect(withAlpha('rgba(0, 0, 0, 0.5)', 0.5)).toBe('rgba(0, 0, 0, 0.25)');
		expect(withAlpha('not a color', 0.5)).toBe('not a color');
	});
});

describe('contrast', () => {
	it('matches WCAG for black on white', () => {
		expect(contrast('#000', '#fff')).toBeCloseTo(21, 5);
		expect(contrast('#fff', '#fff')).toBeCloseTo(1, 5);
	});

	it('blends translucent text before measuring', () => {
		expect(contrast('rgba(0, 0, 0, 0.5)', '#fff')).toBeLessThan(contrast('#000', '#fff'));
	});
});
