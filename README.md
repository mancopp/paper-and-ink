# Paper and Ink

An Obsidian plugin that makes selected notes look handwritten on real paper, in any color scheme, while leaving the rest of your vault and theme untouched.

Works on desktop and mobile (requires Obsidian 1.8.0+).

![Paper and Ink in light mode on cream dotted paper with circle checkboxes, highlights, links, callouts, and tables](docs/screenshots/light-dotted.png)

![Paper and Ink in dark mode on ruled paper with square checkboxes, callouts, and code blocks](docs/screenshots/dark-ruled.png)

## Installation

### From Obsidian Community plugins (recommended)

1. Open **Settings → Community plugins** and click **Browse**.
2. Search for **Paper and Ink** (or open its [Community Directory page](https://community.obsidian.md/plugins/paper-and-ink)).
3. Click **Install**, then **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/mancopp/paper-and-ink/releases).
2. Create the folder `<your-vault>/.obsidian/plugins/paper-and-ink/` and copy those three files into it.
3. Reload Obsidian and enable **Paper and Ink** in **Settings → Community plugins**.

## Usage & settings

On first launch, an opt-in welcome prompt asks if you want to style your daily notes; nothing changes until you confirm or add a rule yourself.

Open **Settings → Paper and Ink** to configure:

- **Rules:** choose which notes get the paper look (each rule shows whether it matches the currently open note).
- **Look:** click **Customize** to adjust paper color, lines, text size, text thickness, pen thickness, checkbox shape, and hand-drawn touches next to a live preview.

All settings are stored in `.obsidian/plugins/paper-and-ink/data.json` and can also be edited directly; changes apply immediately.

```json
{
	"enabled": true,
	"appearance": "theme",
	"rules": [
		{ "type": "daily-note" },
		{ "type": "folder", "folder": "Journal" },
		{ "type": "tag", "tag": "sketch" },
		{ "type": "property", "property": "type", "value": "journal" },
		{ "type": "file-name", "pattern": "Meeting *" }
	],
	"dailyNotes": { "folder": "", "format": "YYYY-MM-DD" },
	"look": {
		"size": 23,
		"weight": 400,
		"paper": "cream",
		"lines": "dotted",
		"pen": "bold",
		"checkbox": "circle",
		"touches": { "checkboxes": true, "icons": true, "highlights": true, "strikes": true, "links": true, "headings": true, "dividers": true, "quotes": true, "tables": true, "callouts": true }
	}
}
```

### Rules

- A note gets the paper look when any rule matches it.
- `folder` includes subfolders. `tag` includes nested tags (`sketch` matches `#sketch/ideas`) in both properties and note text. A `property` rule without `value` matches any note that has that property set. `file-name` supports `*` and `?`, matching against the full path when the pattern contains `/`. All matching is case-insensitive.
- Daily notes read settings from Periodic Notes when its daily notes are enabled, otherwise from the core Daily notes plugin, otherwise from `dailyNotes`.
- A note property `paper-and-ink: on` or `paper-and-ink: off` overrides all rules.
- The command **Turn the paper look on or off for this note** flips the open note by setting that property, or removing it when the rules alone already give the result.
- The command **Turn the paper look on or off everywhere** toggles styling globally (`enabled`).

### Look

Paper with a black fineliner in Playpen Sans (bundled with Latin, Latin Extended, and Cyrillic character sets for offline use; this brings `main.js` to ~937 KB). Every paper color has a light and a dark version; `appearance` follows Obsidian's theme (`theme`) or locks to `light` or `dark`.

- `size`: text size in pixels (`14` to `32`); line spacing scales with it.
- `weight`: text thickness (`200` to `600`). Bold text is 200 heavier and headings 250 heavier (capped at 800).
- `paper`: `cream`, `white`, `yellow`, `green`, or `kraft`.
- `lines`: `blank`, `ruled`, `dotted`, or `grid`.
- `pen`: `thin`, `bold`, or `extra-bold` stroke widths for hand-drawn lines (strikethroughs, link and heading underlines, dividers, quote lines, table borders, and callout boxes).
- `checkbox`: `circle` (with a dot) or `square` (with a tick) when hand-drawn checkboxes are enabled.
- `touches`: toggles hand-drawn checkboxes, task icons, highlighter strokes, strikethroughs for struck text and done or canceled tasks, blue-pen links with hand-drawn underlines, heading underlines (reading view), dividers, blockquote lines, table borders, and callout boxes.

### Task icons

Besides `[ ]` and `[x]`, these characters get a hand-drawn icon. They are the ones Minimal, Things, and most other themes use:

| | | | |
|---|---|---|---|
| `[/]` incomplete | `[-]` canceled | `[>]` forwarded | `[<]` scheduled |
| `[?]` question | `[!]` important | `[*]` star | `["]` quote |
| `[l]` location | `[b]` bookmark | `[i]` information | `[S]` savings |
| `[I]` idea | `[p]` pros | `[c]` cons | `[f]` fire |
| `[k]` key | `[w]` win | `[u]` up | `[d]` down |

- Colors follow your theme, adjusted to stay readable on the paper.
- Any other character keeps the icon from your theme.
- If your theme gives some of these characters another meaning (ITS Theme swaps `[i]` and `[I]`, for example), turn off **Hand-drawn task icons** to use the theme's icons.

## Credits & licenses

- **Paper and Ink:** [MIT License](LICENSE).
- **Playpen Sans:** Copyright 2023 The Playpen Sans Project Authors ([TypeTogether/Playpen-Sans](https://github.com/TypeTogether/Playpen-Sans)), licensed under the [SIL Open Font License 1.1](fonts/LICENSES/playpen-sans-OFL.txt). Bundled in `main.js` (weights 200-800; Latin, Latin Extended, and Cyrillic subsets).
- **roughjs:** Copyright (c) 2019 Preet Shihn ([rough-stuff/rough](https://github.com/rough-stuff/rough)), licensed under the MIT License.
- **sketchyicons:** Copyright (c) 2026 Julien Montagne ([Fantomiald/sketchyicons](https://github.com/Fantomiald/sketchyicons)), licensed under the MIT License. The task icons are derived from [Lucide](https://lucide.dev) (ISC License) and [Feather](https://feathericons.com) (MIT License).
- Hand-drawn stroke weights and roughness are inspired by [Excalidraw](https://github.com/excalidraw/excalidraw).

## Development & contributing

Found a bug or theme conflict? [Report a bug](https://github.com/mancopp/paper-and-ink/issues/new?template=bug_report.yml) or open a [feature request](https://github.com/mancopp/paper-and-ink/issues/new?template=feature_request.yml). Pull requests are also welcome via [GitHub Issues](https://github.com/mancopp/paper-and-ink/issues).

Requirements: Node 22+, pnpm 10.

```sh
pnpm install
pnpm dev        # watch build into dev-vault/, installs Hot Reload on first run
```

`dev-vault/` is a self-contained test vault included for local development. Open it in Obsidian (*Open folder as vault*) and choose *Trust author and enable plugins*. Every save rebuilds the plugin and Hot Reload reloads it automatically.

| Command | What it does |
|---|---|
| `pnpm dev` | Watch build into `dev-vault/.obsidian/plugins/paper-and-ink/` |
| `pnpm build` | Type check and clean production build into `dist/` |
| `pnpm lint` | ESLint with `eslint-plugin-obsidianmd` |
| `pnpm typecheck` | TypeScript check only |
| `pnpm test` | Unit tests for rules, colors, contrast, and task icons |
| `pnpm fonts` | Re-download and subset Playpen Sans from Google Fonts |
