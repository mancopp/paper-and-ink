import { Modal, Notice, Setting, type App } from 'obsidian';
import type PaperAndInkPlugin from '../main';
import { SamplePage } from './sample';

const PREVIEW_MARKDOWN = `Call Ania at 10:30, then ==finish the plan==.

- [ ] Buy bread
- [x] Send the invoice`;

export class WelcomeModal extends Modal {
	private sample: SamplePage | null = null;
	private accepted = false;

	constructor(
		app: App,
		private plugin: PaperAndInkPlugin,
	) {
		super(app);
	}

	override onOpen(): void {
		this.modalEl.addClass('pai-welcome');
		this.plugin.attachFonts(this.modalEl.doc);
		this.titleEl.setText('Make your daily notes look handwritten?');
		this.contentEl.createEl('p', {
			text: 'Paper and Ink shows your daily notes on paper, in a handwriting font, while the rest of Obsidian stays as it is. You can add rules for other notes in settings.',
		});
		const sample = new SamplePage(this.contentEl, this.app, 'Today');
		sample.load();
		this.sample = sample;
		const { settings } = this.plugin;
		void sample.render(PREVIEW_MARKDOWN).then(() => sample.show(this.plugin.computedStyle(), settings.appearance));
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText('Not now').onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText('Style my daily notes')
					.setCta()
					.onClick(() => {
						this.accepted = true;
						this.close();
					}),
			);
	}

	override onClose(): void {
		this.sample?.unload();
		this.contentEl.empty();
		const { settings } = this.plugin;
		// Closing without answering counts as "not now", so the window doesn't come back on every start.
		settings.welcomed = true;
		if (this.accepted && !settings.rules.some((r) => r.type === 'daily-note')) {
			settings.rules.unshift({ type: 'daily-note' });
			new Notice('Daily notes now look handwritten.');
		}
		void this.plugin.saveSettings();
	}
}
