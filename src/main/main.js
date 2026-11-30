import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MockBackend } from './mock-backend.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// Set SLACK_MOCK_AUTOREPLY=0 or SLACK_MOCK_AMBIENT=0 to turn off simulated activity, e.g. in tests.
const backend = new MockBackend({
  autoReply: process.env.SLACK_MOCK_AUTOREPLY !== '0',
  ambient: process.env.SLACK_MOCK_AMBIENT !== '0',
  latency: Number(process.env.SLACK_MOCK_LATENCY ?? 120),
});

ipcMain.handle('api', async (_event, method, args) => {
  try {
    return { ok: true, data: await backend.handle(method, args ?? []) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
});

backend.on('event', (event) => {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('backend-event', event);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 560,
    title: 'Slack Clone',
    backgroundColor: '#000000',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 16 },
    show: false,
    webPreferences: {
      preload: path.join(dirname, '..', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => win.show());

  // Links in messages open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile(path.join(dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  backend.start();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  backend.stop();
  if (process.platform !== 'darwin') app.quit();
});
