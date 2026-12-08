# Changelog

All notable changes to ClipStack by SAS are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed
- Emoji, kaomoji and symbols are no longer replaced on the clipboard before the paste happens, or when auto-paste fails.
- Global shortcuts no longer stay disabled after shortcut recording is interrupted.
- TIFF-only images are no longer saved as empty files.
- A new search or reopened panel selects the first result, not a previously selected one.
- Enter no longer triggers a paste while an input method is composing.
- Moved the project to the repository root so GitHub Actions and templates work.

## [1.0.0] - 2026-12-08

First public release.

### Added
- Clipboard history for text, rich text and images (25 items by default, 10 to 200 configurable).
- Pinned items that survive *Clear all* and restarts.
- Click or Enter to paste into the previous app; Shift+Enter to paste as plain text.
- Delete one item, *Clear all* (keeps pinned), and *Delete everything*.
- Emoji, Kaomoji and Symbols tabs with search and recently used emoji.
- Global shortcuts (⌃⌘V for history, ⌃⌘. for emoji), both changeable in Settings.
- Menu-bar icon with a quick-actions menu, launch at login, and light and dark mode.
- Option to skip sensitive (concealed) clipboard items and to clear unpinned history on restart.
- About section in Settings with version, author and website.
- Builds for Apple Silicon (arm64) and Intel (x64).

### Known issues
- Not notarized by Apple; first launch needs right-click → Open.
- Very new emoji can render as empty boxes on older macOS versions.
- No GIF search or cross-device sync.
