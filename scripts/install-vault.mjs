// Installs a production build of the current code into a real vault, for testing without a release.
//
//   pnpm vault            check, build, and copy into the vault once
//   pnpm vault --watch    the same, then again on every change in src/
//   pnpm vault --restore  put back the release files saved before the first install
//
// The vault path is read from `.vault-path` (not tracked). Only main.js, manifest.json, and
// styles.css in <vault>/.obsidian/plugins/paper-and-ink/ are ever written; data.json and the
// rest of the vault are never touched, and nothing is deleted.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { watch } from 'node:fs';
import { copyFile, lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PLUGIN_ID = 'paper-and-ink';
// Written in this order, so main.js, which Obsidian loads, changes last.
const FILES = ['styles.css', 'manifest.json', 'main.js'];
const BUILD_DIR = 'dist';
const BACKUP_DIR = '.vault-backup';
const DEPLOYED_HASH = path.join(BACKUP_DIR, 'deployed.sha256');

class Refusal extends Error {}

const exists = (p) => lstat(p).then(() => true, () => false);
const sha256 = async (p) => createHash('sha256').update(await readFile(p)).digest('hex');

/** Resolves the plugin folder in the vault and refuses unless it is exactly what it should be. */
async function pluginDir() {
	let raw;
	try {
		raw = (await readFile('.vault-path', 'utf8')).trim();
	} catch {
		throw new Refusal('No .vault-path file. Create one containing the full path to your vault.');
	}
	if (!raw) throw new Refusal('.vault-path is empty.');
	const vault = path.resolve(raw.replace(/^~(?=$|\/)/, os.homedir()));

	const config = path.join(vault, '.obsidian');
	if (!(await lstat(config).catch(() => null))?.isDirectory()) {
		throw new Refusal(`${vault} is not an Obsidian vault (no .obsidian folder).`);
	}
	const dir = path.join(config, 'plugins', PLUGIN_ID);
	const dirStat = await lstat(dir).catch(() => null);
	if (!dirStat?.isDirectory()) {
		throw new Refusal(`Paper and Ink is not installed in ${vault}. Install it from Community plugins first.`);
	}
	let manifest;
	try {
		manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
	} catch {
		throw new Refusal(`${dir} has no readable manifest.json.`);
	}
	if (manifest.id !== PLUGIN_ID) throw new Refusal(`${dir} holds plugin "${manifest.id}", not ${PLUGIN_ID}.`);
	for (const file of FILES) {
		const stat = await lstat(path.join(dir, file)).catch(() => null);
		if (stat && !stat.isFile()) throw new Refusal(`${path.join(dir, file)} is not a regular file.`);
	}
	return dir;
}

function run(script) {
	console.log(`\n> pnpm ${script}`);
	const result = spawnSync('pnpm', [script], { stdio: 'inherit' });
	if (result.status !== 0) throw new Refusal(`pnpm ${script} failed, so nothing was installed.`);
}

/** Copies through a temporary file and a rename, so a file is never left half written. */
async function place(from, to) {
	const temp = `${to}.pai-tmp`;
	try {
		await copyFile(from, temp);
		await rename(temp, to);
	} catch (error) {
		await rm(temp, { force: true });
		throw error;
	}
}

/** Saves the installed files once, and again whenever something else (a release update) replaced our build. */
async function backUp(dir) {
	const installed = path.join(dir, 'main.js');
	const deployed = await readFile(DEPLOYED_HASH, 'utf8').catch(() => null);
	const current = (await exists(installed)) ? await sha256(installed) : null;
	if ((await exists(BACKUP_DIR)) && current === deployed) return;
	await mkdir(BACKUP_DIR, { recursive: true });
	for (const file of FILES) {
		if (await exists(path.join(dir, file))) await copyFile(path.join(dir, file), path.join(BACKUP_DIR, file));
	}
	console.log(`Saved the installed files to ${BACKUP_DIR}/ (pnpm vault --restore puts them back).`);
}

async function install(scripts) {
	const dir = await pluginDir();
	for (const script of scripts) run(script);
	for (const file of FILES) {
		if (!(await exists(path.join(BUILD_DIR, file)))) throw new Refusal(`${BUILD_DIR}/${file} is missing after the build.`);
	}
	await backUp(dir);
	for (const file of FILES) await place(path.join(BUILD_DIR, file), path.join(dir, file));
	await writeFile(DEPLOYED_HASH, await sha256(path.join(dir, 'main.js')));
	console.log(`\nInstalled into ${dir}`);
	console.log('Reload it in Obsidian: turn Paper and Ink off and on, or run "Reload app without saving".');
}

async function restore() {
	const dir = await pluginDir();
	for (const file of FILES) {
		if (!(await exists(path.join(BACKUP_DIR, file)))) throw new Refusal(`No backup of ${file} in ${BACKUP_DIR}/.`);
	}
	for (const file of FILES) await place(path.join(BACKUP_DIR, file), path.join(dir, file));
	await rm(DEPLOYED_HASH, { force: true });
	console.log(`Restored the saved files into ${dir}. Reload the plugin in Obsidian.`);
}

function watchSource() {
	let timer = null;
	let running = false;
	let again = false;
	const rebuild = async () => {
		if (running) return void (again = true);
		running = true;
		try {
			// Lint is skipped while watching to keep rebuilds fast; the type check runs inside build.
			await install(['test', 'build']);
		} catch (error) {
			report(error);
		}
		running = false;
		if (again) {
			again = false;
			void rebuild();
		}
	};
	const schedule = () => {
		clearTimeout(timer);
		timer = setTimeout(() => void rebuild(), 300);
	};
	watch('src', { recursive: true }, schedule);
	watch('manifest.json', schedule);
	console.log('\nWatching src/ for changes. Press Ctrl+C to stop.');
}

function report(error) {
	console.error(`\n${error instanceof Refusal ? error.message : (error?.stack ?? error)}`);
}

const args = new Set(process.argv.slice(2));
try {
	if (args.has('--restore')) {
		await restore();
	} else if (args.has('--watch')) {
		// Keep watching after a failed first install, so fixing the code retries it.
		await install(['lint', 'test', 'build']).catch(report);
		watchSource();
	} else {
		await install(['lint', 'test', 'build']);
	}
} catch (error) {
	report(error);
	process.exitCode = 1;
}
