// Gives the page the same small desktop API the Claude version uses
// (window.midasDesktop): read Midas.lua and our data files, list folders,
// run the drive search for Midas.lua,
// tray and notifications.
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs/promises'); const fss = require('fs'); const os = require('os'); const path = require('path'); const cp = require('child_process');
const P = p => (p.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p);
let trayReload = null; ipcRenderer.on('tray-reload', () => trayReload && trayReload());
const err = e => { throw new Error((e.code ? e.code + ': ' : '') + e.message); };
// The page only gets what it needs: read Midas.lua (any *.lua it is pointed
// at) and cultMidas's own data files, write only those data files, list
// folders, and run the one drive search for Midas.lua. Anything else is
// refused here, so a bug in the page can't reach the rest of the PC.
const DATA_FILES = new Set(['collections.json', 'views.json', 'tradeskills.json.gz', 'alerts.json']);
const base = p => path.basename(String(p)).toLowerCase();
const deny = (what, p) => Promise.reject(new Error('EPERM: cultMidas does not ' + what + ' ' + base(p)));
const canRead = p => /\.lua(\.bak)?$/i.test(base(p)) || DATA_FILES.has(base(p));
const canWrite = p => DATA_FILES.has(base(p));
const SEARCH = /^dir \/s \/b \/a-d "[A-Za-z]:\\Midas\.lua"$/;
contextBridge.exposeInMainWorld('midasDesktop', {
  fs: {
    readFile: (p, enc) => canRead(p) ? fs.readFile(P(p), enc || undefined).catch(err) : deny('read', p),
    writeFile: (p, d) => canWrite(p) ? fs.writeFile(P(p), d).catch(err) : deny('write', p),
    mkdir: (p, o) => fs.mkdir(P(p), o).then(() => {}).catch(err),
    exists: async p => fss.existsSync(P(p)),
    stat: p => fs.stat(P(p)).then(s => ({ size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() })).catch(err),
    readdir: p => fs.readdir(P(p), { withFileTypes: true }).then(l => l.map(d => ({ name: d.name, isFile: d.isFile(), isDirectory: d.isDirectory() }))).catch(err),
  },
  childProcess: {
    exec: (cmd, o = {}) => !SEARCH.test(String(cmd)) ? Promise.reject(new Error('EPERM: only the Midas.lua drive search may run')) : new Promise(res => cp.exec(cmd, { timeout: o.timeout || 120000, maxBuffer: 64 << 20, windowsHide: true }, (e, stdout, stderr) => res({ stdout: stdout || '', stderr: stderr || '', code: e ? e.code ?? 1 : 0 }))),
  },
  os: { platform: async () => process.platform },
  app: { dock: { setIcon: async () => ({ written: false }) } },
  window: { setOptions: async () => ({ applied: 'now' }), show: () => ipcRenderer.invoke('show') },
  permissions: { state: async () => 'granted', request: async () => ({ 'full-access': 'granted', 'menu-bar': 'granted', notifications: 'granted' }), manage: async () => {} },
  tray: {
    set: o => { const r = (o.menu || []).find(m => /Reload/.test(m.label)); trayReload = r && r.click; return ipcRenderer.invoke('tray', true, o.icon); },
    remove: () => ipcRenderer.invoke('tray', false),
  },
  // Only the two sites the app uses for icons and tooltips.
  net: {
    get: url => ipcRenderer.invoke('net-get', String(url)),
  },
  update: {
    info: () => ipcRenderer.invoke('upd-info'),
    check: () => ipcRenderer.invoke('upd-check'),
    download: (asset, onProgress) => { const h = (e, got, total) => onProgress && onProgress(got, total); ipcRenderer.on('upd-progress', h); return ipcRenderer.invoke('upd-download', asset).finally(() => ipcRenderer.removeListener('upd-progress', h)); },
    restart: p => ipcRenderer.invoke('upd-restart', p),
  },
  dialog: { pickFolder: start => ipcRenderer.invoke('pick-folder', start) },
  notification: { show: async o => { new Notification('cultMidas', { body: o.body }); } },
});
