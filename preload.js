const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('benevol', {
  scan: () => ipcRenderer.invoke('library:scan'),
  // Libera o cache de imagens/scripts decodificados da página (chamado quando a janela perde o foco).
  trim: () => webFrame.clearCache(),
  autoArt: (opts) => ipcRenderer.invoke('art:auto', opts),
  clearArt: (id) => ipcRenderer.invoke('art:clear', id),
  autoMusic: (opts) => ipcRenderer.invoke('music:auto', opts),
  pickMusic: (id) => ipcRenderer.invoke('music:pick', id),
  clearMusic: (id) => ipcRenderer.invoke('music:clear', id),
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.invoke('config:set', patch),
  launch: (game) => ipcRenderer.invoke('game:launch', game),
  pickExe: () => ipcRenderer.invoke('dialog:pick-exe'),
  pickFolder: () => ipcRenderer.invoke('dialog:pick-folder'),
  pickImage: () => ipcRenderer.invoke('dialog:pick-image'),
  openFolder: (p) => ipcRenderer.invoke('shell:open-folder', p),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  quit: () => ipcRenderer.invoke('app:quit'),
  onConfig: (fn) => ipcRenderer.on('config-changed', (_e, c) => fn(c)),
  onFocus: (fn) => ipcRenderer.on('window-focus', (_e, f) => fn(f)),
});
