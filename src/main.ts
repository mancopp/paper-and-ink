import { getAllTags, MarkdownView, Notice, Plugin, type Events, type TFile } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import { dailyNoteFormat, isDailyNote } from './dailyNotes';
import { FONT_STACK, FontRegistry } from './fonts/registry';
import { editorGrid } from './grid/editor';
import { ReadingGrid } from './grid/reading';
import { PopoverStyler, type HoverLinkEvent } from './popovers';
import { isStyled, OVERRIDE_PROPERTY, toggledOverride, type NoteInfo } from './rules';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from './settings';
import { computeStyle, measureBaselineRatio, type ComputedStyle } from './styles/compute';
import { styleWithLook, type Look } from './styles/style';
import { PaperAndInkSettingTab } from './ui/settingsTab';
import { WelcomeModal } from './ui/welcome';

export default class PaperAndInkPlugin extends Plugin {
	override settings: Settings = DEFAULT_SETTINGS;
	private fonts = new FontRegistry();
	private computed: ComputedStyle | null = null;
	private painted = new Set<HTMLElement>();

	private readingGrids = new Map<MarkdownView, ReadingGrid>();
	private gridPlugin = editorGrid(() => this.computed?.grid ?? null);
	private popovers = new PopoverStyler(this.app, {
		isStyled: (file) => this.isStyled(file),
		metrics: () => this.computed?.grid ?? null,
		paint: (el) => this.paint(el),
		unpaint: (el) => this.unpaint(el),
	});

