<p align="center">
  <img src="docs/noda-icon.png" alt="Noda icon" width="128" height="128" />
</p>

# Noda

A fast, local-first mind mapping app for macOS, Windows and Linux (Tauri v2), which also runs in a normal browser.
No accounts, no cloud, no telemetry, no AI — every map stays on your machine. The desktop app's only network call is
an update check against this project's GitHub releases when it opens.

## Run it as a website

```bash
npm install
npm run build
npx serve dist        # or any static file server pointed at the dist folder
```

Opening `dist/index.html` straight from disk may not work in every browser; serve the folder instead.
In the browser, Open uses a file picker and Save/Export download files.

## Run it as a desktop app

Needs Node 20+ and the Rust toolchain (`rustup`, plus the Tauri v2 system prerequisites for your OS).

```bash
npm install
npm run tauri dev      # development window
npm run release        # publish a new version (see below)
```

Updates are signed, so they need `keys/noda-updater.key` (made once with `npx tauri signer generate`).
**Keep that key private and backed up.** It is git-ignored. If it's lost, installed copies can never accept another update.

## Shipping an update

When Noda opens, it reads `latest.json` from the newest release at https://github.com/poopy-pants/noda-app/releases.
If that version is higher than the installed one, it offers **Update** / **Not now**. Update downloads and installs the
new version, then quits and reopens Noda with the same map open. **Map → Updates → Check for updates** does the same check
on demand and tells you the result.

`npm run release` (or `npm run release -- minor` / `major`) bumps the version, commits, tags and pushes. GitHub Actions
(`.github/workflows/release.yml`) then builds the installers for macOS, Windows and Linux. It signs the updates and
attaches `latest.json` to the release.

**One-time setup:** in the GitHub repo, go to Settings → Secrets and variables → Actions → New repository secret. Name it
`TAURI_SIGNING_PRIVATE_KEY` and paste the whole contents of `keys/noda-updater.key` as the value. Without this secret the
release build stops with an error, because a release without signed update files is invisible to installed copies.

The macOS build is not notarised. On another Mac, right-click Noda → Open the first time to get past Gatekeeper.
App icons are generated from `src-tauri/icons/source/noda-icon-mac.png` with `npx tauri icon`. The original artwork is
`src-tauri/icons/source/noda-artwork.jpeg`. The in-app icons (`public/favicon.png`, `public/noda-icon.png`) and the
README image (`docs/noda-icon.png`) are made from the same artwork.

On the desktop, Open/Save/Export use native file dialogs and write `.json`, `.md`, `.png` and `.svg` files directly
(permissions are in `src-tauri/capabilities/default.json`).

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | Add subtopic and start typing |
| Enter | Add sibling (or finish typing) · Shift+Enter adds above |
| F2 / Space / double-click | Edit topic text (or just start typing) |
| Right-click / double-click empty canvas, ⇧⌘Enter | New central topic |
| Delete / Backspace | Delete topic and its branch (the central topic is protected) |
| Arrow keys | Move between topics · Alt+↑/↓ reorders siblings |
| Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z | Undo / redo |
| Cmd/Ctrl+S, Cmd/Ctrl+Shift+S, Cmd/Ctrl+O | Save, Save as, Open |
| Cmd/Ctrl+C / X / V | Copy, cut, paste branches |
| Cmd/Ctrl+/ | Collapse / expand |
| Cmd/Ctrl+= / - / 0 | Zoom in / out / fit |

Drag a topic onto another to move the branch there (drop on its top or bottom edge to reorder).

## Structure of the code

- `src/model` – data types, themes, palettes, defaults
- `src/store` – Zustand store with zundo undo/redo
- `src/layout` – d3-hierarchy based layouts: Mind Map, Logic Chart (right/left), Tree Chart, Timeline, Fishbone
- `src/canvas` – React Flow canvas, topic and connector rendering
- `src/ui` – toolbar, inspector (Style / Pitch / Map, markers & stickers), outline, Pitch mode
- `src/services` – `fileService.ts` (Tauri dialog/fs with browser fallback) and exporters (PNG, SVG, Markdown)
