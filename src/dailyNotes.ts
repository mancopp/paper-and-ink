import { moment, normalizePath, type App, type TFile } from 'obsidian';

export interface DailyNoteFormat {
	folder: string;
	format: string;
}

interface FormatOptions {
	enabled?: boolean;
	folder?: string;
	format?: string;
}

/** Neither plugin's settings are public API; read defensively. */
interface PluginHost {
	internalPlugins?: {
		getPluginById?(id: string): { enabled?: boolean; instance?: { options?: FormatOptions } } | null;
	};
	plugins?: {
		getPlugin?(id: string): { settings?: { daily?: FormatOptions } } | null;
	};
}

// Obsidian's typings export moment as a namespace, which isn't callable under esModuleInterop.
const parseDate = moment as unknown as (input: string, format: string, strict: boolean) => { isValid(): boolean };

function fromOptions(options: FormatOptions | undefined, fallback: DailyNoteFormat): DailyNoteFormat {
	const folder = options?.folder?.trim() ?? fallback.folder;
	return { folder: folder ? normalizePath(folder) : '', format: options?.format?.trim() || fallback.format };
}

export type DailyNoteSource = 'periodic-notes' | 'daily-notes' | 'own';

/** Periodic Notes if it handles daily notes, else the core Daily notes plugin, else the plugin's own setting. */
export function dailyNoteSource(app: App): { source: DailyNoteSource; options?: FormatOptions } {
	const host = app as unknown as PluginHost;
	const periodic = host.plugins?.getPlugin?.('periodic-notes')?.settings?.daily;
	if (periodic?.enabled) return { source: 'periodic-notes', options: periodic };
	const core = host.internalPlugins?.getPluginById?.('daily-notes');
	if (core?.enabled) return { source: 'daily-notes', options: core.instance?.options };
	return { source: 'own' };
}

export function dailyNoteFormat(app: App, fallback: DailyNoteFormat): DailyNoteFormat {
	const { options } = dailyNoteSource(app);
	return fromOptions(options ?? fallback, fallback);
}

export function isDailyNote(file: TFile, { folder, format }: DailyNoteFormat): boolean {
	if (file.extension !== 'md') return false;
	const prefix = folder ? `${folder}/` : '';
	if (!file.path.startsWith(prefix)) return false;
	const name = file.path.slice(prefix.length, -(file.extension.length + 1));
	return parseDate(name, format, true).isValid();
}
