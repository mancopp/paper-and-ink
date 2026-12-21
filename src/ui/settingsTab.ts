import { debounce, PluginSettingTab, Setting, type App, type EventRef, type TFile } from 'obsidian';
import { dailyNoteFormat, dailyNoteSource, type DailyNoteSource } from '../dailyNotes';
import type PaperAndInkPlugin from '../main';
import { isStyled, matches, override, OVERRIDE_PROPERTY } from '../rules';
import type { Appearance, Rule } from '../settings';
import { LINE_OPTIONS, LookModal, PAPER_OPTIONS } from './lookModal';
import { FolderSuggest } from './suggest';

const RULE_TYPES: Record<Rule['type'], string> = {
	'daily-note': 'Daily notes',
	folder: 'Folder',
	tag: 'Tag',
	property: 'Property',
	'file-name': 'File name',
};

function emptyRule(type: Rule['type']): Rule {
	switch (type) {
		case 'daily-note':
			return { type };
		case 'folder':
			return { type, folder: '' };
		case 'tag':
			return { type, tag: '' };
		case 'property':
			return { type, property: '' };
		case 'file-name':
			return { type, pattern: '' };
	}
}

const DAILY_NOTE_SOURCES: Record<Exclude<DailyNoteSource, 'own'>, string> = {
	'periodic-notes': 'Periodic Notes settings',
	'daily-notes': 'Daily notes plugin settings',
};

const APPEARANCE_OPTIONS: Record<Appearance, string> = {
	theme: "Match Obsidian's theme",
	light: 'Always light',
	dark: 'Always dark',
};

/**
 * Mirrors the markup of Obsidian's SettingGroup (1.11+), which can't give its heading a description.
 * Older versions don't style these classes, so the settings fall back to a plain list.
 */
function settingGroup(el: HTMLElement, name?: string, desc?: string): HTMLElement {
	const groupEl = el.createDiv('setting-group');
	if (name) {
		const heading = new Setting(groupEl).setName(name).setHeading();
		if (desc) heading.setDesc(desc);
	}
	return groupEl.createDiv('setting-items');
}

export class PaperAndInkSettingTab extends PluginSettingTab {
	/** Typing in rule fields saves after a pause, because applying settings restyles every open note. */
	private saveSoon = debounce(() => void this.plugin.saveSettings(), 600, true);
	/** Waits for the open note's new property after its button is clicked. */
	private pendingRef: EventRef | null = null;

	constructor(
		app: App,
		private plugin: PaperAndInkPlugin,
	) {
		super(app, plugin);
	}

