import type { GridMetrics } from '../styles/compute';

const PAD_VAR = '--pai-pad';
const SHRINK_LIMIT = 1;
const EPSILON = 0.01;

export function currentPad(el: HTMLElement): number {
	return parseFloat(el.style.getPropertyValue(PAD_VAR)) || 0;
}

// Padding to round a block height up to a whole multiple of `line` (or shrink slightly via negative margin).
export function padFor(height: number, line: number, shrink = false): number {
	if (height < EPSILON) return 0;
	const over = height % line;
	if (over < EPSILON || line - over < EPSILON) return 0;
	const pad = shrink && over <= SHRINK_LIMIT ? -over : line - over;
	return Math.round(pad * 100) / 100;
}

export function setPad(el: HTMLElement, pad: number): boolean {
	if (Math.abs(pad - currentPad(el)) < 0.01) return false;
	if (pad === 0) el.style.removeProperty(PAD_VAR);
	else el.setCssProps({ [PAD_VAR]: `${pad}px` });
	return true;
}

export function contentTop(el: Element, scroller: HTMLElement): number {
	return el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientTop + scroller.scrollTop;
}

export function contentLeft(el: Element, scroller: HTMLElement): number {
	const padding = parseFloat(getComputedStyle(el).paddingLeft) || 0;
	return Math.round(el.getBoundingClientRect().left - scroller.getBoundingClientRect().left - scroller.clientLeft + scroller.scrollLeft + padding);
}

// Height of scrolled content without using scrollHeight (which includes the ::before page layer itself).
export function pageHeight(content: HTMLElement, scroller: HTMLElement): number {
	let sizer = content;
	while (sizer.parentElement && sizer.parentElement !== scroller) sizer = sizer.parentElement;
	const padding = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
	return Math.floor(contentTop(sizer, scroller) + sizer.getBoundingClientRect().height + padding);
}

// Watches elements injected above `content` (e.g. by other plugins) and sizer height changes.
export function watchLayout(scroller: HTMLElement, content: HTMLElement, onChange: () => void): () => void {
	const win = scroller.win as Window & { ResizeObserver: typeof ResizeObserver; MutationObserver: typeof MutationObserver };
	const resized = new win.ResizeObserver(onChange);
	const changed = new win.MutationObserver(onChange);
	const observeAbove = () => {
		resized.disconnect();
		changed.disconnect();
		for (let el: Element | null = content; el && el !== scroller; el = el.parentElement) {
			for (let sibling = el.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
				resized.observe(sibling);
				changed.observe(sibling, { childList: true, subtree: true, attributes: true });
			}
			if (el.parentElement === scroller) resized.observe(el);
		}
	};
	const added = new win.MutationObserver(() => {
		observeAbove();
		onChange();
	});
	for (let el = content.parentElement; el; el = el === scroller ? null : el.parentElement) added.observe(el, { childList: true });
	observeAbove();
	return () => {
		resized.disconnect();
		changed.disconnect();
		added.disconnect();
	};
}

export interface GridPosition {
	ruleY: number;
	colX: number;
	headerHeight: number;
	pageHeight: number;
}

const POSITION_VARS = {
	ruleY: '--pai-rule-y',
	colX: '--pai-col-x',
	headerHeight: '--pai-header-h',
	pageHeight: '--pai-page-h',
} as const satisfies Record<keyof GridPosition, string>;
// Ignore sub-pixel scroll jitter so we don't repaint on every scroll tick.
const POSITION_NOISE = 0.25;

export function rulePosition(grid: GridMetrics, firstLineTop: number): number {
	const y = (firstLineTop + grid.baseline) % grid.line;
	return Math.round((y < 0 ? y + grid.line : y) * 100) / 100;
}

export function setGridPosition(host: HTMLElement, pos: GridPosition | null): void {
	for (const [key, name] of Object.entries(POSITION_VARS) as [keyof GridPosition, string][]) {
		if (!pos) {
			host.style.removeProperty(name);
			continue;
		}
		const current = parseFloat(host.style.getPropertyValue(name));
		if (!(Math.abs(pos[key] - current) < POSITION_NOISE)) host.setCssProps({ [name]: `${pos[key]}px` });
	}
}
