const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("codexUpdater", {
  getVersion: () => ipcRenderer.invoke("codex:get-version"),
  checkForUpdates: () => ipcRenderer.invoke("codex:check-updates"),
  installUpdate: () => ipcRenderer.invoke("codex:install-update"),
  onStatus: callback => {
    if (typeof callback !== "function") return;
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("codex:update-status", listener);
    return () => ipcRenderer.removeListener("codex:update-status", listener);
  }
});