	override display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.plugin.attachFonts(containerEl.doc);
		const general = settingGroup(containerEl);
		new Setting(general)
			.setName('Paper look')
			.setDesc('Turn off to show all notes as usual. Also available as the command "Turn the paper look on or off everywhere".')
			.addToggle((t) => t.setValue(this.plugin.settings.enabled).onChange((v) => void this.plugin.setEnabled(v)));
		new Setting(general).setName('Light or dark paper').addDropdown((d) =>
			d
				.addOptions(APPEARANCE_OPTIONS)
				.setValue(this.plugin.settings.appearance)
				.onChange((v) => {
					this.plugin.settings.appearance = v as Appearance;
					void this.save(false);
				}),
		);
		this.rules(containerEl);
		this.look(containerEl);
		this.support(containerEl);
	}

	private async save(rerender = true): Promise<void> {
		await this.plugin.saveSettings();
		if (rerender) this.display();
	}

	private rules(el: HTMLElement): void {
		const { settings } = this.plugin;
		const list = settingGroup(
			el,
			'Notes on paper',
			'A note gets the paper look when any rule below matches it. Turning a single note on or off overrides the rules.',
		);

		const file = this.app.workspace.getActiveFile();
		const note = file?.extension === 'md' ? this.plugin.noteInfo(file) : null;
		const openNote = new Setting(list).setName('Open note');
		const desc = createFragment();
		if (file && note) {
			const own = override(note);
			const styled = isStyled(note, settings.rules);
			desc.appendText(`${file.basename} is ${styled ? 'on paper' : 'not on paper'}`);
			if (own === undefined) {
				desc.appendText(styled ? ' because a rule matches it.' : '.');
			} else {
				desc.appendText(', set by its ');
				desc.createEl('code', { text: OVERRIDE_PROPERTY });
				desc.appendText(' property.');
			}
			if (styled && !this.plugin.settings.enabled) desc.appendText(' The paper look is off everywhere, so it shows as usual.');
			openNote.addButton((b) =>
				b.setButtonText(styled ? 'Turn off for this note' : 'Turn on for this note').onClick(() => void this.toggleNote(file)),
			);
		} else {
			desc.appendText('Open a note to turn the paper look on or off for just that note.');
		}
		desc.createEl('br');
		desc.appendText('Also available as the command "Turn the paper look on or off for this note".');
		openNote.setDesc(desc);

		settings.rules.forEach((rule, i) => {
			const row = new Setting(list);
			const desc = createFragment();
			if (rule.type === 'daily-note') desc.appendText(`${this.dailyNoteDesc()} `);
			if (note && matches(rule, note)) desc.createSpan({ cls: 'pai-rule-match', text: 'Matches the open note.' });
			row.setDesc(desc);
			row.addDropdown((d) =>
				d
					.addOptions(RULE_TYPES)
					.setValue(rule.type)
					.onChange((v) => {
						settings.rules[i] = emptyRule(v as Rule['type']);
						void this.save();
					}),
			);
			this.ruleInputs(row, rule);
			row.addExtraButton((b) =>
				b
					.setIcon('trash-2')
					.setTooltip('Delete rule')
					.onClick(() => {
						settings.rules.splice(i, 1);
						void this.save();
					}),
			);
		});

		new Setting(list).addButton((b) =>
			b.setButtonText('Add rule').onClick(() => {
				const hasDaily = settings.rules.some((r) => r.type === 'daily-note');
				settings.rules.push(emptyRule(hasDaily ? 'folder' : 'daily-note'));
				void this.save();
			}),
		);
	}

	/** Flips the open note, then redraws once the metadata cache has read the new property. */
	private async toggleNote(file: TFile): Promise<void> {
		const { metadataCache } = this.app;
		this.stopWaiting();
		const ref = metadataCache.on('changed', (changed) => {
			if (changed !== file) return;
			this.stopWaiting();
			this.display();
		});
		this.pendingRef = ref;
		if (!(await this.plugin.toggleNote(file))) this.stopWaiting();
	}

	private stopWaiting(): void {
		if (this.pendingRef) this.app.metadataCache.offref(this.pendingRef);
		this.pendingRef = null;
	}

	override hide(): void {
		this.stopWaiting();
		super.hide();
	}

	/** Where the daily-note rule looks, since it follows another plugin's settings when one is on. */
	private dailyNoteDesc(): string {
		const { source } = dailyNoteSource(this.app);
		if (source === 'own') return 'Neither the Daily notes nor the Periodic Notes plugin is on, so set where daily notes are here.';
		const { folder, format } = dailyNoteFormat(this.app, this.plugin.settings.dailyNotes);
		const where = folder ? `in ${folder}` : 'from the vault root';
		return `Notes named ${format} ${where}, from the ${DAILY_NOTE_SOURCES[source]}.`;
	}

	private ruleInputs(row: Setting, rule: Rule): void {
		const text = (placeholder: string, value: string, set: (v: string) => void, suggestFolders = false) =>
			row.addText((t) => {
				t.setPlaceholder(placeholder).setValue(value);
				const update = (v: string) => {
					set(v);
					this.saveSoon();
				};
				t.onChange(update);
				if (suggestFolders) new FolderSuggest(this.app, t.inputEl, update);
			});
		switch (rule.type) {
			case 'daily-note': {
				if (dailyNoteSource(this.app).source !== 'own') break;
				const { dailyNotes } = this.plugin.settings;
				text('Folder (empty: vault root)', dailyNotes.folder, (v) => (dailyNotes.folder = v), true);
				text('Date format, for example YYYY-MM-DD', dailyNotes.format, (v) => (dailyNotes.format = v.trim() || 'YYYY-MM-DD'));
				break;
			}
			case 'folder':
				text('Folder (empty: whole vault)', rule.folder, (v) => (rule.folder = v), true);
				break;
			case 'tag':
				text('Tag, for example journal', rule.tag, (v) => (rule.tag = v));
				break;
			case 'property':
				text('Property', rule.property, (v) => (rule.property = v));
				text('Value (empty: any)', rule.value ?? '', (v) => {
					if (v.trim()) rule.value = v;
					else delete rule.value;
				});
				break;
			case 'file-name':
				text('Name, for example Meeting *', rule.pattern, (v) => (rule.pattern = v));
				break;
		}
	}

	private look(el: HTMLElement): void {
		const { look } = this.plugin.settings;
		const touches = Object.values(look.touches).filter(Boolean).length;
		new Setting(settingGroup(el, 'Look'))
			.setName('Paper, size and hand-drawn touches')
			.setDesc(
				`${PAPER_OPTIONS[look.paper]} paper, ${LINE_OPTIONS[look.lines].toLowerCase()}, ${look.size}px, ${touches} of ${Object.keys(look.touches).length} hand-drawn touches on.`,
			)
			.addButton((b) =>
				b
					.setButtonText('Customize')
					.setCta()
					.onClick(() => new LookModal(this.app, this.plugin, () => this.display()).open()),
			);
	}

	private support(el: HTMLElement): void {
		const url = `https://github.com/mancopp/paper-and-ink/issues/new?template=bug_report.yml&plugin_version=${encodeURIComponent(this.plugin.manifest.version)}`;
		const desc = createFragment();
		desc.appendText('Found a layout glitch or theme conflict? ');
		desc.createEl('a', {
			text: 'Report a bug on GitHub',
			href: url,
			attr: { target: '_blank', rel: 'noopener noreferrer' },
		});
		desc.appendText('.');
		new Setting(settingGroup(el, 'Support')).setName('Bug reports').setDesc(desc);
	}
}
