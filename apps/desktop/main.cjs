// Desktop app: shows the game from www/ in its own window.
const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('node:path'), { pathToFileURL } = require('node:url');

// Serve the game from app://game/ so its JavaScript modules and worker load as they do on the web.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const root = path.join(__dirname, '..', '..', 'www');

// Windows (NSIS) and Linux (AppImage, deb) update themselves. An unsigned Mac app can't, so the game shows a link instead.
const selfUpdates = app.isPackaged && process.platform !== 'darwin';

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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  // Links such as the update button open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.loadURL('app://game/index.html' + (selfUpdates ? '?shell=auto' : ''));

  if (selfUpdates) {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.checkForUpdatesAndNotify().catch(() => { /* offline, or the repo is private */ });
  }
});
app.on('window-all-closed', () => app.quit());
