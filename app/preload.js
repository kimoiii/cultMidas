// Gives the page the same small desktop API the Claude version uses
// (window.midasDesktop): read files, list folders, run the drive search,
// tray and notifications.
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs/promises'); const fss = require('fs'); const os = require('os'); const path = require('path'); const cp = require('child_process');
const P = p => (p.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p);
let trayReload = null; ipcRenderer.on('tray-reload', () => trayReload && trayReload());
const err = e => { throw new Error((e.code ? e.code + ': ' : '') + e.message); };
contextBridge.exposeInMainWorld('midasDesktop', {
  fs: {
    readFile: (p, enc) => fs.readFile(P(p), enc || undefined).catch(err),
    writeFile: (p, d) => fs.writeFile(P(p), d).catch(err),
    mkdir: (p, o) => fs.mkdir(P(p), o).then(() => {}).catch(err),
    exists: async p => fss.existsSync(P(p)),
    stat: p => fs.stat(P(p)).then(s => ({ size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() })).catch(err),
    readdir: p => fs.readdir(P(p), { withFileTypes: true }).then(l => l.map(d => ({ name: d.name, isFile: d.isFile(), isDirectory: d.isDirectory() }))).catch(err),
  },
  childProcess: {
    exec: (cmd, o = {}) => new Promise(res => cp.exec(cmd, { timeout: o.timeout || 120000, maxBuffer: 64 << 20, windowsHide: true }, (e, stdout, stderr) => res({ stdout: stdout || '', stderr: stderr || '', code: e ? e.code ?? 1 : 0 }))),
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
