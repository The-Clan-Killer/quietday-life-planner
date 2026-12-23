import { app, BrowserWindow, dialog, shell } from 'electron';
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

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'QuietDay',
    icon: path.join(__dirname, '../dist/pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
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

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('update-available', (info) => {
    const skippedVersion = store.get(SKIPPED_VERSION_KEY);
    if (skippedVersion && skippedVersion === info.version) {
      return;
    }
    void autoUpdater.downloadUpdate().catch(() => {
      // Ignore background download errors so offline use stays undisturbed
    });
  });

  autoUpdater.on('update-downloaded', async (info) => {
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
    }
  });

  autoUpdater.on('error', () => {
    // Fail silently when offline or when GitHub Releases is unreachable
  });
}

app.whenReady().then(() => {
  createWindow();
  setupAutoUpdater();

  if (app.isPackaged) {
    void autoUpdater.checkForUpdates().catch(() => {
      // Ignore startup check failures when offline
    });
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
