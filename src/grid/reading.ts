import { clearSketches, drawSketch, measureSketches, touchesFor, type Sketch } from '../sketch/sketches';
import { unwrapDoneTasks, wrapDoneTasks } from '../sketch/strikes';
import type { GridMetrics } from '../styles/compute';
import { contentLeft, contentTop, currentPad, pageHeight, padFor, rulePosition, setGridPosition, setPad, watchLayout, type GridPosition } from './blocks';

const isBlock = (el: Element): el is HTMLElement => el.instanceOf(HTMLElement) && /(^| )el-/.test(el.className);
const isTask = (node: Node) => node.instanceOf(HTMLElement) && node.hasClass('task-list-item');

// Pads rendered reading-view blocks to whole lines and aligns the ruling with the first visible block.
export class ReadingGrid {
	private resizeObserver: ResizeObserver;
	private mutationObserver: MutationObserver;
	private unwatchLayout: () => void;
	private observed = new WeakSet<Element>();
	private frame = 0;
	private blocks: HTMLElement[] = [];
	private first = 0;
	private position: GridPosition | null = null;

	static attach(scroller: HTMLElement, metrics: () => GridMetrics | null): ReadingGrid | null {
		const sizer = scroller.querySelector<HTMLElement>(':scope > .markdown-preview-sizer');
		return sizer ? new ReadingGrid(scroller, sizer, metrics) : null;
	}

	private constructor(
		private scroller: HTMLElement,
		private sizer: HTMLElement,
		private metrics: () => GridMetrics | null,
	) {
		// Use the element's window constructors for popout windows.
		const win = scroller.win as Window & { ResizeObserver: typeof ResizeObserver; MutationObserver: typeof MutationObserver };
		this.resizeObserver = new win.ResizeObserver(() => this.sync());
		this.mutationObserver = new win.MutationObserver((records) => {
			if (records.some((r) => r.target === sizer || isTask(r.target))) this.sync();
		});
		this.mutationObserver.observe(sizer, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-task'] });
		this.unwatchLayout = watchLayout(scroller, sizer, () => this.sync());
		scroller.addEventListener('scroll', this.onScroll, { passive: true });
		this.sync();
	}

	destroy(): void {
		this.resizeObserver.disconnect();
		this.mutationObserver.disconnect();
		this.unwatchLayout();
		this.scroller.removeEventListener('scroll', this.onScroll);
		this.cancelFrame();
		for (const el of Array.from(this.sizer.children)) {
			if (!isBlock(el)) continue;
			setPad(el, 0);
			unwrapDoneTasks(el);
		}
		clearSketches(this.sizer);
		setGridPosition(this.scroller, null);
		this.position = null;
		this.blocks = [];
	}

	private onScroll = (): void => {
		if (this.frame) return;
		this.frame = this.scroller.win.requestAnimationFrame(() => {
			this.frame = 0;
			this.reposition();
		});
	};

	private cancelFrame(): void {
		if (this.frame) this.scroller.win.cancelAnimationFrame(this.frame);
		this.frame = 0;
	}

	sync(): void {
		this.cancelFrame();
		const grid = this.metrics();
		if (!grid || !this.scroller.isShown()) return;

		const children = Array.from(this.sizer.children).filter(isBlock);
		const blocks = children.filter((el) => !el.hasClass('mod-frontmatter'));
		for (const block of blocks) {
			wrapDoneTasks(block);
			if (this.observed.has(block)) continue;
			this.observed.add(block);
			this.resizeObserver.observe(block);
		}
		const heights = blocks.map((b) => b.getBoundingClientRect().height - Math.max(0, currentPad(b)));
		this.blocks = blocks.filter((_, i) => (heights[i] ?? 0) > 0);
		const first = this.firstVisible();
		const sketches: Sketch[] = [];
		const touches = touchesFor(this.scroller);
		for (const block of blocks) measureSketches(block, touches, sketches);
		let headerHeight = 0;
		for (const el of [this.sizer.querySelector(':scope > .mod-header'), ...children.filter((el) => el.hasClass('mod-frontmatter'))]) {
			const height = el?.getBoundingClientRect().height ?? 0;
			if (el && height > 0) headerHeight = Math.max(headerHeight, contentTop(el, this.scroller) + height);
		}
		const position = {
			ruleY: first ? rulePosition(grid, contentTop(first, this.scroller)) : 0,
			colX: contentLeft(this.sizer, this.scroller),
			headerHeight,
			pageHeight: pageHeight(this.sizer, this.scroller),
		};

		blocks.forEach((block, i) => setPad(block, padFor(heights[i] ?? 0, grid.line, true)));
		for (const sketch of sketches) drawSketch(sketch);
		this.setPosition(position);
	}

	private reposition(): void {
		const grid = this.metrics();
		if (!grid || !this.position) return;
		const first = this.firstVisible();
		if (!first) return;
		if (!first.isConnected) {
			this.sync();
			return;
		}
		this.setPosition({ ...this.position, ruleY: rulePosition(grid, contentTop(first, this.scroller)) });
	}

	private firstVisible(): HTMLElement | null {
		const { blocks } = this;
		if (blocks.length === 0) return null;
		const top = this.scroller.getBoundingClientRect().top;
		const above = (i: number) => (blocks[i] as HTMLElement).getBoundingClientRect().bottom < top;
		let i = Math.min(this.first, blocks.length - 1);
		while (i > 0 && !above(i - 1)) i--;
		while (i < blocks.length - 1 && above(i)) i++;
		if (above(i)) i = 0;
		this.first = i;
		return blocks[i] ?? null;
	}

	private setPosition(position: GridPosition): void {
		this.position = position;
		setGridPosition(this.scroller, position);
	}
}