	override async onload(): Promise<void> {
		this.settings = parseSettings(await this.loadData());
		this.registerEditorExtension(this.gridPlugin);
		// The id stays 'toggle' so existing hotkeys keep working after the rename.
		this.addCommand({
			id: 'toggle',
			name: 'Turn the paper look on or off everywhere',
			callback: () => void this.setEnabled(!this.settings.enabled),
		});
		this.addCommand({
			id: 'toggle-note',
			name: 'Turn the paper look on or off for this note',
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (file?.extension !== 'md') return false;
				if (!checking) void this.toggleNote(file);
				return true;
			},
		});
		this.addSettingTab(new PaperAndInkSettingTab(this.app, this));
		this.app.workspace.onLayoutReady(() => void this.start());
	}

	override onunload(): void {
		this.popovers.destroy();
		for (const view of this.markdownViews()) this.unmark(view);
		this.fonts.unload();
	}

	override async onExternalSettingsChange(): Promise<void> {
		this.settings = parseSettings(await this.loadData());
		this.applySettings();
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.applySettings();
	}

	private applySettings(): void {
		this.updateStyle();
		this.popovers.clear();
		for (const view of this.markdownViews()) this.unmark(view);
		this.refreshViews();
	}

	computedStyle(look?: Look): ComputedStyle {
		return look ? this.compute(look) : (this.computed ?? this.compute());
	}

	attachFonts(doc: Document): void {
		this.fonts.attach(doc);
	}

	noteInfo(file: TFile): NoteInfo {
		const cache = this.app.metadataCache.getFileCache(file);
		return {
			path: file.path,
			tags: (cache && getAllTags(cache)) ?? [],
			frontmatter: cache?.frontmatter,
			isDailyNote: isDailyNote(file, dailyNoteFormat(this.app, this.settings.dailyNotes)),
		};
	}

	async setEnabled(enabled: boolean): Promise<void> {
		this.settings.enabled = enabled;
		await this.saveData(this.settings);
		if (!enabled) this.popovers.clear();
		this.refreshViews();
		new Notice(enabled ? 'The paper look is on.' : 'The paper look is off.');
	}

	/**
	 * Flips one note's look by writing, or removing, its override property.
	 * Decides from the frontmatter being written, not the cache, so quick repeats each flip the note.
	 * Returns false when the note couldn't be changed.
	 */
	async toggleNote(file: TFile): Promise<boolean> {
		let styled = false;
		try {
			await this.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
				const note = { ...this.noteInfo(file), frontmatter: { ...frontmatter } };
				styled = !isStyled(note, this.settings.rules);
				const value = toggledOverride(note, this.settings.rules);
				for (const key of Object.keys(frontmatter)) {
					if (key.toLowerCase() === OVERRIDE_PROPERTY) delete frontmatter[key];
				}
				if (value) frontmatter[OVERRIDE_PROPERTY] = value;
			});
		} catch (error) {
			console.error('Paper and Ink: could not change the note properties', error);
			new Notice(`Couldn't change ${file.basename}. Check that its properties are valid.`);
			return false;
		}
		const message = styled ? `${file.basename} is on paper.` : `${file.basename} is no longer on paper.`;
		const hint = styled && !this.settings.enabled ? ' Turn the paper look on everywhere to see it.' : '';
		new Notice(message + hint);
		return true;
	}

	private async start(): Promise<void> {
		const { workspace, metadataCache, vault } = this.app;
		await this.fonts.load(this.mainDocument);
		await this.stylesheetApplied();
		this.updateStyle();
		this.refreshViews();
		if (!this.settings.welcomed) new WelcomeModal(this.app, this).open();

		this.popovers.watch(workspace.containerEl.doc);
		this.registerEvent(
			workspace.on('window-open', (win) => {
				this.fonts.attach(win.doc);
				this.popovers.watch(win.doc);
			}),
		);
		// 'hover-link' is documented (see registerHoverLinkSource) but untyped.
		this.registerEvent((workspace as Events).on('hover-link', (event) => this.popovers.onHoverLink(event as HoverLinkEvent)));
		this.registerEvent(workspace.on('file-open', () => this.refreshViews()));
		this.registerEvent(workspace.on('layout-change', () => this.refreshViews()));
		this.registerEvent(vault.on('rename', () => this.refreshViews()));
		this.registerEvent(
			metadataCache.on('changed', (file) => {
				if (this.markdownViews().some((view) => view.file === file)) this.refreshViews();
			}),
		);
		this.registerEvent(
			workspace.on('css-change', () => {
				this.updateStyle();
				this.refreshViews();
				for (const view of this.markdownViews()) this.resync(view);
			}),
		);
	}

	// Wait for styles.css before measuring; Obsidian injects it async after onload without firing css-change.
	private async stylesheetApplied(): Promise<void> {
		const doc = this.mainDocument;
		const probe = doc.body.createDiv({ cls: 'pai-page' });
		for (let frame = 0; frame < 300 && !getComputedStyle(probe).getPropertyValue('--pai-hole'); frame++) {
			await new Promise((resolve) => doc.win.requestAnimationFrame(resolve));
		}
		probe.remove();
	}

	isStyled(file: TFile | null): boolean {
		if (!file || !this.settings.enabled || file.extension !== 'md') return false;
		return isStyled(this.noteInfo(file), this.settings.rules);
	}

	private updateStyle(): void {
		const computed = this.compute();
		this.computed = computed;
		for (const el of this.painted) {
			el.setCssProps(computed.vars);
			el.dataset.paiTouches = computed.touches;
		}
	}

	// Avoid activeDocument: Obsidian's hidden settings window can be active at startup.
	private get mainDocument(): Document {
		return this.app.workspace.containerEl.doc;
	}

	private compute(look = this.settings.look): ComputedStyle {
		const { body } = this.mainDocument;
		const ratios = { ink: measureBaselineRatio(body, FONT_STACK), code: measureBaselineRatio(body, 'var(--font-monospace)') };
		return computeStyle(styleWithLook(look), FONT_STACK, ratios);
	}

	private markdownViews(): MarkdownView[] {
		const views: MarkdownView[] = [];
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView) views.push(leaf.view);
		});
		return views;
	}

	private refreshViews(): void {
		const views = this.markdownViews();
		for (const view of views) {
			if (this.isStyled(view.file)) this.mark(view);
			else this.unmark(view);
		}
		for (const [view, grid] of this.readingGrids) {
			if (views.includes(view)) continue;
			grid.destroy();
			this.readingGrids.delete(view);
		}
	}

	private paint(el: HTMLElement): void {
		const { computed } = this;
		if (!computed) return;
		this.unpaint(el);
		this.fonts.attach(el.doc);
		el.addClass('pai-page');
		el.dataset.paiTouches = computed.touches;
		if (this.settings.appearance !== 'theme') el.dataset.paiMode = this.settings.appearance;
		el.setCssProps(computed.vars);
		this.painted.add(el);
	}

	private unpaint(el: HTMLElement): void {
		for (const name of Object.keys(this.computed?.vars ?? {})) el.style.removeProperty(name);
		el.removeClass('pai-page');
		delete el.dataset.paiTouches;
		delete el.dataset.paiMode;
		this.painted.delete(el);
	}

	private parts(view: MarkdownView): { source: HTMLElement | null; reading: HTMLElement | null } {
		const content = view.containerEl.querySelector<HTMLElement>(':scope > .view-content');
		return {
			source: content?.querySelector<HTMLElement>(':scope > .markdown-source-view') ?? null,
			reading: content?.querySelector<HTMLElement>(':scope > .markdown-reading-view > .markdown-preview-view') ?? null,
		};
	}

	private mark(view: MarkdownView): void {
		const el = view.containerEl;
		if (el.hasClass('pai-page') || !this.computed) return;
		this.paint(el);
		const { source, reading } = this.parts(view);
		source?.addClass('pai-source');
		reading?.addClass('pai-reading');
		reading?.parentElement?.addClass('pai-edge-host');
		const grid = reading && !this.readingGrids.has(view) && ReadingGrid.attach(reading, () => this.computed?.grid ?? null);
		if (grid) this.readingGrids.set(view, grid);
		this.resync(view);
	}

	private unmark(view: MarkdownView): void {
		if (!view.containerEl.hasClass('pai-page')) return;
		this.unpaint(view.containerEl);
		const { source, reading } = this.parts(view);
		source?.removeClass('pai-source');
		reading?.removeClass('pai-reading');
		reading?.parentElement?.removeClass('pai-edge-host');
		this.readingGrids.get(view)?.destroy();
		this.readingGrids.delete(view);
		this.scheduleEditor(view);
	}

	private resync(view: MarkdownView): void {
		this.readingGrids.get(view)?.sync();
		this.scheduleEditor(view);
	}

	private scheduleEditor(view: MarkdownView): void {
		// `editor.cm` is not in the public typings but is the documented way to reach the CodeMirror view.
		const cm = (view.editor as unknown as { cm?: EditorView }).cm;
		cm?.plugin(this.gridPlugin)?.schedule();
	}
}
