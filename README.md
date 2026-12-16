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
npm run release        # macOS: signed Noda.app + .dmg + update files in release/v<version>/
```

Builds are signed for the updater, so they need `keys/noda-updater.key` (made once with `npx tauri signer generate`).
**Keep that key private and backed up.** It is git-ignored. If it's lost, installed copies can never accept another update.

## Shipping an update

When Noda opens it reads `latest.json` from the newest release at https://github.com/poopy-pants/noda-app/releases.
If that version is higher than the installed one, it offers **Update** / **Not now**. Update downloads, installs,
then quits and reopens Noda with the same map open.

```bash
npm run release -- 0.2.0 "What's new in this version"
```

This sets the version everywhere, builds, signs, and puts three files in `release/v0.2.0/`. Create a release tagged `v0.2.0`
on GitHub, attach all three files (`latest.json`, the `.app.tar.gz` and the `.dmg`) and publish it. Don't mark it as a draft
or pre-release, because then the app won't see it. The build is for Apple-silicon Macs (the Mac it's built on).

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
| Enter | Edit the selected topic · Enter again finishes typing |
| Shift+Enter | Add sibling after · Alt+Shift+Enter adds above |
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
