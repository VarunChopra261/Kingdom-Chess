// Desktop app: shows the game from www/ in its own window.
const { app, BrowserWindow, protocol, net, shell, Menu, ipcMain } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

// Serve the game from app://game/ so its JavaScript modules and worker load as they do on the web.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const root = path.join(__dirname, '..', '..', 'www');

// How this copy updates (src/updates.js has the button). auto: Windows (NSIS) and Linux (AppImage, deb), with electron-updater.
// mac: mac-update.cjs, because electron-updater needs an app signed by Apple.
const updating = !app.isPackaged ? '' : process.platform === 'darwin' ? 'mac' : 'auto';

if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const file = path.join(root, decodeURIComponent(new URL(req.url).pathname));
    if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
    // Cross-origin isolation gives the page shared memory, which the Fairy-Stockfish engine needs.
    return net.fetch(pathToFileURL(file).toString()).then(r => new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || '', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' } }));
  });
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 560, backgroundColor: '#6b7fd6', title: 'Kingdom Chess', show: false,
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  // Links such as the update button open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  if (updating) updates();
  win.loadURL('app://game/index.html' + (updating ? '?shell=' + updating : ''));
});

function updates() {
  let last = null; // the page may load after the news arrives, so it asks for the last of it
  const tell = s => { last = s; if (win && !win.isDestroyed()) win.webContents.send('update', s); };
  ipcMain.handle('update:last', () => last);
  if (updating === 'mac') {
    ipcMain.handle('update:install', (_, file) => require('./mac-update.cjs')(file, percent => tell({ state: 'progress', percent })));
    return;
  }
  const { autoUpdater } = require('electron-updater');
  let version = null, ready = false;
  const page = 'https://github.com/VarunChopra261/Kingdom-Chess/releases/latest';
  // Installing a .deb asks for the computer's password, so do that only when the player presses the button, not on closing the game.
  try { if (fs.readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf8').trim() === 'deb') autoUpdater.autoInstallOnAppQuit = false; } catch { /* not a .deb */ }
  autoUpdater.on('update-available', i => { version = i.version; });
  autoUpdater.on('download-progress', p => tell({ state: 'progress', percent: p.percent, page }));
  autoUpdater.on('update-downloaded', i => { ready = true; tell({ state: 'ready', version: i.version, page }); });
  autoUpdater.on('error', e => { if (version) { ready = false; tell({ state: 'failed', version, page, error: String(e) }); } }); // with no version known yet, it is only offline
  const check = () => autoUpdater.checkForUpdates().catch(() => { /* the error event has it */ });
  ipcMain.handle('update:install', () => { if (ready) autoUpdater.quitAndInstall(true, true); else check(); });
  check(); setInterval(() => { if (!ready) check(); }, 6 * 3600e3);
}
app.on('window-all-closed', () => app.quit());
