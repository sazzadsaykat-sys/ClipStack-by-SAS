'use strict';
const {
  app, BrowserWindow, Tray, Menu, globalShortcut, clipboard, nativeImage,
  ipcMain, screen, systemPreferences, Notification, shell,
} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { execFile } = require('child_process');

const IS_MAC = process.platform === 'darwin';
const APP_NAME = 'ClipStack by SAS';
const AUTHOR = 'Sazzad Ahmmed Saikat';
const AUTHOR_SITE = 'https://sasverse.netlify.app';
const MAX_ITEM_BYTES = 10 * 1024 * 1024; // per-item cap (text or image)
const MAX_RICH_CHARS = 2 * 1024 * 1024;  // drop HTML/RTF flavours larger than this, keep plain text
const POLL_MS = 500;

const DEFAULTS = {
  historyEnabled: true,       // Settings > Clipboard history (on/off)
  hotkey: 'Control+Command+V',    // Windows: Win+V
  emojiHotkey: 'Control+Command+.', // Windows: Win+.
  maxItems: 25,               // Windows keeps 25
  clearOnRestart: false,      // Windows clears unpinned items on restart
  ignoreSensitive: true,      // skip concealed / transient pasteboard items (password managers)
  launchAtLogin: false,
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let win = null;
let tray = null;
let items = [];
let settings = { ...DEFAULTS };
let lastSig = null;
let saveTimer = null;
let dataDir, imagesDir, historyFile, settingsFile;
let hotkeyError = '';
let hotkeysSuspended = false;

/* ------------------------------------------------------------------ storage */
function initPaths() {
  dataDir = app.getPath('userData');
  imagesDir = path.join(dataDir, 'images');
  historyFile = path.join(dataDir, 'history.json');
  settingsFile = path.join(dataDir, 'settings.json');
  fs.mkdirSync(imagesDir, { recursive: true });
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJSONAtomic(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}

function loadAll() {
  settings = { ...DEFAULTS, ...readJSON(settingsFile, {}) };
  items = readJSON(historyFile, []);
  if (!Array.isArray(items)) items = [];
  items = items.filter((i) => i && i.id && (i.kind === 'text' || (i.kind === 'image' && i.image && fs.existsSync(path.join(imagesDir, i.image)))));
  if (settings.clearOnRestart) items = items.filter((i) => i.pinned);
  sweepImages();
}

function sweepImages() {
  try {
    const keep = new Set(items.filter((i) => i.image).map((i) => i.image));
    for (const f of fs.readdirSync(imagesDir)) if (!keep.has(f)) fs.rmSync(path.join(imagesDir, f), { force: true });
  } catch { /* ignore */ }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}
function saveNow() {
  try { writeJSONAtomic(historyFile, items); } catch (e) { console.error('save history failed', e); }
}
function saveSettings() {
  try { writeJSONAtomic(settingsFile, settings); } catch (e) { console.error('save settings failed', e); }
}

/* ---------------------------------------------------------------- clipboard */
const sha = (...parts) => {
  const h = crypto.createHash('sha1');
  for (const p of parts) { h.update(p); h.update('\0'); }
  return h.digest('hex');
};
const has = (fmt) => { try { return clipboard.has(fmt); } catch { return false; } };
const rawBuffer = (fmt) => {
  try { const b = clipboard.readBuffer(fmt); return b && b.length ? b : null; } catch { return null; }
};

function isSensitive() {
  return ['org.nspasteboard.ConcealedType', 'org.nspasteboard.TransientType', 'com.agilebits.onepassword']
    .some((f) => has(f) || !!rawBuffer(f));
}

function cheapBufferSig(buf) {
  const n = buf.length; const chunk = 8192;
  return sha('img', String(n), buf.subarray(0, chunk), buf.subarray(Math.max(0, (n >> 1) - chunk / 2), (n >> 1) + chunk / 2), buf.subarray(Math.max(0, n - chunk)));
}

// Returns null (nothing storable), {sensitive:true}, or {kind, sig, ...}
function readClipboard() {
  if (settings.ignoreSensitive && isSensitive()) return { sensitive: true };

  const text = clipboard.readText();
  if (text && text.trim()) {
    let html = clipboard.readHTML() || '';
    let rtf = clipboard.readRTF() || '';
    if (!html && has('public.file-url')) return null; // Finder file copies are not stored (same as Windows)
    if (html.length > MAX_RICH_CHARS) html = '';
    if (rtf.length > MAX_RICH_CHARS) rtf = '';
    if (Buffer.byteLength(text) > MAX_ITEM_BYTES) return null;
    return { kind: 'text', text, html, rtf, sig: sha('t', text, html, rtf) };
  }

  let buf = rawBuffer('public.png') || rawBuffer('public.tiff');
  let viaImage = false;
  if (!buf && clipboard.availableFormats().some((f) => f.startsWith('image/'))) {
    const img = clipboard.readImage();
    if (!img.isEmpty()) { buf = img.toPNG(); viaImage = true; }
  }
  if (buf) {
    return {
      kind: 'image',
      sig: viaImage ? sha('img', String(buf.length), buf.subarray(0, 4096), buf.subarray(-4096)) : cheapBufferSig(buf),
      // createFromBuffer can't decode TIFF, so let the clipboard API convert it
      getPng: () => (viaImage ? buf : rawBuffer('public.png') || clipboard.readImage().toPNG()),
    };
  }
  return null;
}

function syncLastSig() {
  const c = readClipboard();
  if (c && !c.sensitive) lastSig = c.sig;
}

function poll() {
  if (!settings.historyEnabled) return;
  let c;
  try { c = readClipboard(); } catch (e) { return; }
  if (!c) return;
  if (c.sensitive) { lastSig = 'sensitive'; return; }
  if (c.sig === lastSig) return;
  lastSig = c.sig;
  addFromClipboard(c);
}

function addFromClipboard(c) {
  let item = items.find((i) => i.sig === c.sig);
  if (item) {
    item.ts = Date.now(); // re-copying an item moves it to the top
  } else {
    item = { id: crypto.randomUUID(), sig: c.sig, kind: c.kind, ts: Date.now(), pinned: false };
    if (c.kind === 'text') {
      item.text = c.text; item.html = c.html; item.rtf = c.rtf;
    } else {
      const png = c.getPng();
      if (!png || !png.length || png.length > MAX_ITEM_BYTES) return;
      const size = nativeImage.createFromBuffer(png).getSize();
      item.image = `${item.id}.png`;
      item.width = size.width; item.height = size.height; item.bytes = png.length;
      fs.writeFileSync(path.join(imagesDir, item.image), png);
    }
    items.unshift(item);
  }
  items.sort((a, b) => b.ts - a.ts);
  enforceLimit();
  scheduleSave();
  broadcast();
}

function removeItemFiles(it) {
  if (it.image) fs.rmSync(path.join(imagesDir, it.image), { force: true });
}

function enforceLimit() {
  const max = Math.max(1, Number(settings.maxItems) || 25);
  const unpinned = items.filter((i) => !i.pinned);
  if (unpinned.length <= max) return;
  const drop = new Set(unpinned.slice(max).map((i) => i.id)); // items are newest-first
  items = items.filter((i) => { if (drop.has(i.id)) { removeItemFiles(i); return false; } return true; });
}

function writeItemToClipboard(item, plain) {
  if (item.kind === 'text') {
    const data = { text: item.text };
    if (!plain) { if (item.html) data.html = item.html; if (item.rtf) data.rtf = item.rtf; }
    clipboard.write(data);
  } else {
    clipboard.write({ image: nativeImage.createFromPath(path.join(imagesDir, item.image)) });
  }
  syncLastSig();
}

/* -------------------------------------------------------------- paste-back */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function notify(title, body) {
  try { new Notification({ title, body, silent: true }).show(); } catch { /* ignore */ }
}

function accessibilityTrusted(prompt = false) {
  if (!IS_MAC) return true;
  try { return systemPreferences.isTrustedAccessibilityClient(prompt); } catch { return false; }
}

async function pasteIntoFrontApp() {
  hidePanel();
  if (!IS_MAC) return false;
  await sleep(110);
  if (!accessibilityTrusted(false)) {
    accessibilityTrusted(true); // shows the system prompt
    notify('Copied — press ⌘V to paste', 'Allow ClipStack by SAS in System Settings → Privacy & Security → Accessibility to paste automatically.');
    return false;
  }
  // key code 9 = physical "V" key, so it works with any keyboard layout (including Bangla)
  return new Promise((resolve) => execFile('osascript', ['-e', 'tell application "System Events" to key code 9 using command down'], (err) => {
    if (err) notify('Copied — press ⌘V to paste', 'ClipStack by SAS could not send the paste keystroke. Check Accessibility / Automation permissions.');
    resolve(!err);
  }));
}

function snapshotClipboard() {
  const img = clipboard.readImage();
  return { text: clipboard.readText(), html: clipboard.readHTML(), rtf: clipboard.readRTF(), image: img.isEmpty() ? null : img };
}
function restoreClipboard(s) {
  const data = {};
  if (s.text) data.text = s.text;
  if (s.html) data.html = s.html;
  if (s.rtf) data.rtf = s.rtf;
  if (s.image && !s.text) data.image = s.image;
  if (Object.keys(data).length) clipboard.write(data); else clipboard.clear();
  syncLastSig();
}

async function insertText(text) {
  // Emoji / kaomoji / symbols are inserted without polluting clipboard history.
  const snap = snapshotClipboard();
  clipboard.writeText(text);
  syncLastSig();
  const pasted = await pasteIntoFrontApp();
  if (!pasted) return; // keep it on the clipboard so ⌘V still works
  await sleep(450);
  restoreClipboard(snap);
}

/* ------------------------------------------------------------------ window */
function createWindow() {
  win = new BrowserWindow({
    width: 392,
    height: 540,
    show: false,
    frame: false,
    resizable: false,
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: true,
    type: IS_MAC ? 'panel' : undefined,
    vibrancy: IS_MAC ? 'popover' : undefined,
    visualEffectState: 'active',
    backgroundColor: IS_MAC ? '#00000000' : '#202124',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  if (IS_MAC) {
    win.setAlwaysOnTop(true, 'pop-up-menu');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    app.dock.hide();
  }
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('blur', () => { if (win.isVisible()) hidePanel(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function showPanel(opts = {}) {
  if (!win) return;
  const { anchor = 'cursor', tab = 'clipboard' } = opts;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const wa = display.workArea;
  const [w, h] = win.getSize();
  let x; let y;
  if (anchor === 'tray' && tray) {
    const b = tray.getBounds();
    x = Math.round(b.x + b.width / 2 - w / 2);
    y = b.y + b.height + 4;
  } else {
    x = cursor.x - 28;
    y = cursor.y + 20;
  }
  x = Math.min(Math.max(x, wa.x + 8), wa.x + wa.width - w - 8);
  y = Math.min(Math.max(y, wa.y + 8), wa.y + wa.height - h - 8);
  win.setPosition(x, y, false);
  win.webContents.send('panel:shown', { tab });
  broadcast();
  if (IS_MAC) app.show();
  win.show();
  win.focus();
}

function hidePanel() {
  if (!win || !win.isVisible()) return;
  win.hide();
  if (hotkeysSuspended) registerHotkeys(); // shortcut recording was interrupted
  if (IS_MAC) app.hide(); // hands focus back to the app the user was typing in
}

function togglePanel(opts) {
  if (win && win.isVisible()) hidePanel(); else showPanel(opts);
}

/* --------------------------------------------------------------- ipc/state */
function publicItem(i) {
  const base = { id: i.id, kind: i.kind, ts: i.ts, pinned: !!i.pinned };
  if (i.kind === 'text') {
    return { ...base, text: i.text.length > 3000 ? i.text.slice(0, 3000) : i.text, length: i.text.length, rich: !!(i.html || i.rtf) };
  }
  return { ...base, src: pathToFileURL(path.join(imagesDir, i.image)).href, width: i.width, height: i.height, bytes: i.bytes };
}

function snapshotState() {
  return {
    items: items.map(publicItem),
    settings,
    accessibility: accessibilityTrusted(false),
    hotkeyError,
    platform: process.platform,
    version: app.getVersion(),
  };
}

function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('state:update', snapshotState());
  rebuildTrayMenu();
}

function registerHotkeys() {
  globalShortcut.unregisterAll();
  hotkeysSuspended = false;
  hotkeyError = '';
  const reg = (accel, fn, label) => {
    if (!accel) return;
    try {
      if (!globalShortcut.register(accel, fn)) hotkeyError += `${label} shortcut (${accel}) is already used by another app. `;
    } catch { hotkeyError += `${label} shortcut (${accel}) is invalid. `; }
  };
  reg(settings.hotkey, () => togglePanel({ tab: 'clipboard' }), 'Clipboard');
  reg(settings.emojiHotkey, () => togglePanel({ tab: 'emoji' }), 'Emoji');
}

function applySettings(patch) {
  const prev = { ...settings };
  settings = { ...settings, ...patch };
  settings.maxItems = Math.min(200, Math.max(5, Number(settings.maxItems) || 25));
  if (patch.hotkey !== undefined || patch.emojiHotkey !== undefined) registerHotkeys();
  if (patch.launchAtLogin !== undefined) app.setLoginItemSettings({ openAtLogin: !!settings.launchAtLogin });
  if (patch.historyEnabled === true && !prev.historyEnabled) syncLastSig();
  if (patch.maxItems !== undefined) { enforceLimit(); scheduleSave(); }
  saveSettings();
  broadcast();
}

function clearHistory(includePinned) {
  items = items.filter((i) => {
    if (includePinned || !i.pinned) { removeItemFiles(i); return false; }
    return true;
  });
  scheduleSave();
  broadcast();
}

function registerIpc() {
  ipcMain.handle('state:get', () => snapshotState());
  ipcMain.handle('history:paste', async (_e, id, plain) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    writeItemToClipboard(item, !!plain);
    await pasteIntoFrontApp();
  });
  ipcMain.handle('history:copy', (_e, id) => {
    const item = items.find((i) => i.id === id);
    if (item) writeItemToClipboard(item, false);
  });
  ipcMain.handle('history:pin', (_e, id) => {
    const item = items.find((i) => i.id === id);
    if (item) { item.pinned = !item.pinned; enforceLimit(); scheduleSave(); broadcast(); }
  });
  ipcMain.handle('history:delete', (_e, id) => {
    const idx = items.findIndex((i) => i.id === id);
    if (idx >= 0) { removeItemFiles(items[idx]); items.splice(idx, 1); scheduleSave(); broadcast(); }
  });
  ipcMain.handle('history:clear', (_e, includePinned) => clearHistory(!!includePinned));
  ipcMain.handle('insert:text', (_e, text) => { if (typeof text === 'string' && text) return insertText(text); });
  ipcMain.handle('settings:set', (_e, patch) => {
    if (patch && typeof patch === 'object') applySettings(patch);
    return snapshotState();
  });
  ipcMain.handle('hotkeys:suspend', (_e, on) => { if (on) { hotkeysSuspended = true; globalShortcut.unregisterAll(); } else registerHotkeys(); });
  ipcMain.handle('app:openAccessibility', () => {
    accessibilityTrusted(true);
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
  });
  ipcMain.handle('app:openWebsite', () => shell.openExternal(AUTHOR_SITE)); // fixed URL only
  ipcMain.handle('panel:hide', () => hidePanel());
  ipcMain.handle('app:quit', () => app.quit());
}

/* -------------------------------------------------------------------- tray */
function trayIcon() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayTemplate.png'));
  img.setTemplateImage(true);
  return img;
}

function rebuildTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: 'Show Clipboard History', click: () => showPanel({ anchor: 'tray' }) },
    { label: 'Show Emoji Panel', click: () => showPanel({ anchor: 'tray', tab: 'emoji' }) },
    { type: 'separator' },
    { label: 'Clipboard History', type: 'checkbox', checked: settings.historyEnabled, click: (mi) => applySettings({ historyEnabled: mi.checked }) },
    { label: 'Clear History (keep pinned)', click: () => clearHistory(false) },
    { type: 'separator' },
    { label: 'Launch at Login', type: 'checkbox', checked: !!settings.launchAtLogin, click: (mi) => applySettings({ launchAtLogin: mi.checked }) },
    { type: 'separator' },
    { label: 'About ClipStack by SAS', click: () => app.showAboutPanel() },
    { type: 'separator' },
    { label: 'Quit ClipStack by SAS', accelerator: 'Command+Q', click: () => app.quit() },
  ]);
  tray.setContextMenu(null);
  tray.__menu = menu;
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip('ClipStack by SAS — clipboard history');
  tray.on('click', () => togglePanel({ anchor: 'tray' }));
  tray.on('right-click', () => { if (tray.__menu) tray.popUpContextMenu(tray.__menu); });
  rebuildTrayMenu();
}

/* --------------------------------------------------------------- lifecycle */
app.on('second-instance', () => showPanel({ anchor: 'cursor' }));
app.on('window-all-closed', (e) => e.preventDefault());
app.on('will-quit', () => { globalShortcut.unregisterAll(); clearTimeout(saveTimer); saveNow(); });

app.setAboutPanelOptions({
  applicationName: APP_NAME,
  applicationVersion: app.getVersion(),
  copyright: `Created by ${AUTHOR}`,
  credits: `Web: ${AUTHOR_SITE.replace('https://', '')}`,
  website: AUTHOR_SITE,
});

app.whenReady().then(() => {
  initPaths();
  loadAll();
  registerIpc();
  createWindow();
  createTray();
  registerHotkeys();
  app.setLoginItemSettings({ openAtLogin: !!settings.launchAtLogin });
  syncLastSig(); // don't import whatever is already on the clipboard at launch
  setInterval(poll, POLL_MS);
  broadcast();
  if (IS_MAC && !accessibilityTrusted(false)) {
    // First run: ask once so pasting straight into other apps works.
    setTimeout(() => accessibilityTrusted(true), 1500);
  }
});
