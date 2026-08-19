/**
 * DSH Desktop - Preload Script
 *
 * Exposes safe IPC APIs to the renderer process.
 */

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dshDesktop', {
  // DSH status
  getStatus: () => ipcRenderer.invoke('dsh:status'),

  // Restart DSH
  restart: () => ipcRenderer.invoke('dsh:restart'),

  // Settings
  getSetting: (key) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),

  // Open external URL
  openExternal: (url) => ipcRenderer.invoke('open:external', url),

  // Event listeners
  onLog: (callback) => ipcRenderer.on('dsh:log', (event, msg) => callback(msg)),
  onError: (callback) => ipcRenderer.on('dsh:error', (event, msg) => callback(msg)),
  onExit: (callback) => ipcRenderer.on('dsh:exit', (event, code) => callback(code)),
})
