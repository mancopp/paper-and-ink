import {
	Bookmark,
	Calendar,
	CircleDollarSign,
	CircleQuestionMark,
	Contrast,
	Flame,
	Info,
	KeyRound,
	Lightbulb,
	MapPin,
	Minus,
	Quote,
	Send,
	SquareSlash,
	Star,
	ThumbsDown,
	ThumbsUp,
	TrendingDown,
	TrendingUp,
	TriangleAlert,
	Trophy,
	type IconNode,
} from '@sketchyicons/data';
import type { CheckboxShape } from '../styles/types';
import { fmt, svgUrl } from './svg';

// Icons for the task statuses most themes share; styles.css maps [characters] to these names.
const STATUS_ICONS = {
	canceled: Minus,
	forwarded: Send,
	scheduled: Calendar,
	question: CircleQuestionMark,
	important: TriangleAlert,
	star: Star,
	quote: Quote,
	location: MapPin,
	bookmark: Bookmark,
	info: Info,
	savings: CircleDollarSign,
	idea: Lightbulb,
	pros: ThumbsUp,
	cons: ThumbsDown,
	fire: Flame,
	key: KeyRound,
	win: Trophy,
	up: TrendingUp,
	down: TrendingDown,
} satisfies Record<string, IconNode>;

const SIZE = 24;
// The library draws edge to edge; shrink to the size of the hand-drawn boxes and match their stroke.
const SCALE = 0.86;
const STROKE = 2.5;

function draw(icon: IconNode, filled?: number): string {
	const shapes = icon.map(([tag, attributes], i) => {
		const attrs = Object.entries(attributes).map(([name, value]) => ` ${name}="${value}"`);
		return `<${tag}${attrs.join('')}${i === filled ? ' fill="#000"' : ''}/>`;
	});
	const offset = fmt((SIZE * (1 - SCALE)) / 2);
	return svgUrl(
		SIZE,
		SIZE,
		`<g transform="translate(${offset} ${offset}) scale(${SCALE})" fill="none" stroke="#000" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${shapes.join('')}</g>`,
	);
}

/** Mask images by CSS variable name; "incomplete" follows the shape of the regular checkboxes. */
export function iconVars(shape: CheckboxShape): Record<string, string> {
	return {
		'--pai-icon-incomplete': shape === 'circle' ? draw(Contrast, 1) : draw(SquareSlash),
		...Object.fromEntries(Object.entries(STATUS_ICONS).map(([name, icon]) => [`--pai-icon-${name}`, draw(icon)])),
	};
}
