const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('plorid', {
  search: (q, page) => ipcRenderer.invoke('search:query', { q, page }),
  addHistory: (entry) => ipcRenderer.invoke('history:add', entry),
  getHistory: () => ipcRenderer.invoke('history:get'),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
});
