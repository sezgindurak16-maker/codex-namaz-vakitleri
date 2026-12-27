const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");

const APP_ID = "tr.codex.namazvakitleri";
let mainWindow = null;
let updateDownloaded = false;
let backupCompleted = false;

app.setAppUserModelId(APP_ID);

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("codex:update-status", payload);
  }
}

function backupUserDataBeforeUpdate() {
  const source = app.getPath("userData");
  const documents = app.getPath("documents");
  const backupRoot = path.join(documents, "CODEX Yedekleri");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destination = path.join(backupRoot, `Guncelleme-oncesi-${stamp}`);
  fs.mkdirSync(backupRoot, { recursive: true });
  fs.cpSync(source, destination, { recursive: true, errorOnExist: true });
  return destination;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 960, minWidth: 980, minHeight: 720,
    backgroundColor: "#07131d", autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.on("closed", () => { mainWindow = null; });
}

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowDowngrade = false;
autoUpdater.on("checking-for-update", () => sendUpdateStatus({ status: "checking-for-update" }));
autoUpdater.on("update-available", info => sendUpdateStatus({ status: "update-available", version: info.version }));
autoUpdater.on("update-not-available", info => sendUpdateStatus({ status: "update-not-available", version: info.version }));
autoUpdater.on("download-progress", progress => sendUpdateStatus({ status: "download-progress", percent: progress.percent }));
autoUpdater.on("update-downloaded", info => {
  updateDownloaded = true;
  try {
    const backupPath = backupUserDataBeforeUpdate();
    backupCompleted = true;
    sendUpdateStatus({ status: "update-downloaded", version: info.version, backupPath });
  } catch (error) {
    backupCompleted = false;
    sendUpdateStatus({ status: "backup-failed", message: error.message });
  }
});
autoUpdater.on("error", error => sendUpdateStatus({ status: "error", message: error.message }));
ipcMain.handle("codex:get-version", () => app.getVersion());
ipcMain.handle("codex:check-updates", async () => {
  if (!app.isPackaged) {
    sendUpdateStatus({ status: "not-packaged" });
    return { ok: false, reason: "not-packaged" };
  }
  try { await autoUpdater.checkForUpdates(); return { ok: true }; }
  catch (error) { sendUpdateStatus({ status: "error", message: error.message }); throw error; }
});
ipcMain.handle("codex:install-update", () => {
  if (!updateDownloaded || !backupCompleted) throw new Error("Güncelleme hazır değil veya güvenlik yedeği alınamadı.");
  autoUpdater.quitAndInstall(false, true);
  return { ok: true };
});
app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
