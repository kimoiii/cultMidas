// cultMidas: a window that shows the page in web/ and gives it read access
// to the person's files through preload.js. Nothing is sent anywhere.
const { app, BrowserWindow, protocol, net, ipcMain, Tray, Menu, nativeImage, shell, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
protocol.registerSchemesAsPrivileged([{ scheme: 'midas', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
let win, tray;
// The app used to be called Midas Desktop: carry its settings (window storage)
// and its Documents folder (collections, saved views, recipes) over once.
function migrate() {
  const fs = require('fs');
  const pairs = [[path.join(app.getPath('appData'), 'Midas Desktop'), app.getPath('userData')], [path.join(require('os').homedir(), 'Documents', 'Midas Desktop'), path.join(require('os').homedir(), 'Documents', 'cultMidas')]];
  for (const [from, to] of pairs) {
    try {
      if (!fs.existsSync(from) || fs.existsSync(path.join(to, '.migrated'))) continue;
      fs.mkdirSync(to, { recursive: true });
      for (const n of fs.readdirSync(from)) { if (/Singleton|lockfile|\.lock$/i.test(n) || fs.existsSync(path.join(to, n))) continue; fs.cpSync(path.join(from, n), path.join(to, n), { recursive: true }); }
      fs.writeFileSync(path.join(to, '.migrated'), 'copied from ' + from);
    } catch (e) { console.warn('migrate', from, e.message); }
  }
}
migrate();
app.whenReady().then(() => {
  const root = path.join(__dirname, 'web');
  protocol.handle('midas', req => {
    const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname)));
    if (!p.startsWith(root)) return new Response('no', { status: 403 });
    return net.fetch(pathToFileURL(p).toString());
  });
  win = new BrowserWindow({ width: 1180, height: 760, minWidth: 900, minHeight: 560, backgroundColor: '#12100b', title: 'cultMidas', icon: path.join(__dirname, 'web', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false } });
  win.loadURL('midas://app/index.html');
  // links open in the browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('midas://')) { e.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
});
app.on('window-all-closed', () => app.quit());
ipcMain.handle('tray', (e, on, icon) => {
  if (!on) { tray && tray.destroy(); tray = null; return true; }
  if (!tray) tray = new Tray(nativeImage.createFromDataURL(icon));
  tray.setToolTip('cultMidas');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Reload data now', click: () => win.webContents.send('tray-reload') }, { label: 'Show window', click: () => { win.show(); win.focus(); } }, { type: 'separator' }, { label: 'Quit', click: () => app.quit() }]));
  tray.on('click', () => { win.show(); win.focus(); });
  return true;
});
// Icons and tooltips: only these two hosts, fetched from here so the page
// needs no cross-site access.
ipcMain.handle('net-get', async (e, url) => {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !(['outof.games', 'nether.wowhead.com'].includes(u.hostname) || (u.hostname === 'www.wowhead.com' && u.pathname.startsWith('/forever/')) || (u.hostname === 'wowforevertalents.com' && u.pathname.startsWith('/professions/')))) throw new Error('EPERM: host not allowed');
  const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 25000);
  try { const r = await net.fetch(url, { headers: { Accept: 'text/html,application/json' }, signal: ac.signal }); return { status: r.status, text: await r.text() }; }
  catch (err) { return { status: 0, text: String(err && err.message || err) }; }
  finally { clearTimeout(to); }
});
ipcMain.handle('pick-folder', async (e, start) => {
  const home = require('os').homedir(); const def = String(start || '').replace(/^~(?=[\\/])/, home);
  const r = await dialog.showOpenDialog(win, { title: 'Choose where cultMidas saves its files', defaultPath: def || home, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});
ipcMain.handle('show', () => { win.show(); win.focus(); });
