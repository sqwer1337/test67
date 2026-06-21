const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Управление окном (используем invoke для асинхронных вызовов)
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  unmaximizeWindow: () => ipcRenderer.invoke('window:unmaximize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  
  // Навигация
  navigateBack: () => ipcRenderer.invoke('navigate:back'),
  navigateForward: () => ipcRenderer.invoke('navigate:forward'),
  navigateHome: () => ipcRenderer.invoke('navigate:home'),
  navigateTo: (path) => ipcRenderer.send('navigate-to', path),
  
  // События
  onWindowReady: (callback) => {
    ipcRenderer.on('window-ready', () => callback());
  },
  onNavigate: (callback) => {
    ipcRenderer.removeAllListeners('navigate-in-app');
    ipcRenderer.on('navigate-in-app', (event, path) => callback(path));
  }
});