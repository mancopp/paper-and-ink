import { getLinkpath, type App, type HoverParent, type TFile } from 'obsidian';
import { ReadingGrid } from './grid/reading';
import type { GridMetrics } from './styles/compute';

export interface HoverLinkEvent {
	hoverParent: HoverParent;
	linktext: string;
	sourcePath?: string;
}

export interface PopoverHooks {
	isStyled(file: TFile): boolean;
	metrics(): GridMetrics | null;
	paint(el: HTMLElement): void;
	unpaint(el: HTMLElement): void;
}

// Styles hover previews. Popovers don't expose their file, so we resolve it on `hover-link`
// and match the DOM element against `hoverParent.hoverPopover` when it mounts.
export class PopoverStyler {
	private pending = new Map<HoverParent, TFile>();
	private styled = new Map<HTMLElement, () => void>();
	private observers: MutationObserver[] = [];

	constructor(
		private app: App,
		private hooks: PopoverHooks,
	) {}

	onHoverLink = (event: HoverLinkEvent): void => {
		const file = this.app.metadataCache.getFirstLinkpathDest(getLinkpath(event.linktext), event.sourcePath ?? '');
		if (file) this.pending.set(event.hoverParent, file);
	};

	watch(doc: Document): void {
		const observer = new (doc.win as Window & { MutationObserver: typeof MutationObserver }).MutationObserver((records) => {
			for (const record of records) {
				for (const node of Array.from(record.addedNodes)) {
					if (node.instanceOf(HTMLElement) && node.hasClass('hover-popover')) this.onAdded(node);
				}
				for (const node of Array.from(record.removedNodes)) {
					if (node.instanceOf(HTMLElement)) this.unstyle(node);
				}
			}
		});
		observer.observe(doc.body, { childList: true });
		this.observers.push(observer);
	}

	clear(): void {
		for (const el of Array.from(this.styled.keys())) this.unstyle(el);
	}

	destroy(): void {
		for (const observer of this.observers) observer.disconnect();
		this.observers = [];
		this.clear();
		this.pending.clear();
	}

	private onAdded(el: HTMLElement): void {
		for (const [parent, file] of this.pending) {
			if (parent.hoverPopover?.hoverEl !== el) continue;
			this.pending.delete(parent);
			if (this.hooks.isStyled(file)) this.style(el, file);
			return;
		}
	}

	private style(el: HTMLElement, file: TFile): void {
		this.hooks.paint(el);
		let scroller: HTMLElement | null = null;
		let grid: ReadingGrid | null = null;
		const attach = (): boolean => {
			scroller = el.querySelector<HTMLElement>('.markdown-embed-content > .markdown-preview-view');
			if (!scroller) return false;
			scroller.addClass('pai-reading');
			scroller.parentElement?.addClass('pai-edge-host');
			grid = ReadingGrid.attach(scroller, () => this.hooks.metrics());
			return true;
		};
		// The note's content is rendered into the popover after it opens.
		let waiting: MutationObserver | null = null;
		if (!attach()) {
			waiting = new (el.win as Window & { MutationObserver: typeof MutationObserver }).MutationObserver(() => {
				if (attach()) waiting?.disconnect();
			});
			waiting.observe(el, { childList: true, subtree: true });
		}
		this.styled.set(el, () => {
			waiting?.disconnect();
			grid?.destroy();
			scroller?.removeClass('pai-reading');
			scroller?.parentElement?.removeClass('pai-edge-host');
			this.hooks.unpaint(el);
		});
	}

	private unstyle(el: HTMLElement): void {
		this.styled.get(el)?.();
		this.styled.delete(el);
	}
}
