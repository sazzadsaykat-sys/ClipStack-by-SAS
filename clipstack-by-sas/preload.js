'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipstack', {
  getState: () => ipcRenderer.invoke('state:get'),
  paste: (id, plain) => ipcRenderer.invoke('history:paste', id, !!plain),
  copy: (id) => ipcRenderer.invoke('history:copy', id),
  pin: (id) => ipcRenderer.invoke('history:pin', id),
  remove: (id) => ipcRenderer.invoke('history:delete', id),
  clear: (includePinned) => ipcRenderer.invoke('history:clear', !!includePinned),
  insertText: (text) => ipcRenderer.invoke('insert:text', text),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  suspendHotkeys: (on) => ipcRenderer.invoke('hotkeys:suspend', !!on),
  openAccessibility: () => ipcRenderer.invoke('app:openAccessibility'),
  openWebsite: () => ipcRenderer.invoke('app:openWebsite'),
  hide: () => ipcRenderer.invoke('panel:hide'),
  quit: () => ipcRenderer.invoke('app:quit'),
  onState: (cb) => ipcRenderer.on('state:update', (_e, s) => cb(s)),
  onShown: (cb) => ipcRenderer.on('panel:shown', (_e, p) => cb(p)),
});
