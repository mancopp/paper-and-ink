import { Modal, Setting, type App, type DropdownComponent } from 'obsidian';
import type PaperAndInkPlugin from '../main';
import { DEFAULT_LOOK, SIZE, WEIGHT, type Look } from '../styles/style';
import type { CheckboxShape, LineKind, PaperColor, PenWeight, Touch } from '../styles/types';
import { SamplePage } from './sample';

export const PAPER_OPTIONS: Record<PaperColor, string> = { cream: 'Cream', white: 'White', yellow: 'Yellow', green: 'Green', kraft: 'Kraft' };
export const LINE_OPTIONS: Record<LineKind, string> = { blank: 'Blank', ruled: 'Ruled', dotted: 'Dotted', grid: 'Grid' };
const PEN_OPTIONS: Record<PenWeight, string> = { thin: 'Thin', bold: 'Bold', 'extra-bold': 'Extra bold' };
const CHECKBOX_OPTIONS: Record<CheckboxShape, string> = { square: 'Square with a tick', circle: 'Circle with a dot' };
const TOUCH_FIELDS: { key: Exclude<Touch, 'checkboxes'>; name: string; desc?: string }[] = [
	{ key: 'icons', name: 'Task icons', desc: 'For tasks like [/], [>] and [!]. Turn off to use the icons from your theme.' },
	{ key: 'highlights', name: 'Highlights', desc: 'A marker stroke instead of a flat background.' },
	{ key: 'strikes', name: 'Crossed-out text', desc: 'A pen stroke through done and canceled tasks, and struck text.' },
	{ key: 'links', name: 'Links', desc: 'Blue pen with a hand-drawn underline.' },
	{ key: 'headings', name: 'Heading underlines', desc: 'Under the two largest headings, in reading view.' },
	{ key: 'dividers', name: 'Dividers' },
	{ key: 'quotes', name: 'Quote lines', desc: 'The line beside a blockquote.' },
	{ key: 'tables', name: 'Table borders' },
	{ key: 'callouts', name: 'Callout boxes' },
];

const copyLook = (look: Look): Look => ({ ...look, touches: { ...look.touches } });

export class LookModal extends Modal {
	private sample: SamplePage | null = null;
	private controlsEl: HTMLElement | null = null;
	private draft: Look;

	constructor(
		app: App,
		private plugin: PaperAndInkPlugin,
		private onSaved: () => void,
	) {
		super(app);
		this.draft = copyLook(plugin.settings.look);
	}

	override onOpen(): void {
		this.modalEl.addClass('pai-look-modal');
		this.plugin.attachFonts(this.modalEl.doc);
		this.setTitle('Look');
		const body = this.contentEl.createDiv({ cls: 'pai-look' });
		this.controlsEl = body.createDiv({ cls: 'pai-look-controls' });
		const sample = new SamplePage(body.createDiv({ cls: 'pai-look-preview' }), this.app, 'Today');
		sample.load();
		this.sample = sample;
		void sample.render().then(() => this.showSample());
		this.renderControls();
		new Setting(this.contentEl)
			.setClass('pai-look-footer')
			.addButton((b) =>
				b.setButtonText('Restore the default look').onClick(() => {
					this.draft = copyLook(DEFAULT_LOOK);
					this.showSample();
					this.renderControls();
				}),
			)
			.addButton((b) => b.setButtonText('Cancel').onClick(() => this.close()))
			.addButton((b) => b.setButtonText('Save').setCta().onClick(() => void this.save()));
	}

	override onClose(): void {
		this.sample?.unload();
		this.contentEl.empty();
	}

	private async save(): Promise<void> {
		this.plugin.settings.look = copyLook(this.draft);
		await this.plugin.saveSettings();
		this.onSaved();
		this.close();
	}

	private showSample(): void {
		this.sample?.show(this.plugin.computedStyle(this.draft), this.plugin.settings.appearance);
	}

	private renderControls(): void {
		const el = this.controlsEl;
		if (!el) return;
		el.empty();
		const look = this.draft;
		new Setting(el)
			.setName('Size')
			.setDesc('Lines follow the text size.')
			.addSlider((s) =>
				s
					.setLimits(SIZE.min, SIZE.max, 1)
					.setValue(look.size)
					.onChange((v) => {
						look.size = v;
						this.showSample();
					}),
			);
		new Setting(el)
			.setName('Text thickness')
			.setDesc('Bold text and headings get thinner or thicker with it.')
			.addSlider((s) =>
				s
					.setLimits(WEIGHT.min, WEIGHT.max, WEIGHT.step)
					.setValue(look.weight)
					.onChange((v) => {
						look.weight = v;
						this.showSample();
					}),
			);
		new Setting(el)
			.setName('Paper')
			.setDesc('Each has a light and a dark version.')
			.addDropdown((d) =>
				d
					.addOptions(PAPER_OPTIONS)
					.setValue(look.paper)
					.onChange((v) => {
						look.paper = v as PaperColor;
						this.showSample();
					}),
			);
		new Setting(el).setName('Lines').addDropdown((d) =>
			d
				.addOptions(LINE_OPTIONS)
				.setValue(look.lines)
				.onChange((v) => {
					look.lines = v as LineKind;
					this.showSample();
				}),
		);
		new Setting(el)
			.setName('Pen thickness')
			.setDesc('Sketchy lines, like in Excalidraw: crossed-out text, link and heading underlines, dividers, quote lines, table borders and callout boxes.')
			.addDropdown((d) =>
				d
					.addOptions(PEN_OPTIONS)
					.setValue(look.pen)
					.onChange((v) => {
						look.pen = v as PenWeight;
						this.showSample();
					}),
			);
		let shape: DropdownComponent | null = null;
		const checkboxes = new Setting(el).setName('Hand-drawn checkboxes');
		checkboxes.addToggle((t) =>
			t.setValue(look.touches.checkboxes).onChange((v) => {
				look.touches.checkboxes = v;
				shape?.setDisabled(!v);
				this.showSample();
			}),
		);
		checkboxes.addDropdown((d) => {
			shape = d;
			d.addOptions(CHECKBOX_OPTIONS)
				.setValue(look.checkbox)
				.setDisabled(!look.touches.checkboxes)
				.onChange((v) => {
					look.checkbox = v as CheckboxShape;
					this.showSample();
				});
		});
		for (const { key, name, desc } of TOUCH_FIELDS) {
			const row = new Setting(el).setName(`Hand-drawn ${name.toLowerCase()}`).addToggle((t) =>
				t.setValue(look.touches[key]).onChange((v) => {
					look.touches[key] = v;
					this.showSample();
				}),
			);
			if (desc) row.setDesc(desc);
		}
	}
}
