<p align="center">
  <img src="docs/noda-icon.png" alt="Noda icon" width="128" height="128" />
</p>

<h1 align="center">Noda</h1>

<p align="center">
  <b>A calm, fast mind mapping app that keeps your ideas on your own computer.</b><br/>
  No accounts. No cloud. No tracking. Just you and your map.
</p>

<p align="center">
  <a href="https://github.com/poopy-pants/noda-app/releases/latest"><b>⬇ Download for macOS, Windows or Linux</b></a>
</p>

<p align="center">
  <img src="docs/screenshots/mind-map.png" alt="A mind map in Noda" width="900" />
</p>

## Why Noda?

- **Keyboard-first.** Press Tab to add an idea, Enter to add the next one, and keep typing. Your hands never leave the keys.
- **Private by design.** Maps are saved as files on your machine. Nothing is uploaded anywhere.
- **Five ways to see your ideas.** Mind Map, Logic Chart, Tree Chart, Timeline and Fishbone. Switch any time.
- **Make it yours.** Colour themes, light and dark mode, markers and stickers.
- **Present straight from your map.** Pitch mode turns your branches into slides.
- **Lots of layouts.** Mind map, logic chart, brace map, org chart, tree chart, timeline, fishbone, tree table, matrix and grid, each with style variants.
- **Boundaries, labels and tasks.** Group topics with a boundary, tag them with labels, and give them dates, a duration and progress.
- **Tidy or free.** Maps lay themselves out neatly, or switch on Free positioning (Map tab) and drag topics anywhere.
- **Checklists.** Turn any topic into a checklist, tick its subtopics off and watch the progress ring fill up.
- **Share it your way.** Export to PNG, SVG or Markdown.
- **Always up to date.** Noda checks for new versions when it opens and updates itself in one click.

## A quick look

| Tree Chart | Fishbone |
| --- | --- |
| <img src="docs/screenshots/tree-chart.png" alt="Tree chart layout" /> | <img src="docs/screenshots/fishbone.png" alt="Fishbone layout" /> |

| Dark theme | Stickers and markers |
| --- | --- |
| <img src="docs/screenshots/dark-theme.png" alt="Dark theme" /> | <img src="docs/screenshots/stickers.png" alt="Stickers panel" /> |

## Install

1. Go to the [latest release](https://github.com/poopy-pants/noda-app/releases/latest).
2. Download the file for your computer:
   - **Mac:** the `.dmg` file
   - **Windows:** the `.exe` or `.msi` file
   - **Linux:** the `.AppImage`, `.deb` or `.rpm` file
3. Open it and follow the usual install steps.

> **Mac users:** the first time you open Noda, right-click the app and choose **Open**.
> macOS shows a warning for apps that aren't from the App Store; you only need to do this once.

### Staying up to date

When a new version is out, Noda tells you as soon as you open it. Click **Update** and it installs the new version
and reopens with your map exactly where you left it. You can also check any time under **Map → Updates**.

<p align="center">
  <img src="docs/screenshots/update-prompt.png" alt="Update prompt" width="700" />
</p>

## Getting started in 30 seconds

1. Open Noda. You'll see a **Central Topic** to start from.
2. Press **Tab** to add a sub-idea, type, then press **Enter** to add another next to it.
3. Drag topics around to reorganise them.
4. Use the panel on the right to change the layout, colours and style.
5. Press **Cmd/Ctrl+S** to save your map as a `.noda` file.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| Tab | Add subtopic and start typing |
| Enter | Add sibling (or finish typing) · Shift+Enter adds above |
| F2 / Space / double-click | Edit topic text (or just start typing) |
| Double-click empty canvas, ⇧⌘Enter | New central topic |
| Right-click | Menu for the canvas or a topic (can be set to add a central topic instead, in Settings) |
| Cmd/Ctrl+N | New map |
| Cmd/Ctrl+L | Turn a topic into a checklist |
| Cmd/Ctrl+Enter | Tick a checklist item off |
| Cmd/Ctrl+, | Settings |
| Delete / Backspace | Delete topic and its branch (the central topic is protected) |
| Arrow keys | Move between topics · Alt+↑/↓ reorders siblings |
| Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z | Undo / redo |
| Cmd/Ctrl+S, Cmd/Ctrl+Shift+S, Cmd/Ctrl+O | Save, Save as, Open |
| Cmd/Ctrl+C / X / V | Copy, cut, paste branches |
| Cmd/Ctrl+/ | Collapse / expand |
| Cmd/Ctrl+= / - / 0 | Zoom in / out / fit |

Drag a topic onto another to move the branch there (drop on its top or bottom edge to reorder).

---

## For developers

Noda is built with [Tauri v2](https://tauri.app), React and TypeScript. It also runs as a normal website.

### Run it as a website

```bash
npm install
npm run build
npx serve dist        # or any static file server pointed at the dist folder
```

Opening `dist/index.html` straight from disk may not work in every browser; serve the folder instead.
In the browser, Open uses a file picker and Save/Export download files.

### Run it as a desktop app

Needs Node 20+ and the Rust toolchain (`rustup`, plus the Tauri v2 system prerequisites for your OS).

```bash
npm install
npm run tauri dev      # development window
```

### Shipping an update

`npm run release` (or `npm run release -- minor` / `major`) bumps the version, commits, tags and pushes.
GitHub Actions (`.github/workflows/release.yml`) then builds installers for macOS, Windows and Linux, signs the
updates and attaches `latest.json` to the release. Installed copies read that file when they open.

**One-time setup:** updates are signed with `keys/noda-updater.key` (git-ignored; **keep it private and backed up**,
because if it's lost, installed copies can never accept another update). In the GitHub repo, go to
Settings → Secrets and variables → Actions and add:

- `TAURI_SIGNING_PRIVATE_KEY`: the whole contents of `keys/noda-updater.key`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the key's password (leave empty if it has none)

The public half of the key (`keys/noda-updater.key.pub`) goes in `src-tauri/tauri.conf.json` under
`plugins → updater → pubkey`.

### Icons

The drawings are `src-tauri/icons/source/noda-blue.svg` (the app's icon) and `noda-light.svg` (the other choice in
Settings → General → App icon, kept as `src-tauri/icons/choices/light.png`). The app icons, the in-app icons
(`public/favicon.png`, `public/noda-icon.png`, `public/noda-icon-light.png`) and the README image (`docs/noda-icon.png`)
are made from them. At 32 px and smaller the eyes are bigger and plainer, so running `npx tauri icon` again on
`source/noda-icon-mac.png` would lose that.

On the desktop, Open/Save/Export use native file dialogs and save maps as `.noda` files (JSON inside; older `.json` maps still open) and export `.md`, `.png` and `.svg` files directly
(permissions are in `src-tauri/capabilities/default.json`).

### Structure of the code

- `src/model` – data types, themes, palettes, defaults
- `src/store` – Zustand store with zundo undo/redo
- `src/layout` – d3-hierarchy based layouts: Mind Map, Logic Chart (right/left), Tree Chart, Timeline, Fishbone
- `src/canvas` – React Flow canvas, topic and connector rendering
- `src/ui` – toolbar, inspector (Style / Pitch / Map, markers & stickers), outline, Pitch mode
- `src/services` – `fileService.ts` (Tauri dialog/fs with browser fallback) and exporters (PNG, SVG, Markdown)

## License

MIT. Free to use, change and share. See [LICENSE](LICENSE).
