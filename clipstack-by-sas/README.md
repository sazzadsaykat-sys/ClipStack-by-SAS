<div align="center">

<img src="assets/icon.png" width="112" alt="ClipStack by SAS app icon">

# ClipStack by SAS

**The Windows clipboard history (Win+V) experience, for your Mac.**

Clipboard history · pinned items · paste as plain text · emoji, kaomoji &amp; symbols — all from your menu bar.

![macOS 11+](https://img.shields.io/badge/macOS-11%2B-000000?logo=apple&logoColor=white)
![Apple Silicon and Intel](https://img.shields.io/badge/Apple%20Silicon%20%2B%20Intel-supported-0a84ff)
![Electron 33](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f)

[**Download**](https://drive.google.com/drive/folders/1Uzo4UaQ2ttRq7jW-L9Cex6LoKeQaKj2u?usp=drive_link) · [Features](#features) · [Install](#install) · [Shortcuts](#shortcuts) · [Build from source](#build-from-source)

<img src="docs/screenshots/overview.png" alt="ClipStack by SAS: clipboard history, emoji panel, settings and dark mode" width="900">

</div>

---

## Why

Windows has had a great clipboard history for years: press **Win+V**, pick something you copied earlier, done. macOS doesn't. ClipStack by SAS brings that same flow to the Mac, as a small menu-bar app that stays out of your way.

## Features

| Windows clipboard (Win+V) | ClipStack by SAS |
| --- | --- |
| Win+V opens the history panel | **⌃⌘V** opens it (changeable in Settings) |
| History of copied text and images | Text, rich text and images. Keeps **25** items by default, configurable from 10 to 200 |
| Pin items so they stay | Pinned items sit at the top and survive *Clear all* and restarts |
| Delete one item / Clear all | Both. *Clear all* keeps pinned items, like Windows |
| Click an item to paste it | Click or press **↵**; it pastes straight into the app you were using |
| Paste as plain text | **⇧↵**, or the **Aa** button on rich-text items |
| Turn history on or off | Switch in Settings or the menu-bar menu |
| Unpinned items cleared on restart | Optional setting *Clear on restart* (off by default) |
| Emoji, Kaomoji and Symbols tabs (Win+.) | All three tabs, searchable, with *recently used* emoji. **⌃⌘.** opens the emoji tab |
| GIF search | Not included |
| Sync history across devices | Not included |

Extras that Windows doesn't have: **search** in every tab, full **keyboard navigation**, **dark mode**, and a **Skip sensitive items** option that ignores copies marked as concealed by password managers.

## Install

1. Download the DMG from the [download folder](https://drive.google.com/drive/folders/1Uzo4UaQ2ttRq7jW-L9Cex6LoKeQaKj2u?usp=drive_link):
   - **`…-arm64.dmg`** for Apple Silicon Macs (M1 and later)
   - **`…-x64.dmg`** for Intel Macs

   Not sure which? Apple menu → **About This Mac**. If the chip says *Apple M…*, use arm64; if it says *Intel*, use x64.
2. Open the DMG and drag **ClipStack by SAS** into **Applications**.
3. Open it. A clipboard icon appears in the menu bar.

### First launch (the app is not notarized)

ClipStack by SAS is signed ad-hoc, not with a paid Apple Developer ID, so macOS asks you to confirm it once:

- Right-click the app in Applications → **Open** → **Open**.
- If macOS still says the app is "damaged" or blocks it, run this in Terminal and open it again:

  ```bash
  xattr -cr "/Applications/ClipStack by SAS.app"
  ```

### Allow automatic pasting

To paste straight into the app you were typing in, grant **System Settings → Privacy & Security → Accessibility** to ClipStack by SAS, and accept the *System Events* prompt. Without it the app still copies the item to your clipboard and you press ⌘V yourself.

## Usage

Press **⌃⌘V**, or click the menu-bar icon. Pick an item and it is pasted into the app you were using. Right-click the menu-bar icon for quick actions (toggle history, clear history, launch at login, about, quit).

### Shortcuts

| Key | Action |
| --- | --- |
| **⌃⌘V** | Open clipboard history (global, changeable) |
| **⌃⌘.** | Open the emoji tab (global, changeable) |
| **↑ ↓ ← →** | Move through items |
| **↵** | Paste the selected item |
| **⇧↵** | Paste as plain text |
| **⌘P** | Pin / unpin the selected item |
| **⌦** or **⌘⌫** | Delete the selected item |
| **⌘1 – ⌘4** | Switch tab: Clipboard, Emoji, Kaomoji, Symbols |
| **⌘,** | Settings |
| **Esc** | Clear the search, or close the panel |

Just start typing to search. The default is ⌃⌘V rather than ⌘⇧V because ⌘⇧V is already "paste as plain text" in many apps.

### Settings

- Clipboard history on/off, and how many items to keep (10 / 25 / 50 / 100 / 200)
- Clear unpinned history on restart
- Skip sensitive items
- Both global shortcuts (click, press the new combination; **Esc** cancels, **⌫** clears)
- Launch at login
- Accessibility status, *Clear all*, *Delete everything* (also removes pinned items)
- About: version, author and website

## Privacy

- Everything stays on your Mac. The app makes **no network requests** and has no analytics or accounts.
- History is stored in `~/Library/Application Support/ClipStack by SAS/` (`history.json` plus an `images/` folder). **It is not encrypted**, so anyone with access to your user account can read it. Use *Delete everything* to wipe it.
- *Skip sensitive items* relies on the app you copied from marking the item as concealed (many password managers do). Items that aren't marked will be saved like any other copy.
- Files copied in Finder are not stored, and a single text or image item is capped at 10 MB.

## Known limitations

- **Not notarized** (see [First launch](#first-launch-the-app-is-not-notarized)).
- **Auto-paste needs Accessibility access**; without it you paste with ⌘V yourself.
- The panel opens next to the **mouse pointer**, not at the text caret like Windows does.
- Very new emoji can show as empty boxes if your macOS version doesn't include them yet.
- No GIF search and no cross-device sync.

## Build from source

Requires **Node.js 20+**. Building the DMG requires **macOS**.

```bash
git clone <this-repo-url>
cd ClipStack-by-SAS
npm install

npm start          # run from source
npm run dist       # macOS only: builds dist/ClipStack-by-SAS-<version>-arm64.dmg and -x64.dmg
npm run dist:dir   # macOS only: just the .app folders, faster
```

`npm run generate-assets` (needs Python 3 with Pillow) regenerates the app icon, menu-bar icons, DMG background and the emoji/kaomoji/symbol data in `renderer/data.js`.

A GitHub Actions workflow (`.github/workflows/build.yml`) builds the DMGs on a macOS runner whenever you push a tag like `v1.0.0`, and attaches them to the release.

### How it works

- **Capture:** Electron has no clipboard-change event, so the main process checks the pasteboard every 500 ms and stores new items (deduplicated, newest first).
- **Paste:** the chosen item is written back to the clipboard, the panel hides so focus returns to your app, then ⌘V is sent through System Events. It uses the physical **V** key code, so it works with any keyboard layout.
- **UI:** a frameless, always-on-top panel with native vibrancy; the renderer is plain HTML, CSS and JavaScript with no framework.

### Project layout

```
main.js              main process: clipboard watcher, history store, tray, hotkeys, paste-back
preload.js           safe bridge between the panel and the main process
renderer/            panel UI (index.html, style.css, app.js, data.js)
assets/              app icon and menu-bar icons
build/               DMG background artwork
scripts/             electron-builder hook (ad-hoc signing)
tools/               asset generator
docs/                screenshots and social preview image
```

## Roadmap

- Hide emoji your macOS version can't display
- Emoji skin-tone picker
- Optional sync through an iCloud Drive folder
- Developer ID signing and notarization, universal (single) binary

Ideas and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Built with [Electron](https://www.electronjs.org/). Emoji data comes from [Emojibase](https://emojibase.dev/) (MIT).

## Author

**Sazzad Ahmmed Saikat**
Web: [sasverse.netlify.app](https://sasverse.netlify.app)

## License

[MIT](LICENSE) © 2026 Sazzad Ahmmed Saikat
