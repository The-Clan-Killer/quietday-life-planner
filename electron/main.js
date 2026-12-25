import { app, BrowserWindow, dialog, ipcMain, Notification, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Store from 'electron-store';
import updater from 'electron-updater';

const { autoUpdater } = updater;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const store = new Store();
const SKIPPED_VERSION_KEY = 'skippedVersion';

let mainWindow = null;
let manualCheckInFlight = false;
let checkInFlight = false;

let updaterState = {
  currentVersion: app.getVersion(),
  status: app.isPackaged ? 'idle' : 'dev',
  progress: 0,
  availableVersion: null,
  skippedVersion: store.get(SKIPPED_VERSION_KEY) || null,
  message: app.isPackaged
    ? ''
    : 'Auto-updates are only active in packaged Windows builds.',
};

function publishUpdaterState(patch) {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
    skippedVersion: store.get(SKIPPED_VERSION_KEY) || null,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', updaterState);
  }
}

function setTaskbarProgress(fraction) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setProgressBar(fraction);
  }
}

function showDesktopNotice(title, body) {
  try {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  } catch {
    // Ignore notification restrictions on systems with notifications disabled
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: '#f5f6f4',
    title: 'QuietDay — Life Planner',
    icon: path.join(__dirname, '../dist/pwa-512x512.png'),
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#00000000',
      symbolColor: '#16181d',
      height: 60,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => {
    publishUpdaterState({
      status: 'checking',
      progress: 0,
      message: 'Checking GitHub Releases for updates…',
    });
  });

  autoUpdater.on('update-available', (info) => {
    const skippedVersion = store.get(SKIPPED_VERSION_KEY);
    const isManual = manualCheckInFlight;
    manualCheckInFlight = false;

    if (!isManual && skippedVersion && skippedVersion === info.version) {
      checkInFlight = false;
      publishUpdaterState({
        status: 'skipped',
        availableVersion: info.version,
        progress: 0,
        message: `Version ${info.version} was skipped.`,
      });
      return;
    }

    if (isManual && skippedVersion === info.version) {
      store.delete(SKIPPED_VERSION_KEY);
    }

    publishUpdaterState({
      status: 'downloading',
      availableVersion: info.version,
      progress: 0,
      message: `Downloading v${info.version} in the background…`,
    });
    setTaskbarProgress(0.02);
    showDesktopNotice(
      'QuietDay Update Available',
      `Version ${info.version} is downloading in the background.`
    );

    void autoUpdater.downloadUpdate().catch((err) => {
      checkInFlight = false;
      setTaskbarProgress(-1);
      publishUpdaterState({
        status: 'error',
        progress: 0,
        message: err instanceof Error ? err.message : 'Could not download update.',
      });
    });
  });

  autoUpdater.on('update-not-available', () => {
    manualCheckInFlight = false;
    checkInFlight = false;
    setTaskbarProgress(-1);
    publishUpdaterState({
      status: 'up-to-date',
      availableVersion: null,
      progress: 0,
      message: `You're on the latest version (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (progressObj) => {
    const pct = Math.max(0, Math.min(100, Math.round(progressObj?.percent || 0)));
    setTaskbarProgress(pct / 100);
    publishUpdaterState({
      status: 'downloading',
      progress: pct,
      message: `Downloading v${updaterState.availableVersion || ''}… ${pct}%`,
    });
  });

  autoUpdater.on('update-downloaded', async (info) => {
    manualCheckInFlight = false;
    checkInFlight = false;
    setTaskbarProgress(-1);
    publishUpdaterState({
      status: 'downloaded',
      availableVersion: info.version,
      progress: 100,
      message: `Version ${info.version} is ready to install.`,
    });

    const targetWindow = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
    const dialogOptions = {
      type: 'info',
      title: 'Update Available',
      message: `QuietDay ${info.version} is ready to install.`,
      detail:
        'A new version has been downloaded in the background. Would you like to restart and update now?',
      buttons: ['Restart & Update', 'Skip This Version', 'Later'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    };

    const { response } = targetWindow
      ? await dialog.showMessageBox(targetWindow, dialogOptions)
      : await dialog.showMessageBox(dialogOptions);

    if (response === 0) {
      autoUpdater.quitAndInstall();
    } else if (response === 1) {
      store.set(SKIPPED_VERSION_KEY, info.version);
      publishUpdaterState({
        status: 'skipped',
        availableVersion: info.version,
        message: `Skipped version ${info.version}.`,
      });
    }
  });

  autoUpdater.on('error', (err) => {
    const wasManual = manualCheckInFlight;
    manualCheckInFlight = false;
    checkInFlight = false;
    setTaskbarProgress(-1);
    publishUpdaterState({
      status: wasManual ? 'error' : 'idle',
      progress: 0,
      message: wasManual
        ? err instanceof Error
          ? err.message
          : 'Could not reach GitHub Releases.'
        : '',
    });
  });
}

function triggerUpdateCheck(manual = false) {
  if (!app.isPackaged) {
    publishUpdaterState({
      status: 'dev',
      message: 'Auto-updates only run in the packaged Windows .exe.',
    });
    return updaterState;
  }
  if (checkInFlight) {
    return updaterState;
  }
  manualCheckInFlight = manual;
  checkInFlight = true;
  void autoUpdater.checkForUpdates().catch(() => {
    checkInFlight = false;
    manualCheckInFlight = false;
  });
  return updaterState;
}

ipcMain.handle('window:set-titlebar-theme', (_event, opts) => {
  if (!mainWindow || mainWindow.isDestroyed() || typeof mainWindow.setTitleBarOverlay !== 'function') {
    return;
  }
  try {
    mainWindow.setTitleBarOverlay({
      color: typeof opts?.color === 'string' ? opts.color : '#00000000',
      symbolColor: typeof opts?.symbolColor === 'string' ? opts.symbolColor : '#16181d',
      height: 60,
    });
  } catch {
    // Ignore on platforms where titleBarOverlay isn't supported
  }
});

ipcMain.handle('updater:get-state', () => updaterState);
ipcMain.handle('updater:check', () => triggerUpdateCheck(true));
ipcMain.handle('updater:restart', () => {
  if (updaterState.status === 'downloaded') {
    autoUpdater.quitAndInstall();
  }
});
ipcMain.handle('updater:clear-skip', () => {
  store.delete(SKIPPED_VERSION_KEY);
  publishUpdaterState({
    status: 'idle',
    message: 'Skipped version cleared. Checking for updates…',
  });
  return triggerUpdateCheck(true);
});

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.theclankiller.quietdaylifeplanner');
  }
  createWindow();
  setupAutoUpdater();

  if (app.isPackaged) {
    triggerUpdateCheck(false);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
