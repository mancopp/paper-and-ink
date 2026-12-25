import type { Text } from '@codemirror/state';
import { ViewPlugin, type EditorView, type PluginValue, type ViewUpdate } from '@codemirror/view';
import { clearSketches, drawSketch, measureSketches, touchesFor, type Sketch } from '../sketch/sketches';
import { unwrapDoneTasks, wrapDoneTasks } from '../sketch/strikes';
import type { GridMetrics } from '../styles/compute';
import { contentLeft, contentTop, currentPad, pageHeight, padFor, rulePosition, setGridPosition, setPad, watchLayout, type GridPosition } from './blocks';

const FRONTMATTER_MAX_LINES = 1000;

interface Measurement {
	pads: [HTMLElement, number][];
	sketches: Sketch[];
	position: GridPosition;
}

// End offset of YAML frontmatter, or -1 (Obsidian doesn't mark frontmatter lines in source mode).
function frontmatterEnd(doc: Text): number {
	if (doc.lines < 2 || !/^---\s*$/.test(doc.line(1).text)) return -1;
	for (let n = 2; n <= Math.min(doc.lines, FRONTMATTER_MAX_LINES); n++) {
		const line = doc.line(n);
		if (/^(---|\.\.\.)\s*$/.test(line.text)) return line.to;
	}
	return -1;
}

function styledHost(view: EditorView): HTMLElement | null {
	const host = view.dom.parentElement;
	return host?.hasClass('pai-source') && host.closest('.pai-page') ? host : null;
}

// Pads editor widgets to whole line multiples and aligns ruling to the visible viewport region.
export function editorGrid(metrics: () => GridMetrics | null) {
	return ViewPlugin.fromClass(
		class implements PluginValue {
			private padded = new Set<HTMLElement>();
			private host: HTMLElement | null = null;
			private fmEnd: number;
			private unwatchLayout: () => void;
			private rendered: MutationObserver;

			constructor(private view: EditorView) {
				this.fmEnd = frontmatterEnd(view.state.doc);
				view.contentDOM.addEventListener('load', this.schedule, true);
				this.unwatchLayout = watchLayout(view.scrollDOM, view.contentDOM, this.schedule);
				// Embeds and queries can change their tasks without changing the document or their height.
				const win = view.dom.win as Window & { MutationObserver: typeof MutationObserver };
				this.rendered = new win.MutationObserver((records) => {
					if (records.some((r) => r.target.instanceOf(HTMLElement) && r.target.closest('[contenteditable="false"]'))) this.schedule();
				});
				this.rendered.observe(view.contentDOM, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-task'] });
				this.schedule();
			}

			update(update: ViewUpdate): void {
				if (update.docChanged && (this.fmEnd < 0 || update.changes.touchesRange(0, this.fmEnd))) {
					this.fmEnd = frontmatterEnd(update.state.doc);
				}
				if (update.docChanged || update.viewportChanged || update.geometryChanged || update.heightChanged) {
					this.schedule();
				}
			}

			destroy(): void {
				this.view.contentDOM.removeEventListener('load', this.schedule, true);
				this.unwatchLayout();
				this.rendered.disconnect();
				this.clear();
			}

			schedule = (): void => {
				this.view.requestMeasure({ key: this, read: () => this.read(), write: (m) => this.write(m) });
			};

			private read(): Measurement | null {
				const host = styledHost(this.view);
				const grid = host && metrics();
				if (!host || !grid) return null;
				this.host = host;

				const scroller = this.view.scrollDOM;
				const visibleTop = scroller.getBoundingClientRect().top;
				const pads: [HTMLElement, number][] = [];
				const sketches: Sketch[] = [];
				let firstLine: HTMLElement | null = null;
				let headerHeight = contentTop(this.view.contentDOM, scroller);
				let inFrontmatter = this.fmEnd >= 0;
				const touches = touchesFor(host);
				for (const child of Array.from(this.view.contentDOM.children)) {
					if (!child.instanceOf(HTMLElement) || child.hasClass('cm-gap')) continue;
					const isLine = child.hasClass('cm-line');
					if (inFrontmatter && isLine) {
						if (this.view.posAtDOM(child) <= this.fmEnd) {
							const height = child.getBoundingClientRect().height;
							if (height > 0) headerHeight = contentTop(child, scroller) + height;
							continue;
						}
						inFrontmatter = false;
					}
					// Anchor ruling to the visible region (CodeMirror may keep a cursor line rendered far above a non-integer gap).
					if (isLine && (!firstLine || firstLine.getBoundingClientRect().bottom < visibleTop)) firstLine = child;
					if (!isLine) measureSketches(child, touches, sketches);
					// Pad the widget rather than .cm-line so CodeMirror doesn't redraw the line.
					const target = isLine ? child.querySelector<HTMLElement>(':scope > [contenteditable="false"]') : child;
					if (!target) continue;
					const height = child.getBoundingClientRect().height - currentPad(target);
					pads.push([target, padFor(height, grid.line)]);
				}
				return {
					pads,
					sketches,
					position: {
						ruleY: firstLine ? rulePosition(grid, contentTop(firstLine, scroller)) : 0,
						colX: contentLeft(firstLine ?? this.view.contentDOM, scroller),
						headerHeight,
						pageHeight: pageHeight(this.view.contentDOM, scroller),
					},
				};
			}

			private write(m: Measurement | null): void {
				if (!m) {
					this.clear();
					return;
				}
				let changed = false;
				for (const [el, pad] of m.pads) {
					if (setPad(el, pad)) changed = true;
					if (pad > 0) this.padded.add(el);
					else this.padded.delete(el);
				}
				for (const el of this.padded) if (!el.isConnected) this.padded.delete(el);
				for (const sketch of m.sketches) drawSketch(sketch);
				wrapDoneTasks(this.view.contentDOM);
				if (this.host) setGridPosition(this.host, m.position);
				if (changed) this.view.requestMeasure();
			}

			private clear(): void {
				for (const el of this.padded) setPad(el, 0);
				this.padded.clear();
				clearSketches(this.view.contentDOM);
				unwrapDoneTasks(this.view.contentDOM);
				if (this.host) setGridPosition(this.host, null);
				this.host = null;
			}
		},
	);
}
