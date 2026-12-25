const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('quietdayDesktop', {
  isDesktop: true,
  setTitleBarTheme: (opts) => ipcRenderer.invoke('window:set-titlebar-theme', opts),
});

contextBridge.exposeInMainWorld('quietdayUpdater', {
  getState: () => ipcRenderer.invoke('updater:get-state'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  restartAndUpdate: () => ipcRenderer.invoke('updater:restart'),
  clearSkippedVersion: () => ipcRenderer.invoke('updater:clear-skip'),
  onStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },
});
