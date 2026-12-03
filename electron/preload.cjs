const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('inugestDesktop', {
  platform: process.platform,
  isDesktop: true,
  startBrowserAuth: () => ipcRenderer.invoke('inugest:start-browser-auth'),
  onDesktopAuthCredential: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('inugest:desktop-auth-credential', listener);
    return () =>
      ipcRenderer.removeListener('inugest:desktop-auth-credential', listener);
  },
});
