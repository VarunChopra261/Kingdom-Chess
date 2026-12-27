// The only things the game's page can ask of the desktop app: news about updates, and to install one.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  onUpdate(tell) { ipcRenderer.on('update', (_, s) => tell(s)); ipcRenderer.invoke('update:last').then(s => s && tell(s)); },
  install: file => ipcRenderer.invoke('update:install', file),
});
