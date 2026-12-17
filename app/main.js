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
// ----- updates: new releases come from the project's GitHub page -----
// The portable exe can't replace itself while it runs, so a new version is
// downloaded next to it, checked, started, and the old exe is removed by the
// new one once this one has quit.
const REPO = 'kimoiii/cultMidas';
const fsx = require('fs'), crypto = require('crypto');
const exeNow = () => process.env.PORTABLE_EXECUTABLE_FILE || null;
const isOurExe = p => /^cultMidas-[\d.]+-portable\.exe$/i.test(path.basename(p || ''));
ipcMain.handle('upd-info', () => ({ version: app.getVersion(), portable: !!exeNow(), repo: REPO }));
ipcMain.handle('upd-check', async () => {
  const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'cultMidas' }, signal: ac.signal });
    if (r.status === 404) return { error: 'No published release found yet.' };
    if (r.status !== 200) return { error: 'GitHub answered ' + r.status };
    const j = await r.json(); const a = (j.assets || []).find(x => /-portable\.exe$/i.test(x.name));
    return { tag: j.tag_name, version: String(j.tag_name || '').replace(/^v/i, ''), name: j.name, notes: String(j.body || '').slice(0, 4000), page: j.html_url, published: j.published_at,
      asset: a ? { name: a.name, size: a.size, url: a.browser_download_url, sha256: /^sha256:([0-9a-f]{64})$/i.exec(a.digest || '')?.[1] || null } : null };
  } catch (e) { return { error: e.name === 'AbortError' ? 'GitHub took too long to answer.' : String(e.message || e) }; }
  finally { clearTimeout(to); }
});
ipcMain.handle('upd-download', async (e, asset) => {
  const cur = exeNow(); if (!cur) throw new Error('Updating only works in the portable exe.');
  const u = new URL(asset.url);
  if (u.protocol !== 'https:' || u.hostname !== 'github.com' || !u.pathname.startsWith(`/${REPO}/releases/download/`) || !isOurExe(asset.name)) throw new Error('That download is not a cultMidas release.');
  const dest = path.join(path.dirname(cur), path.basename(asset.name)), part = dest + '.part';
  const r = await net.fetch(asset.url, { headers: { 'User-Agent': 'cultMidas' } });
  if (r.status !== 200) throw new Error('GitHub answered ' + r.status);
  const total = +r.headers.get('content-length') || asset.size || 0, hash = crypto.createHash('sha256'), out = fsx.createWriteStream(part);
  let got = 0, last = 0; const rd = r.body.getReader();
  try {
    for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; hash.update(value); if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res)); if (Date.now() - last > 150) { last = Date.now(); e.sender.send('upd-progress', got, total); } }
    await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
  } catch (err) { out.destroy(); try { fsx.unlinkSync(part); } catch {} throw err; }
  const sum = hash.digest('hex');
  if ((asset.size && got !== asset.size) || (asset.sha256 && sum !== asset.sha256.toLowerCase())) { try { fsx.unlinkSync(part); } catch {} throw new Error("The download didn't match GitHub's copy, so it was thrown away."); }
  fsx.renameSync(part, dest); e.sender.send('upd-progress', got, got);
  return { path: dest, checked: asset.sha256 ? 'sha256' : 'size' };
});
ipcMain.handle('upd-restart', (e, p) => {
  const cur = exeNow(); if (!cur || !isOurExe(p) || path.dirname(p) !== path.dirname(cur) || !fsx.existsSync(p)) throw new Error('Nothing to restart into.');
  require('child_process').spawn(p, ['--replaced=' + cur], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 300); return true;
});
// started by the old version: remove its exe once it has quit (same folder, our own file name only)
{
  const arg = process.argv.find(a => a.startsWith('--replaced=')); const old = arg && arg.slice(11);
  if (old && isOurExe(old) && exeNow() && path.dirname(old) === path.dirname(exeNow()) && path.resolve(old) !== path.resolve(exeNow())) {
    let n = 0; const t = setInterval(() => { try { fsx.unlinkSync(old); clearInterval(t); } catch (err) { if (err.code === 'ENOENT' || ++n > 20) clearInterval(t); } }, 1500);
  }
}
