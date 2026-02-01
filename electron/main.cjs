const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

let backendProcess;
let backendRestartDelayMs = 1000;
let isQuitting = false;

const checkBackendHealth = () =>
  new Promise((resolve) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 4000,
        path: "/api/health",
        method: "GET",
        timeout: 800,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
    req.end();
  });

const startBackend = async () => {
  if (process.env.BACKEND_AUTOSTART === "false") return;
  if (backendProcess || isQuitting) return;

  const alreadyRunning = await checkBackendHealth();
  if (alreadyRunning) return;

  const dataDir = path.join(app.getPath("userData"), "backend");
  const backendEntry = path.join(__dirname, "..", "server", "index.js");

  backendProcess = spawn(process.execPath, [backendEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      KEEP_ALIVE: process.env.KEEP_ALIVE ?? "1",
      DATA_DIR: dataDir,
    },
    stdio: "ignore",
    windowsHide: true,
  });

  backendProcess.on("exit", () => {
    backendProcess = undefined;
    if (isQuitting) return;
    setTimeout(startBackend, backendRestartDelayMs).unref();
    backendRestartDelayMs = Math.min(backendRestartDelayMs * 2, 10000);
  });
};

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#0b1220",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.removeMenu();

  const devUrl = process.env.VITE_DEV_SERVER_URL || process.env.ELECTRON_START_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    const indexPath = path.join(__dirname, "..", "dist", "index.html");
    win.loadFile(indexPath);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
};

app.whenReady().then(async () => {
  await startBackend();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  isQuitting = true;
  if (backendProcess) {
    backendProcess.kill();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
