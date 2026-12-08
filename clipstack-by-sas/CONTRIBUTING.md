# Contributing to ClipStack by SAS

Thanks for taking the time to help! Bug reports, ideas and pull requests are all welcome.

## Reporting bugs and suggesting features

Open an [issue](../../issues/new/choose) and pick the matching template. For bugs, please include your macOS version, whether you have an Apple Silicon or Intel Mac, and the steps to reproduce.

Found a security problem? Please read [SECURITY.md](SECURITY.md) first and don't open a public issue.

## Development setup

You need **Node.js 20+** and, to test the app properly, a **Mac** (the tray icon, global shortcuts, pasteboard handling and auto-paste are macOS features).

```bash
git clone <this-repo-url>
cd ClipStack-by-SAS
npm install
npm start
```

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app from source |
| `npm run dist` | Builds the DMGs into `dist/` (macOS only) |
| `npm run dist:dir` | Builds just the `.app` folders (macOS only) |
| `npm run generate-assets` | Regenerates icons, DMG background and emoji data (needs Python 3 + Pillow) |

## Project layout

- `main.js` runs the clipboard watcher, history storage, tray menu, global shortcuts and paste-back.
- `preload.js` is the only bridge between the panel and the main process. Keep it small and don't expose anything the panel doesn't need.
- `renderer/` is the panel UI (plain HTML, CSS and JS, no framework). `renderer/data.js` is generated, so edit `tools/generate_assets.py` instead of editing it by hand.

## Guidelines

- **Keep it private and lightweight:** no network requests, no analytics, no accounts.
- Keep the panel fast: avoid heavy dependencies and expensive work in the 500 ms clipboard check.
- Follow the existing code style (2-space indent, single quotes, semicolons).
- Update `README.md` and `CHANGELOG.md` when you change behaviour users can see.
- Test by hand on macOS before opening a PR: copy text, rich text and an image; pin, delete and clear; paste into another app; try both global shortcuts; check light and dark mode.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Make your change in a focused commit or two.
3. Open a PR and fill in the template.
