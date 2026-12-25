import { Component, MarkdownRenderer, type App } from 'obsidian';
import { ReadingGrid } from '../grid/reading';
import type { Appearance } from '../settings';
import type { ComputedStyle, GridMetrics } from '../styles/compute';

const SAMPLE_MARKDOWN = `## Tuesday, 2 December

Call with Ania at 10:30, then ==finish the plan==. **Bold** and *italic* side by side, and a [[link]].

- [ ] Buy milk, bread and coffee
- [x] Send the invoice
- [!] Renew the passport
- Zażółć gęślą jaźń · Съешь ещё этих булок

> [!tip] Remember
> Water the plants on Friday.

| Day | Plan |
| --- | ---- |
| Mon | Gym |
| Tue | Read |

---

The last line sits on the paper too.`;

export class SamplePage extends Component {
	readonly el: HTMLElement;
	private scroller: HTMLElement;
	private sizer: HTMLElement;
	private grid: ReadingGrid | null = null;
	private metrics: GridMetrics | null = null;

	constructor(
		parent: HTMLElement,
		private app: App,
		private title: string,
	) {
		super();
		this.el = parent.createDiv({ cls: 'pai-page pai-sample pai-edge-host' });
		this.scroller = this.el.createDiv({ cls: 'markdown-preview-view markdown-rendered pai-reading' });
		this.sizer = this.scroller.createDiv({ cls: 'markdown-preview-sizer markdown-preview-section' });
	}

	async render(markdown = SAMPLE_MARKDOWN): Promise<void> {
		this.sizer.empty();
		this.sizer.createDiv({ cls: 'mod-header' }).createDiv({ cls: 'inline-title', text: this.title });
		const rendered = createDiv();
		await MarkdownRenderer.render(this.app, markdown, rendered, '', this);
		for (const block of Array.from(rendered.children)) {
			this.sizer.createDiv({ cls: `el-${block.tagName.toLowerCase()}` }).appendChild(block);
		}
		this.grid ??= ReadingGrid.attach(this.scroller, () => this.metrics);
		this.grid?.sync();
	}

	show(computed: ComputedStyle, mode: Appearance = 'theme'): void {
		this.metrics = computed.grid;
		this.el.setCssProps(computed.vars);
		this.el.dataset.paiTouches = computed.touches;
		if (mode === 'theme') delete this.el.dataset.paiMode;
		else this.el.dataset.paiMode = mode;
		this.grid?.sync();
	}

	override onunload(): void {
		this.grid?.destroy();
		this.el.remove();
	}
}
