(() => {
  'use strict';
  const api = window.clipstack;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const ICON = {
    pin: '<svg viewBox="0 0 20 20" width="14" height="14"><path fill="currentColor" d="M12.6 2.2l5.2 5.2-1.5.5-2.6 2.6.3 3.4-1.2 1.2-3.1-3.1-4.6 4.6-.9-.9 4.6-4.6L5.7 8l1.2-1.2 3.4.3 2.6-2.6z"/></svg>',
    trash: '<svg viewBox="0 0 20 20" width="14" height="14"><path fill="currentColor" d="M7.5 2h5l.6 1.5H17V5H3V3.5h3.9zM4.5 6.5h11l-.7 10.2a1.5 1.5 0 01-1.5 1.3H6.7a1.5 1.5 0 01-1.5-1.3z"/></svg>',
    clock: '<svg viewBox="0 0 20 20" width="16" height="16"><circle cx="10" cy="10" r="7.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 5.7V10l3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    clip: '<svg viewBox="0 0 20 20" width="38" height="38"><rect x="4" y="4" width="12" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="7" y="2" width="6" height="4" rx="1.2" fill="currentColor"/></svg>',
  };

  const TABS = ['clipboard', 'emoji', 'kaomoji', 'symbols'];
  const PLACEHOLDER = { clipboard: 'Search clipboard', emoji: 'Search emoji', kaomoji: 'Search kaomoji', symbols: 'Search symbols' };
  const EMOJI_GROUPS = [
    ['smileys', '😀', 'Smileys & Emotion'], ['people', '👋', 'People & Body'], ['animals', '🐻', 'Animals & Nature'],
    ['food', '🍔', 'Food & Drink'], ['travel', '✈️', 'Travel & Places'], ['activities', '⚽', 'Activities'],
    ['objects', '💡', 'Objects'], ['symbols', '🔣', 'Symbols'], ['flags', '🏁', 'Flags'],
  ];

  let S = { items: [], settings: {}, accessibility: true, hotkeyError: '', version: '' };
  let tab = 'clipboard';
  let query = '';
  let sel = 0;
  let settingsOpen = false;
  let recording = null;
  let emojiCat = 'recent';
  let symCat = 'General';
  let kaoCat = 'All';
  let toastTimer = null;

  const search = $('#search');
  const content = $('#content');
  const subhead = $('#subhead');
  const footer = $('#footer');
  const settingsEl = $('#settings');

  /* ------------------------------------------------------------ helpers */
  const getRecent = () => { try { return JSON.parse(localStorage.getItem('cs_recent') || '[]'); } catch { return []; } };
  const pushRecent = (ch) => {
    try { localStorage.setItem('cs_recent', JSON.stringify([ch, ...getRecent().filter((c) => c !== ch)].slice(0, 36))); } catch { /* ignore */ }
  };
  const timeAgo = (ts) => {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 10) return 'Just now';
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const fmtBytes = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
  const toast = (msg) => {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 1700);
  };
  const navEls = () => [...content.querySelectorAll('.nav')];
  function setSel(i, scroll = true) {
    const els = navEls();
    if (!els.length) { sel = 0; return; }
    sel = Math.max(0, Math.min(els.length - 1, i));
    els.forEach((x, n) => x.classList.toggle('sel', n === sel));
    if (scroll) els[sel].scrollIntoView({ block: 'nearest' });
  }
  const cols = () => {
    const els = navEls();
    if (!els.length || !els[0].classList.contains('cell') && !els[0].classList.contains('kcell')) return 1;
    const top = els[0].offsetTop;
    return Math.max(1, els.filter((x) => x.offsetTop === top).length);
  };

  /* ------------------------------------------------------------- render */
  function render(keepScroll) {
    const prevScroll = content.scrollTop;
    const selId = keepScroll ? navEls()[sel]?.dataset.id : undefined;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    search.placeholder = PLACEHOLDER[tab];
    renderSubhead();
    renderContent();
    renderFooter();
    let idx = sel;
    if (selId) { const f = navEls().findIndex((x) => x.dataset.id === selId); if (f >= 0) idx = f; }
    setSel(idx, false);
    content.scrollTop = keepScroll ? prevScroll : 0;
    if (settingsOpen && !recording) renderSettings();
  }

  function renderSubhead() {
    subhead.replaceChildren();
    const title = el('span', 'title');
    const right = el('span');
    if (tab === 'clipboard') {
      title.textContent = 'Clipboard history';
      if (S.items.some((i) => !i.pinned) && S.settings.historyEnabled) {
        const b = el('button', 'link', 'Clear all');
        b.title = 'Clears everything except pinned items';
        b.onclick = () => { api.clear(false); toast('History cleared — pinned items kept'); };
        right.append(b);
      }
    } else if (tab === 'emoji') {
      title.textContent = query ? 'Results' : (emojiCat === 'recent' ? 'Recently used' : EMOJI_GROUPS.find((g) => g[0] === emojiCat)[2]);
    } else if (tab === 'kaomoji') {
      title.textContent = 'Kaomoji';
    } else {
      title.textContent = 'Symbols';
    }
    subhead.append(title, right);
  }

  function renderContent() {
    content.replaceChildren();
    if (tab === 'clipboard') renderClipboard();
    else if (tab === 'emoji') renderEmoji();
    else if (tab === 'kaomoji') renderKaomoji();
    else renderSymbols();
  }

  function emptyState(big, h, p, btn) {
    const d = el('div', 'empty');
    const b = el('div', 'big'); b.innerHTML = big;
    d.append(b, el('h3', '', h), el('div', '', p));
    if (btn) { const x = el('button', 'btn', btn[0]); x.onclick = btn[1]; d.append(x); }
    content.append(d);
  }

  function renderClipboard() {
    if (!S.settings.historyEnabled) {
      return emptyState(ICON.clip, 'Clipboard history is off',
        'Turn it on to save everything you copy so you can paste it again later.',
        ['Turn on', () => api.setSettings({ historyEnabled: true })]);
    }
    const q = query.trim().toLowerCase();
    const list = q ? S.items.filter((i) => i.kind === 'text' && i.text.toLowerCase().includes(q)) : S.items;
    if (!list.length) {
      return q
        ? emptyState('🔍', 'No matches', 'Nothing in your clipboard history matches that search.')
        : emptyState(ICON.clip, 'Nothing to see here!', "Once you've copied some text or images, you'll see a history of them here.");
    }
    const pinned = list.filter((i) => i.pinned);
    const recent = list.filter((i) => !i.pinned);
    if (pinned.length) { content.append(el('div', 'label', 'Pinned')); pinned.forEach((i) => content.append(card(i))); }
    if (recent.length) { if (pinned.length) content.append(el('div', 'label', 'Recent')); recent.forEach((i) => content.append(card(i))); }
  }

  function card(i) {
    const d = el('div', 'item nav');
    d.dataset.id = i.id;
    if (i.kind === 'text') {
      d.append(el('div', 'body', i.text.length > 600 ? i.text.slice(0, 600) : i.text));
    } else {
      const im = el('img'); im.src = i.src; im.alt = 'Copied image'; im.draggable = false;
      d.append(im);
    }
    const meta = el('div', 'meta');
    if (i.pinned) { const p = el('span', 'pinmark'); p.innerHTML = ICON.pin; meta.append(p); }
    meta.append(el('span', '', timeAgo(i.ts)));
    meta.append(el('span', '', '·'));
    meta.append(el('span', '', i.kind === 'text' ? `${i.length.toLocaleString()} characters${i.rich ? ' · rich text' : ''}` : `${i.width}×${i.height} · ${fmtBytes(i.bytes || 0)}`));
    d.append(meta);
    const a = el('div', 'actions');
    if (i.kind === 'text' && i.rich) { const b = el('button', 'plain', 'Aa'); b.dataset.act = 'plain'; b.title = 'Paste as plain text (⇧↵)'; a.append(b); }
    const pb = el('button', i.pinned ? 'on' : ''); pb.dataset.act = 'pin'; pb.title = i.pinned ? 'Unpin (⌘P)' : 'Pin (⌘P)'; pb.innerHTML = ICON.pin; a.append(pb);
    const db = el('button', 'del'); db.dataset.act = 'del'; db.title = 'Delete (⌦)'; db.innerHTML = ICON.trash; a.append(db);
    d.append(a);
    return d;
  }

  const allEmoji = () => [].concat(...Object.values(window.CS_EMOJI));
  const matches = (hay, q) => q.split(/\s+/).filter(Boolean).every((w) => hay.includes(w));

  function cellGrid(chars, cls) {
    const g = el('div', `grid ${cls || ''}`);
    chars.forEach((c) => { const b = el('button', 'cell nav', c); b.dataset.c = c; g.append(b); });
    return g;
  }

  function renderEmoji() {
    const q = query.trim().toLowerCase();
    if (q) {
      const res = allEmoji().filter(([, t]) => matches(t, q)).map(([c]) => c).slice(0, 300);
      return res.length ? content.append(cellGrid(res)) : emptyState('🔍', 'No emoji found', 'Try a different word, like “happy” or “heart”.');
    }
    if (emojiCat === 'recent') {
      const r = getRecent().filter((c) => allEmoji().some(([e]) => e === c));
      return r.length ? content.append(cellGrid(r)) : emptyState('🕘', 'No recent emoji', 'Emoji you use will show up here.');
    }
    content.append(cellGrid(window.CS_EMOJI[emojiCat].map(([c]) => c)));
  }

  function renderKaomoji() {
    const q = query.trim().toLowerCase();
    const cats = Object.keys(window.CS_KAOMOJI).filter((c) => (q ? c.toLowerCase().includes(q) : kaoCat === 'All' || c === kaoCat));
    if (!cats.length) return emptyState('🔍', 'No kaomoji found', 'Try “happy”, “love”, “sad” or “animals”.');
    cats.forEach((c) => {
      if (kaoCat === 'All' || q) content.append(el('div', 'label', c));
      const g = el('div', 'kgrid');
      window.CS_KAOMOJI[c].forEach((k) => { const b = el('button', 'kcell nav', k); b.dataset.c = k; g.append(b); });
      content.append(g);
    });
  }

  function renderSymbols() {
    const q = query.trim().toLowerCase();
    const all = window.CS_SYMBOLS;
    if (q) {
      const byName = Object.keys(all).filter((c) => c.toLowerCase().includes(q));
      const byChar = [...new Set([].concat(...Object.values(all)).filter((c) => c === query.trim()))];
      if (!byName.length && !byChar.length) return emptyState('🔍', 'No symbols found', 'Try “currency”, “arrows”, “math” or “greek”.');
      if (byChar.length) content.append(cellGrid(byChar, 'sym'));
      byName.forEach((c) => { content.append(el('div', 'label', c)); content.append(cellGrid(all[c], 'sym')); });
      return;
    }
    content.append(cellGrid(all[symCat], 'sym'));
  }

  function renderFooter() {
    footer.replaceChildren();
    const mk = (label, on, fn, title, cls) => {
      const b = el('button', `${cls || ''}${on ? ' on' : ''}`.trim()); if (label.startsWith('<')) b.innerHTML = label; else b.textContent = label;
      if (title) b.title = title; b.onclick = fn; footer.append(b);
    };
    if (tab === 'clipboard') {
      const h = el('div', 'hint', '↵ Paste   ⇧↵ Plain text   ⌘P Pin   ⌦ Delete');
      footer.append(h);
    } else if (tab === 'emoji') {
      mk(ICON.clock, emojiCat === 'recent' && !query, () => { emojiCat = 'recent'; clearQuery(); }, 'Recently used');
      EMOJI_GROUPS.forEach(([k, g, n]) => mk(g, emojiCat === k && !query, () => { emojiCat = k; clearQuery(); }, n));
    } else if (tab === 'kaomoji') {
      ['All', ...Object.keys(window.CS_KAOMOJI)].forEach((c) => mk(c, kaoCat === c && !query, () => { kaoCat = c; clearQuery(); }, c, 't'));
    } else {
      Object.keys(window.CS_SYMBOLS).forEach((c) => mk(c, symCat === c && !query, () => { symCat = c; clearQuery(); }, c, 't'));
    }
  }

  function clearQuery() { query = ''; search.value = ''; sel = 0; render(); search.focus(); }

  function cancelRecording() {
    if (!recording) return;
    recording = null;
    api.suspendHotkeys(false);
  }

  function setTab(t) {
    cancelRecording();
    tab = t; query = ''; search.value = ''; sel = 0; settingsOpen = false; settingsEl.hidden = true;
    if (t === 'emoji' && emojiCat === 'recent' && !getRecent().length) emojiCat = 'smileys';
    render(); search.focus();
  }

  /* ---------------------------------------------------------- actions */
  function doInsert(ch) {
    if (tab === 'emoji') pushRecent(ch);
    api.insertText(ch);
  }
  function activate(node, plain) {
    if (!node) return;
    if (node.classList.contains('item')) api.paste(node.dataset.id, !!plain);
    else if (node.dataset.c) doInsert(node.dataset.c);
  }

  content.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    const itemEl = e.target.closest('.item');
    if (act && itemEl) {
      e.stopPropagation();
      const id = itemEl.dataset.id;
      if (act.dataset.act === 'pin') api.pin(id);
      else if (act.dataset.act === 'del') api.remove(id);
      else if (act.dataset.act === 'plain') api.paste(id, true);
      return;
    }
    const n = e.target.closest('.nav');
    if (n) activate(n, e.shiftKey);
  });

  document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
  search.addEventListener('input', () => { query = search.value; sel = 0; render(); });
  $('#gear').onclick = () => toggleSettings();

  /* --------------------------------------------------------- settings */
  const MOD_ORDER = ['Control', 'Alt', 'Shift', 'Command'];
  const MOD_SYM = { Control: '⌃', Alt: '⌥', Shift: '⇧', Command: '⌘' };
  function pretty(accel) {
    if (!accel) return 'Not set';
    const parts = accel.split('+');
    const key = parts.pop();
    const mods = MOD_ORDER.filter((m) => parts.includes(m) || (m === 'Command' && parts.includes('Cmd')) || (m === 'Alt' && parts.includes('Option')));
    const kn = { Up: '↑', Down: '↓', Left: '←', Right: '→', Return: '↵', Space: 'Space', Tab: '⇥', Backspace: '⌫', Delete: '⌦', Escape: 'Esc' }[key] || key.toUpperCase();
    return mods.map((m) => MOD_SYM[m]).join('') + kn;
  }
  const CODE_MAP = {
    Space: 'Space', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']',
    Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left',
    ArrowRight: 'Right', Enter: 'Return', Tab: 'Tab', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  };
  function toAccel(e) {
    const mods = [];
    if (e.metaKey) mods.push('Command');
    if (e.ctrlKey) mods.push('Control');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    let k = e.code;
    if (/^Key[A-Z]$/.test(k)) k = k.slice(3);
    else if (/^Digit\d$/.test(k)) k = k.slice(5);
    else if (/^F\d{1,2}$/.test(k)) k = k;
    else if (CODE_MAP[k]) k = CODE_MAP[k];
    else return null;
    const isF = /^F\d/.test(k);
    if (!mods.length && !isF) return null;
    if (!mods.some((m) => m !== 'Shift') && !isF) return null;
    return [...mods, k].join('+');
  }

  document.addEventListener('keydown', (e) => {
    if (!recording) return;
    e.preventDefault(); e.stopPropagation();
    if (['Meta', 'Control', 'Alt', 'Shift'].includes(e.key)) return;
    const key = recording;
    if (e.key === 'Escape') { recording = null; api.suspendHotkeys(false); renderSettings(); return; }
    if ((e.key === 'Backspace' || e.key === 'Delete') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      recording = null; api.setSettings({ [key]: '' }); return;
    }
    const accel = toAccel(e);
    if (!accel) return;
    recording = null;
    api.setSettings({ [key]: accel });
  }, true);

  function toggleSettings() {
    cancelRecording();
    settingsOpen = !settingsOpen;
    settingsEl.hidden = !settingsOpen;
    if (settingsOpen) renderSettings(); else search.focus();
  }

  function row(title, sub, control) {
    const r = el('div', 'row');
    const l = el('div'); l.append(el('div', '', title));
    if (sub) l.append(el('div', 'sub', sub));
    r.append(l, control);
    return r;
  }
  const sw = (key) => {
    const s = el('div', `switch${S.settings[key] ? ' on' : ''}`);
    s.setAttribute('role', 'switch'); s.setAttribute('aria-checked', String(!!S.settings[key]));
    s.onclick = () => api.setSettings({ [key]: !S.settings[key] });
    return s;
  };
  function keyButton(key) {
    const b = el('button', `keybtn${recording === key ? ' rec' : ''}`, recording === key ? 'Press shortcut…' : pretty(S.settings[key]));
    b.title = 'Click, then press a new shortcut (Esc cancels, ⌫ clears)';
    b.onclick = () => { recording = key; api.suspendHotkeys(true); renderSettings(); };
    return b;
  }

  function renderSettings() {
    settingsEl.replaceChildren();
    const h = el('h2'); h.append(el('span', '', 'Settings'));
    const done = el('button', 'link', 'Done'); done.onclick = toggleSettings; h.append(done);
    settingsEl.append(h);

    const g1 = el('div', 'group');
    g1.append(row('Clipboard history', 'Save text and images you copy', sw('historyEnabled')));
    const sel = el('select');
    [10, 25, 50, 100, 200].forEach((n) => { const o = el('option', '', String(n)); o.value = n; if (Number(S.settings.maxItems) === n) o.selected = true; sel.append(o); });
    sel.onchange = () => api.setSettings({ maxItems: Number(sel.value) });
    g1.append(row('Items to keep', 'Pinned items don’t count', sel));
    g1.append(row('Clear on restart', 'Remove unpinned history when ClipStack by SAS starts', sw('clearOnRestart')));
    g1.append(row('Skip sensitive items', 'Ignore passwords copied from password managers', sw('ignoreSensitive')));
    settingsEl.append(g1);

    const g2 = el('div', 'group');
    g2.append(row('Clipboard history', 'Opens this panel (Windows: Win+V)', keyButton('hotkey')));
    g2.append(row('Emoji panel', 'Opens on the Emoji tab (Windows: Win+.)', keyButton('emojiHotkey')));
    if (S.hotkeyError) g2.append(el('div', 'err', S.hotkeyError));
    settingsEl.append(g2);

    const g3 = el('div', 'group');
    g3.append(row('Launch at login', null, sw('launchAtLogin')));
    const acc = el('div'); acc.style.cssText = 'display:flex;gap:8px;align-items:center';
    acc.append(el('span', S.accessibility ? 'ok' : 'warn', S.accessibility ? 'Allowed' : 'Needed'));
    if (!S.accessibility) { const b = el('button', 'link', 'Open'); b.onclick = () => api.openAccessibility(); acc.append(b); }
    g3.append(row('Accessibility access', 'Lets ClipStack by SAS paste straight into the app you’re using', acc));
    settingsEl.append(g3);

    const g4 = el('div', 'group');
    const c1 = el('button', 'btn sec', 'Clear all'); c1.style.margin = '0';
    c1.onclick = () => { api.clear(false); toast('History cleared — pinned items kept'); };
    g4.append(row('Clear clipboard data', 'Removes everything except pinned items', c1));
    const c2 = el('button', 'btn danger', 'Delete all'); c2.style.margin = '0';
    c2.onclick = () => { api.clear(true); toast('Everything deleted, including pinned items'); };
    g4.append(row('Delete everything', 'Also removes pinned items', c2));
    settingsEl.append(g4);

    const about = el('div', 'group');
    const ver = el('span', 'val', S.version ? `Version ${S.version}` : '');
    about.append(row('ClipStack by SAS', 'Clipboard history for Mac', ver));
    about.append(row('Author', null, el('span', 'val', 'Sazzad Ahmmed Saikat')));
    const site = el('button', 'link', 'sasverse.netlify.app');
    site.title = 'Open https://sasverse.netlify.app'; site.onclick = () => api.openWebsite();
    about.append(row('Web', null, site));
    const label = el('div', 'label', 'About'); label.style.paddingTop = '2px';
    settingsEl.append(label, about);

    const foot = el('div', 'row'); foot.style.cssText = 'padding:2px 2px 0;border:0;color:var(--fg2);font-size:11px';
    foot.append(el('span', '', '© Sazzad Ahmmed Saikat'));
    const q = el('button', 'link', 'Quit ClipStack by SAS'); q.onclick = () => api.quit();
    foot.append(q);
    settingsEl.append(foot);
  }

  /* --------------------------------------------------------- keyboard */
  document.addEventListener('keydown', (e) => {
    if (recording || e.isComposing) return; // don't steal Enter from input methods
    const meta = e.metaKey;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (settingsOpen) toggleSettings();
      else if (query) clearQuery();
      else api.hide();
      return;
    }
    if (meta && /^[1-4]$/.test(e.key)) { e.preventDefault(); setTab(TABS[Number(e.key) - 1]); return; }
    if (meta && e.key === ',') { e.preventDefault(); toggleSettings(); return; }
    if (settingsOpen) return;

    const els = navEls();
    const move = (d) => { e.preventDefault(); setSel(sel + d); };
    if (e.key === 'ArrowDown') return move(cols());
    if (e.key === 'ArrowUp') return move(-cols());
    if (cols() > 1 && !query) {
      if (e.key === 'ArrowRight') return move(1);
      if (e.key === 'ArrowLeft') return move(-1);
    }
    if (e.key === 'Enter') { e.preventDefault(); activate(els[sel], e.shiftKey); return; }
    if (tab === 'clipboard' && els[sel]) {
      const id = els[sel].dataset.id;
      if (e.key === 'Delete' || (e.key === 'Backspace' && meta)) { e.preventDefault(); api.remove(id); return; }
      if (meta && e.key.toLowerCase() === 'p') { e.preventDefault(); api.pin(id); return; }
    }
    if (!meta && !e.ctrlKey && !e.altKey && e.key.length === 1 && document.activeElement !== search) search.focus();
  });

  /* ------------------------------------------------------------- boot */
  api.onState((s) => { S = s; render(true); });
  api.onShown((p) => {
    recording = null;
    settingsOpen = false; settingsEl.hidden = true;
    setTab(TABS.includes(p && p.tab) ? p.tab : 'clipboard');
    content.scrollTop = 0;
  });
  api.getState().then((s) => { S = s; render(); search.focus(); });
  setInterval(() => { if (tab === 'clipboard' && !document.hidden && !settingsOpen) render(true); }, 30000);
})();
