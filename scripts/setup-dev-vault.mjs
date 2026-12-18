// Installs the Hot Reload plugin into the test vault (once), so `pnpm dev` rebuilds reload automatically.
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const HOT_RELOAD_VERSION = '0.3.1';
const dir = 'dev-vault/.obsidian/plugins/hot-reload';
const files = ['main.js', 'manifest.json'];

const exists = (p) => access(p).then(() => true, () => false);

if (!(await Promise.all(files.map((f) => exists(path.join(dir, f))))).every(Boolean)) {
	await mkdir(dir, { recursive: true });
	for (const file of files) {
		const url = `https://github.com/pjeby/hot-reload/releases/download/${HOT_RELOAD_VERSION}/${file}`;
		const res = await fetch(url);
		if (!res.ok) throw new Error(`Downloading ${url} failed: ${res.status}`);
		await writeFile(path.join(dir, file), Buffer.from(await res.arrayBuffer()));
	}
	console.log(`Installed Hot Reload ${HOT_RELOAD_VERSION} into the test vault.`);
}
