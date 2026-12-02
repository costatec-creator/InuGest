const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('inugestDesktop', {
  platform: process.platform,
  isDesktop: true,
});
