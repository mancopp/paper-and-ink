import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import { CHECKBOX_SHAPES, type CheckboxShape } from '../styles/types';
import { iconVars } from './icons';

const matches = (text: string, pattern: RegExp) => Array.from(text.matchAll(pattern), (m) => m[1] ?? '');
const characters = (text: string) => Array.from(new Set(matches(text, /\[data-task="(\\?.)"\]/g))).sort();

describe('task icons', () => {
	it('exist for every status in styles.css', () => {
		const used = matches(css, /--pai-mark: var\((--pai-icon-[a-z]+)\)/g).sort();
		expect(used).toHaveLength(20);
		for (const shape of CHECKBOX_SHAPES) {
			const vars = iconVars(shape);
			expect(Object.keys(vars).sort()).toEqual(used);
			for (const [name, image] of Object.entries(vars)) expect(decodeURIComponent(image), name).toMatch(/<path d="M[^"]+"/);
		}
	});

	it('fill half of the incomplete circle only', () => {
		const filled = (shape: CheckboxShape) => matches(decodeURIComponent(iconVars(shape)['--pai-icon-incomplete'] ?? ''), /(<path [^>]*fill="#000")/g);
		expect(filled('circle')).toHaveLength(1);
		expect(filled('square')).toHaveLength(0);
	});

	it('are drawn for exactly the characters that have one', () => {
		const mapped = characters(matches(css, /^\.pai-page :is\(li, \.cm-line\)(\S.*) \{$/gm).join('\n'));
		const drawn = matches(css, /:is\(li, \.cm-line\):is\(\n([^)]+)\n\t\t\)/g).map(characters);
		expect(mapped).toHaveLength(21);
		expect(drawn).toEqual([mapped, mapped]);
		// Only these get a plain box, in tight and loose lists alike.
		const plain = matches(css, /\[data-task\]:not\(([^)]+)\) >/g).map((list) => matches(list, /="(.?)"/g));
		expect(plain).toEqual([[' ', '', 'x', 'X'], [' ', '', 'x', 'X']]);
	});
});
