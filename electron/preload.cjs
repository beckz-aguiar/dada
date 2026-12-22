const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dada', {
  load: () => ipcRenderer.invoke('dados:carregar'),
  save: (text) => ipcRenderer.invoke('dados:salvar', text),
  saveNow: (text) => ipcRenderer.sendSync('dados:salvar-agora', text),
  quarantine: () => ipcRenderer.invoke('dados:isolar'),
  exportFile: (text) => ipcRenderer.invoke('dados:exportar', text),
  importFile: () => ipcRenderer.invoke('dados:importar'),
  info: () => ipcRenderer.invoke('app:info'),
  openDataDir: () => ipcRenderer.invoke('app:abrir-pasta'),
});
