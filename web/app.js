{
// ===== Basics ===============================================================
const GLOBAL_IDS = new Set(['#tip', '#nav', '#ink', '#realm', '#last', '#hint', '#fst', '#reload', '#split', '#tog', '#vsave', '#vlist', '#vmenu', '#bell', '#amenu']);
let ROOT = document;
const $ = s => ROOT === document || GLOBAL_IDS.has(s) ? document.querySelector(s) : ROOT.querySelector(s === '#main' ? '.pmain' : s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAY0 = new Date(2020, 0, 1);
const dayDate = d => new Date(2020, 0, 1 + d, 12);
const dayMs = d => dayDate(d).getTime();
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fdate = t => { const d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate(); };
const ftime = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const fdt = t => fdate(t) + '  ' + ftime(t);
const store = { get(k, d) { try { const v = localStorage.getItem('midas.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('midas.' + k, JSON.stringify(v)); } catch {} } };
// Midas M.MoneyPlain: "12g 05s" / "5s 24c" / "85c"
function money(c) {
  if (c == null || !isFinite(c)) return '–';
  const neg = c < 0; c = Math.round(Math.abs(c));
  const g = Math.floor(c / 10000), s = Math.floor(c % 10000 / 100), cc = c % 100;
  const t = g > 0 ? g.toLocaleString('en-US') + 'g ' + String(s).padStart(2, '0') + 's' : s > 0 ? s + 's ' + String(cc).padStart(2, '0') + 'c' : cc + 'c';
  return (neg ? '-' : '') + t;
}
// short signed amount: +2.3g / -97g / +19s
function short(c, sign = true) {
  if (c == null || !isFinite(c)) return '–';
  const a = Math.abs(c), sg = sign ? (c < 0 ? '-' : '+') : (c < 0 ? '-' : '');
  if (a >= 100000) return sg + Math.round(a / 10000).toLocaleString('en-US') + 'g';
  if (a >= 10000) return sg + (a / 10000).toFixed(1).replace(/\.0$/, '') + 'g';
  if (a >= 100) return sg + Math.round(a / 100) + 's';
  return sg + Math.round(a) + 'c';
}
const pct = (v, d = 0) => v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + (v * 100).toFixed(d) + '%';
const cls = v => v > 0 ? 'g' : v < 0 ? 'r' : 's';
const qcol = q => !q || q === '#ffffff' ? 'var(--tx)' : q;
const qname = (n, q, id) => `<span data-tt="${esc(id ?? '')}">${icon(id)}<span class="q" style="color:${esc(qcol(q))}">${esc(n)}</span></span>`;
const PICK = 0.15;
// theme colours, read live from the CSS variables
const C = new Proxy({}, { get: (_, k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim() });
const THEMES = [['midas', 'Midas gold', 'The in-game look'], ['alliance', 'Alliance', 'Navy and gold'], ['horde', 'Horde', 'Crimson and iron'], ['frost', 'Frostfire', 'Ice blue'], ['fel', 'Fel', 'Fel green'], ['arcane', 'Arcane', 'Violet'], ['obsidian', 'Obsidian', 'Pure black and gold'], ['onyx', 'Onyx', 'Black and silver'], ['void', 'Void', 'Black and violet'], ['emerald', 'Emerald Dream', 'Deep green and gold'], ['sunwell', 'Sunwell', 'Warm amber'], ['parchment', 'Parchment', 'Light, for daytime']];
function applyTheme(t) { document.documentElement.dataset.mtheme = t; store.set('theme', t); }
applyTheme(store.get('theme', 'midas'));
function signal(it) {
  if (!it.listed) return ['NOT LISTED', 'mu'];
  if (it.delta == null) return ['–', 'mu'];
  if (it.delta <= -PICK) return ['BUY', 'g'];
  if (it.delta >= PICK) return ['SELL', 'r'];
  return ['NEUTRAL', 's'];
}
const CLASS_ORDER = ['Money', 'Crafting', 'Consumables', 'Gear', 'Recipes', 'Auctions', 'Other'];
const CLASS_COL = { Money: '#e8b34a', Crafting: '#33e0bd', Consumables: '#5cd178', Gear: '#70a3eb', Recipes: '#f285cc', Auctions: '#9e8cfa', Other: '#857a63' };
const LINE_COLS = ['#fccc61', '#70a3eb', '#5cd178', '#f06459', '#9e8cfa', '#33e0bd', '#f285cc', '#ff8000', '#c2b89e', '#1eff00', '#00ccff', '#e6cc80'];

// ===== Worker ===============================================================
const W = new Worker(URL.createObjectURL(new Blob([document.getElementById('wsrc').textContent], { type: 'text/javascript' })));
let rq = 0; const pend = new Map();
W.onmessage = e => { const p = pend.get(e.data.id); if (!p) return; pend.delete(e.data.id); e.data.err ? p.rej(new Error(e.data.err)) : p.res(e.data.ok); };
const ask = (t, o = {}) => new Promise((res, rej) => { const id = ++rq; pend.set(id, { res, rej }); W.postMessage({ t, id, ...o }); });
let ITEMS = null;
const itemsReady = fetch('items.json').then(r => r.ok ? r.json() : null).then(j => (ITEMS = j)).catch(() => null);

// ===== State ================================================================
const S = {
  tab: location.hash.slice(1) || store.get('tab', 'start'), info: null, rk: store.get('realm', null), R: null, byKey: new Map(),
  item: store.get('item', null), tf: store.get('tf', '1W'), nwtf: store.get('nwtf', '1W'), trtf: store.get('trtf', '28D'), lgtf: store.get('lgtf', '1W'),
  fair: store.get('fair', true), myTrades: store.get('myTrades', true), ma: store.get('ma', false),
  wlMode: 'watch', wlQ: '', wlSort: store.get('wlSort', ['delta', 1]), wlLimit: 300, trView: 'hist', trQ: '', trSort: ['ts', -1],
  chQ: '', chView: 'chart', chMode: store.get('chMode', 'item'), recent: store.get('recent', []), file: null, loadedAt: 0, mtime: 0, error: null, busy: false,
  tsSkill: store.get('tsSkill', null), tsView: 'craft', tsBasis: store.get('tsBasis', 'cur'), tsQ: '', tsWho: store.get('tsWho', ''), colls: store.get('colls', [{ name: 'My collection', keys: [] }]), coll: 0, collMode: 'index', collTf: '1M', collQ: '', analysis: null, collData: null,
};
// ===== Split view: up to 4 tabs at once ====================================
// Each pane keeps its own copy of the view state below. The pane being drawn
// or clicked has its copy loaded into S, so every view works unchanged.
const PK = ['tab', 'item', 'tf', 'nwtf', 'trtf', 'lgtf', 'wlMode', 'wlQ', 'wlSort', 'wlLimit', 'trView', 'trQ', 'trSort', 'chQ', 'chView', 'chMode', 'coll', 'collMode', 'collTf', 'collQ', 'analysis', 'collData', 'itemAna', 'tsSkill', 'tsView', 'tsBasis', 'tsQ'];
const KEEP = ['tsSkill', 'tsView', 'tsBasis', 'tab', 'item', 'tf', 'nwtf', 'trtf', 'lgtf', 'wlMode', 'wlSort', 'trView', 'chView', 'chMode', 'coll', 'collMode', 'collTf'];
S.split = store.get('split', false); S.focus = 0; S.panes = store.get('panes', null); let cur = 0;
const SPLIT = () => S.split && !!S.R;
const paneEl = k => document.querySelector(`.pane[data-pane="${k}"]`);
const paneOf = el => { const p = el && el.closest && el.closest('.pane'); return p ? +p.dataset.pane : null; };
function snap() { const o = {}; for (const k of PK) o[k] = S[k]; return o; }
function usePane(k) {
  if (!SPLIT()) { ROOT = document; return; }
  if (k == null) k = S.focus;
  if (k !== cur) { S.panes[cur] = snap(); Object.assign(S, S.panes[k]); cur = k; }
  ROOT = paneEl(k) || document;
}
function savePanes() { if (!S.panes) return; if (S.split) S.panes[cur] = snap(); store.set('panes', S.panes.map(o => Object.fromEntries(KEEP.map(k => [k, o[k]])))); }
function defaultPanes() {
  const base = snap(), it = S.recent.find(k => k !== S.item) || null;
  return [base, { ...base, tab: 'charts', chMode: 'item', item: it || S.item, chQ: '', collData: null, analysis: null }, { ...base, tab: 'watchlist', wlQ: '' }, { ...base, tab: 'trades', trQ: '' }];
}
function fillPanes(list) { return list.map(o => { const b = snap(); for (const k of PK) if (o[k] !== undefined) b[k] = o[k]; b.wlQ = b.trQ = b.chQ = b.collQ = ''; b.wlLimit = 300; b.collData = b.analysis = null; return b; }); }
if (S.panes && S.panes.length === 4) { S.panes = fillPanes(S.panes); if (S.split) Object.assign(S, S.panes[0]); } else S.panes = null;
function toggleSplit() {
  if (S.split) { usePane(S.focus); S.split = false; ROOT = document; savePanes(); store.set('tab', S.tab); history.replaceState(null, '', '#' + S.tab); }
  else { S.panes = S.panes ? S.panes.map((o, k) => k === 0 ? snap() : o) : defaultPanes(); S.split = true; cur = 0; S.focus = 0; }
  store.set('split', S.split); savePanes(); S._enter = true; renderAll();
}
// ----- saved grid views: every pane's tab, item, chart range and mode -----
S.views = store.get('views', []); S.view = null; // S.view: name of the view last loaded or saved
// ----- where cultMidas keeps its files (collections, saved views, recipes) -----
const DATA_DEF = '~/Documents/cultMidas', DATA_FILES = ['collections.json', 'views.json', 'tradeskills.json.gz', 'alerts.json'];
const DIR = () => store.get('datadir', null) || DATA_DEF;
const dpath = n => DIR().replace(/[\\/]+$/, '') + '/' + n;
async function dataWrite(n, body) { try { await D.fs.writeFile(dpath(n), body); } catch { await D.fs.mkdir(DIR(), { recursive: true }); await D.fs.writeFile(dpath(n), body); } }
const dataRead = (n, enc) => D.fs.readFile(dpath(n), enc);
const showDir = d => d === DATA_DEF ? 'Documents\\cultMidas' : d;
const sameBytes = (a, b) => { a = new Uint8Array(a); b = new Uint8Array(b); if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
// copy every data file to `to`, read each copy back to check it, and only then switch
async function moveData(to, mode) {
  const from = DIR(); to = to.trim().replace(/[\\/]+$/, '');
  if (!to) throw new Error('Pick a folder first.');
  if (to.toLowerCase() === from.toLowerCase().replace(/[\\/]+$/, '')) throw new Error('That is already the save folder.');
  await D.fs.mkdir(to, { recursive: true });
  const have = []; for (const n of DATA_FILES) if (await D.fs.exists(to + '/' + n)) have.push(n);
  if (have.length && !mode) return { conflict: have };
  let copied = 0;
  if (mode !== 'use') for (const n of DATA_FILES) {
    let buf; try { buf = await D.fs.readFile(from.replace(/[\\/]+$/, '') + '/' + n); } catch { continue; }
    await D.fs.writeFile(to + '/' + n, buf);
    const back = await D.fs.readFile(to + '/' + n);
    if (!sameBytes(buf, back)) throw new Error(`The copy of ${n} didn't match, so nothing was changed.`);
    copied++;
  }
  store.set('datadir', to === DATA_DEF ? null : to);
  if (mode === 'use') { await loadColls(); await loadViews(); await loadAlerts(); TSD.clear(); await tsBoot(); }
  else { saveColls(); saveViews(); saveAlerts(); }
  return { copied, from };
}

function saveViews() {
  store.set('views', S.views);
  if (hasFs()) { const body = JSON.stringify(S.views, null, 1); dataWrite('views.json', body).catch(() => {}); }
}
async function loadViews() { if (!hasFs()) return; try { const v = JSON.parse(await dataRead('views.json', 'utf8')); if (Array.isArray(v)) { S.views = v; store.set('views', v); } } catch {} }
function gridNow() { if (SPLIT()) savePanes(); return { panes: S.panes.map(o => Object.fromEntries(KEEP.map(k => [k, o[k]]))), focus: S.focus }; }
const TABN = id => (TABS.find(t => t[0] === id) || [, id])[1];
function viewSummary(v) { return v.panes.map(o => o.tab === 'charts' ? (o.chMode === 'coll' ? (S.colls[o.coll]?.name || 'Collection') : (S.byKey?.get(o.item)?.n || 'Chart')) : o.tab === 'crafting' && o.tsSkill ? (SKILL.get(o.tsSkill)?.n || 'Tradeskills') : TABN(o.tab)).join(' · '); }
function loadView(i) {
  const v = S.views[i]; if (!v || !S.R) return;
  S.panes = fillPanes(v.panes); S.split = true; cur = 0; S.focus = Math.min(3, v.focus || 0);
  Object.assign(S, S.panes[cur]); S.view = v.name; store.set('split', true); savePanes(); closeVMenu(); S._enter = true;
  const m = document.getElementById('main'); m.classList.remove('split'); renderAll();
}
function closeVMenu() { const m = document.getElementById('vmenu'); if (m) m.remove(); document.querySelectorAll('#vsave,#vlist').forEach(b => b.classList.remove('open')); }
function openVMenu(kind) {
  const was = document.getElementById('vmenu')?.dataset.kind; closeVMenu(); if (was === kind) return;
  const btn = document.getElementById(kind === 'save' ? 'vsave' : 'vlist'); btn.classList.add('open');
  const m = document.createElement('div'); m.id = 'vmenu'; m.className = 'vmenu'; m.dataset.kind = kind; document.body.appendChild(m);
  const r = btn.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px';
  m.addEventListener('click', e => e.stopPropagation()); m.addEventListener('mousedown', e => e.stopPropagation());
  if (kind === 'save') drawSave(m); else drawList(m);
}
function drawSave(m) {
  const g = gridNow(), cur0 = S.views.findIndex(v => v.name === S.view);
  let n = 1; while (S.views.some(v => v.name === 'View ' + n)) n++;
  m.innerHTML = `<div class="vt">Save this grid</div><div class="vs">${esc(viewSummary(g))}</div><div class="row2"><input class="in" id="vname" maxlength="40" placeholder="Name" value="View ${n}"><button class="btn" id="vok">Save</button></div>${cur0 >= 0 ? `<button class="lnk" id="vupd">Update “${esc(S.view)}” instead</button>` : ''}<div class="vh" id="vmsg"></div>`;
  const inp = m.querySelector('#vname'); inp.focus(); inp.select();
  const ok = () => {
    const name = inp.value.trim(); if (!name) return;
    const at = S.views.findIndex(v => v.name.toLowerCase() === name.toLowerCase());
    if (at >= 0 && !m.dataset.over) { m.dataset.over = 1; m.querySelector('#vmsg').textContent = `“${S.views[at].name}” already exists. Press Save again to replace it.`; return; }
    const v = { name, ...g, ts: Date.now() }; if (at >= 0) S.views[at] = v; else S.views.push(v);
    S.view = name; saveViews(); flashBtn('vsave'); closeVMenu();
  };
  m.querySelector('#vok').onclick = ok;
  inp.oninput = () => { delete m.dataset.over; m.querySelector('#vmsg').textContent = ''; };
  inp.onkeydown = e => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') closeVMenu(); };
  const up = m.querySelector('#vupd'); if (up) up.onclick = () => { S.views[cur0] = { name: S.view, ...g, ts: Date.now() }; saveViews(); flashBtn('vsave'); closeVMenu(); };
}
function drawList(m) {
  if (!S.views.length) { m.innerHTML = `<div class="vt">Saved views</div><div class="vh">None yet. Set up the grid the way you like it, then use the save button next to this one.</div>`; return; }
  m.innerHTML = `<div class="vt">Saved views <span class="mu">${S.views.length}</span></div><div class="vl">${S.views.map((v, i) => `<div class="vr${v.name === S.view ? ' on' : ''}" data-vi="${i}"><button class="vgo" data-vgo="${i}"><b>${esc(v.name)}</b><span>${esc(viewSummary(v))}</span></button><button class="vic" data-vren="${i}" title="Rename">✎</button><button class="vic" data-vdel="${i}" title="Delete">✕</button></div>`).join('')}</div>`;
  m.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.vgo != null) return loadView(+d.vgo);
    if (d.vdel != null) { const row = b.closest('.vr'); if (row.classList.contains('cf')) { const nm = S.views[+d.vdel].name; S.views.splice(+d.vdel, 1); if (S.view === nm) S.view = null; saveViews(); return drawList(m); } row.classList.add('cf'); b.textContent = 'Delete?'; return; }
    if (d.vren != null) { const i = +d.vren, row = b.closest('.vr'); row.innerHTML = `<input class="in" value="${esc(S.views[i].name)}" maxlength="40"><button class="btn">OK</button>`;
      const inp = row.querySelector('input'); inp.focus(); inp.select();
      const ok = () => { const v = inp.value.trim(); if (v && !S.views.some((x, j) => j !== i && x.name.toLowerCase() === v.toLowerCase())) { if (S.view === S.views[i].name) S.view = v; S.views[i].name = v; saveViews(); } drawList(m); };
      row.querySelector('.btn').onclick = ok; inp.onkeydown = e2 => { if (e2.key === 'Enter') ok(); if (e2.key === 'Escape') drawList(m); }; }
  };
}
function flashBtn(id) { const b = document.getElementById(id); if (!b) return; b.classList.remove('saved'); void b.offsetWidth; b.classList.add('saved'); }
addEventListener('mousedown', e => { if (!e.target.closest('#vmenu,#vsave,#vlist')) closeVMenu(); });
addEventListener('resize', closeVMenu);
addEventListener('keydown', e => { if (e.key === 'Escape') closeVMenu(); });
const TABS = [['start', 'Start'], ['watchlist', 'Watchlist'], ['net-worth', 'Net Worth'], ['trades', 'Trades'], ['ledger', 'Ledger (beta)'], ['charts', 'Charts'], ['crafting', 'Tradeskills'], ['settings', 'Settings'], ['help', 'Help']];
const HINTS = {
  start: 'click an item for its chart   ·   hover a card title for how it is computed',
  watchlist: 'hover a row for a preview   ·   click for the full chart',
  'net-worth': 'account-wide assets (gold + item value)   ·   hover the chart for a day',
  trades: 'open your mailbox in game to log trades   ·   click a row for the item chart',
  ledger: 'beta: every gold and item flow   ·   hover a band for details',
  charts: 'search any item   ·   Collections: your own groups of items, overlaid, with Analyze trend',
  crafting: 'pick a tradeskill   ·   hover any item for its tooltip, click for its chart', settings: 'where the data comes from and how the app behaves', help: '',
};

// ===== Desktop integration ==================================================
let D = null; // claude desktop namespace (installed app only)
const hasFs = () => !!(D && D.fs);
async function initDesktop() {
  try { D = window.midasDesktop || await window.claude?.use?.('desktop'); } catch { D = null; }
  if (D?.fs) {
    D.app.dock.setIcon(coinIcon(256)).catch(() => {});
    D.window.setOptions({ width: 1180, height: 760, minWidth: 900, minHeight: 560 }).catch(() => {});
    trayRestore();
    const p = store.get('path', null);
    if (p) { S.file = { path: p }; loadPath(p, true); } else render();
    setInterval(poll, 5000);
  } else render();
}
function coinIcon(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); const k = n / 256;
  const coin = (cx, cy, r) => {
    const g = x.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r);
    g.addColorStop(0, '#fff1b0'); g.addColorStop(.55, '#f2c14e'); g.addColorStop(1, '#9a6a12');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.lineWidth = r * .1; x.strokeStyle = '#7a5208'; x.stroke();
    x.beginPath(); x.arc(cx, cy, r * .68, 0, 7); x.strokeStyle = 'rgba(122,82,8,.55)'; x.lineWidth = r * .06; x.stroke();
  };
  x.fillStyle = '#201c14'; x.fillRect(0, 0, n, n);
  coin(100 * k, 150 * k, 70 * k); coin(160 * k, 110 * k, 70 * k);
  x.fillStyle = '#7a5208'; x.font = `700 ${80 * k}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('M', 160 * k, 114 * k);
  return c.toDataURL('image/png');
}
async function trayRestore() {
  if (!store.get('tray', false) || !D?.tray) return;
  try { if (await D.permissions.state('menu-bar') === 'granted') setTray(); } catch {}
}
function setTray() {
  return D.tray.set({ icon: coinIcon(32), iconIsTemplate: false, title: 'cultMidas', toolTip: 'cultMidas', menu: [{ label: 'Reload data now', click: () => reload() }, { label: 'Show window', click: () => D.window.show() }] });
}

// ===== Loading the file =====================================================
async function parseText(text, label) {
  S.busy = true; setStatus('Reading ' + label + '…');
  await itemsReady;
  const info = await ask('parse', { text, items: ITEMS });
  S.info = info; S.error = null; window._groups = info.groups || []; window._groupOf = info.groupOf || {};
  const ok = info.realms.find(r => r.rk === S.rk && r.n);
  S.rk = ok ? S.rk : (info.realms.find(r => !r.neutral && r.n) || info.realms[0] || {}).rk || null;
  S.loadedAt = Date.now(); S.busy = false;
  await loadRealm();
}
async function loadRealm() {
  if (!S.rk) { S.R = null; render(); return; }
  store.set('realm', S.rk);
  S.R = await ask('realm', { rk: S.rk });
  S.byKey = new Map(S.R.items.map(i => [i.k, i]));
  S.collData = null; S.analysis = null;
  if (S.panes) S.panes.forEach(o => { o.collData = null; o.analysis = null; });
  renderAll(); bellBadge(); checkAlerts();
}
async function readPath(p) {
  try { return await D.fs.readFile(p, 'utf8'); }
  catch (e) {
    if (!/^EFBIG/.test(e.message)) throw e;
    // over the read cap: stream it through cmd's type
    return await new Promise((res, rej) => {
      const parts = []; const cp = D.childProcess.spawn('cmd.exe', ['/d', '/c', 'type', p]);
      cp.stdout.on('data', c => parts.push(c)); cp.on('error', rej);
      cp.on('close', code => code === 0 ? res(parts.join('')) : rej(new Error('Could not read the file (code ' + code + ')')));
    });
  }
}
async function loadPath(p, quiet) {
  try {
    const st = await D.fs.stat(p);
    const text = await readPath(p);
    S.file = { path: p, size: st.size }; S.mtime = st.mtimeMs; store.set('path', p);
    await parseText(text, 'Midas.lua');
    return true;
  } catch (e) {
    S.busy = false; S.error = (quiet ? '' : '') + e.message; render(); return false;
  }
}
async function loadFile(f) {
  try { S.file = { name: f.name, size: f.size, picked: f }; S.mtime = f.lastModified; await parseText(await f.text(), f.name); }
  catch (e) { S.busy = false; S.error = e.message; render(); }
}
async function reload() {
  if (hasFs() && S.file?.path) return loadPath(S.file.path);
  if (S.file?.picked) { const inp = $('#pick'); inp && inp.click(); }
}
let polling = false;
async function poll() {
  if (polling || !hasFs() || !S.file?.path || S.busy || !store.get('auto', true)) return;
  polling = true;
  try {
    const a = await D.fs.stat(S.file.path);
    if (a.mtimeMs !== S.mtime) {
      await new Promise(r => setTimeout(r, 1500));
      const b = await D.fs.stat(S.file.path);
      if (b.mtimeMs === a.mtimeMs && b.size === a.size) {
        const before = S.info?.lastIngest;
        if (await loadPath(S.file.path, true) && store.get('notify', false) && D.notification && S.info?.lastIngest !== before)
          D.notification.show({ body: 'New Midas data: scan of ' + fdt(S.info.lastIngest * 1000) + ' is in.' }).catch(() => {});
      }
    }
  } catch {} finally { polling = false; }
}
// Windows: likely WoW folders, then every SavedVariables\Midas.lua under them
async function findMidas(deep) {
  const found = [];
  const add = async p => { try { const st = await D.fs.stat(p); found.push({ p, m: st.mtimeMs, s: st.size }); } catch {} };
  const roots = [];
  for (const L of 'CDEFGH') for (const r of ['Program Files (x86)/World of Warcraft', 'Program Files/World of Warcraft', 'World of Warcraft', 'Games/World of Warcraft', 'Blizzard/World of Warcraft', 'Battle.net/World of Warcraft', 'Games/WoW', 'WoW']) roots.push(L + ':/' + r);
  for (const root of roots) {
    let subs; try { subs = await D.fs.readdir(root); } catch { continue; }
    const flav = subs.filter(e => e.isDirectory && /^_/.test(e.name)).map(e => root + '/' + e.name); flav.push(root);
    for (const f of flav) {
      let accs; try { accs = await D.fs.readdir(f + '/WTF/Account'); } catch { continue; }
      for (const a of accs) if (a.isDirectory && a.name !== 'SavedVariables') await add(f + '/WTF/Account/' + a.name + '/SavedVariables/Midas.lua');
    }
  }
  if (!found.length && deep) {
    for (const L of 'CDEFGH') {
      try { if (!await D.fs.exists(L + ':/')) continue; } catch { continue; }
      setStatus('Searching drive ' + L + ': …');
      try {
        const r = await D.childProcess.exec(`dir /s /b /a-d "${L}:\\Midas.lua"`, { timeout: 240000 });
        for (const ln of r.stdout.split(/\r?\n/)) if (/\\SavedVariables\\Midas\.lua$/i.test(ln.trim())) await add(ln.trim());
      } catch {}
    }
  }
  return found.sort((a, b) => b.m - a.m);
}

// ===== Rendering shell ======================================================
function setStatus(t) { const e = $('#fst'); if (e) e.textContent = t; }
function render() {
  $('#nav').innerHTML = '<i id="ink"></i>' + TABS.map(([id, l]) => `<button class="tab${S.tab === id ? ' on' : ''}" data-tab="${id}">${l}</button>`).join('') +
    `<span id="tog">${['watchlist', 'charts'].includes(S.tab) ? [['fair', 'Fair'], ['myTrades', 'My trades'], ['ma', 'Floor MA']].map(([k, l]) => `<button class="cb${S[k] ? ' on' : ''}" data-tog="${k}"><i></i>${l}</button>`).join('') : ''}</span>`;
  const info = S.info;
  $('#realm').innerHTML = info ? info.realms.filter(r => r.n).map(r => `<option value="${esc(r.rk)}"${r.rk === S.rk ? ' selected' : ''}>${esc(r.rk)}</option>`).join('') : '';
  $('#realm').hidden = !info;
  $('#last').textContent = info?.lastIngest ? 'last scan ' + fdate(info.lastIngest * 1000) + ' ' + ftime(info.lastIngest * 1000) : '';
  $('#hint').textContent = 'v' + (info?.addon || '1.4.3') + '   ' + (HINTS[S.tab] || '');
  const src = S.file ? (S.file.path ? S.file.path.split(/[\\/]/).slice(-4).join('\\') : S.file.name) : 'no file';
  setStatus(S.busy ? 'Reading…' : S.error ? 'Error' : S.loadedAt ? `${src}  ·  loaded ${ftime(S.loadedAt)}${hasFs() && store.get('auto', true) ? '  ·  watching for changes' : ''}` : '');
  $('#reload').hidden = !S.file;
  const sb = $('#split'); if (sb) { sb.classList.toggle('on', SPLIT()); sb.hidden = !S.R; }
  const vs = $('#vsave'), vl = $('#vlist'); if (vs) { vs.hidden = !SPLIT(); vl.hidden = !S.R; }
  if (SPLIT()) { renderPane(); return; }
  const m = document.getElementById('main');
  if (m.classList.contains('split')) { m.classList.remove('split'); }
  ROOT = document;
  if (!S.R && !['settings', 'help'].includes(S.tab)) { m.innerHTML = welcome(); bindWelcome(); placeInk(); return; }
  const fn = { start: vStart, watchlist: vWatch, 'net-worth': vNet, trades: vTrades, ledger: vLedger, charts: vCharts, collections: vColls, crafting: vCraft, settings: vSettings, help: vHelp }[S.tab] || vStart;
  m.innerHTML = fn();
  if (S._enter && !REDUCED) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } else m.classList.remove('enter');
  S._enter = false;
  after.splice(0).forEach(f => f());
  placeInk();
}
const VIEWS = () => ({ start: vStart, watchlist: vWatch, 'net-worth': vNet, trades: vTrades, ledger: vLedger, charts: vCharts, collections: vColls, crafting: vCraft, settings: vSettings, help: vHelp });
const TABSEL = k => `<select class="ptab" data-ptab="${k}" aria-label="Tab for pane ${k + 1}">${TABS.map(([id, l]) => `<option value="${id}"${(k === cur ? S.tab : S.panes[k].tab) === id ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
// draw the pane whose state is loaded (cur), and the nav for the focused pane
function renderPane() {
  const k = cur, el = paneEl(k); if (!el) return renderAll();
  ROOT = el; el.querySelector('.ptab').outerHTML = TABSEL(k);
  const m = el.querySelector('.pmain');
  m.innerHTML = (VIEWS()[S.tab] || vStart)();
  if (S._enter && !REDUCED) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } else m.classList.remove('enter');
  S._enter = false;
  after.splice(0).forEach(f => f());
  if (k === S.focus) navFor();
}
function navFor() {
  const tab = cur === S.focus ? S.tab : S.panes[S.focus].tab;
  $('#nav').innerHTML = '<i id="ink"></i>' + TABS.map(([id, l]) => `<button class="tab${tab === id ? ' on' : ''}" data-tab="${id}">${l}</button>`).join('') +
    `<span id="tog">${['watchlist', 'charts'].includes(tab) ? [['fair', 'Fair'], ['myTrades', 'My trades'], ['ma', 'Floor MA']].map(([kk, l]) => `<button class="cb${S[kk] ? ' on' : ''}" data-tog="${kk}"><i></i>${l}</button>`).join('') : ''}</span>`;
  $('#hint').textContent = 'v' + (S.info?.addon || '1.4.3') + '   split view: click a pane, then pick its tab up top or in its corner';
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('focus', +p.dataset.pane === S.focus));
  placeInk();
}
// redraw everything: one main view, or all four panes
function renderAll() {
  if (!SPLIT()) { ROOT = document; return render(); }
  const m = document.getElementById('main');
  if (!m.classList.contains('split')) {
    m.classList.add('split'); m.classList.remove('enter');
    m.innerHTML = [0, 1, 2, 3].map(k => `<section class="pane" data-pane="${k}"><div class="phd"><span class="pn">${k + 1}</span><select class="ptab"></select><button class="pmax" data-pmax="${k}" title="Open this pane on its own">⤢</button></div><div class="pmain"></div></section>`).join('');
  }
  const f = S.focus, enter = S._enter;
  for (const k of [0, 1, 2, 3]) { usePane(k); S._enter = enter; render(); }
  usePane(f); navFor();
}
let inkPlaced = false, inkX = null;
function placeInk() {
  const on = document.querySelector('.tab.on'), ink = $('#ink'); if (!ink) return;
  if (!on) { ink.style.opacity = 0; return; }
  if (inkX != null) { ink.style.transition = 'none'; ink.style.transform = inkX.t; ink.style.width = inkX.w; void ink.offsetWidth; ink.style.transition = ''; } else ink.style.transition = 'none';
  ink.style.opacity = 1; ink.style.width = on.offsetWidth - 18 + 'px'; ink.style.transform = `translateX(${on.offsetLeft + 9}px)`;
  if (inkX == null) { void ink.offsetWidth; ink.style.transition = ''; }
  inkX = { t: ink.style.transform, w: ink.style.width };
}
addEventListener('resize', () => placeInk());
const after = [];
function welcome() {
  const desk = hasFs();
  return `<div class="welcome">
    <h1>Your Midas data, outside the game</h1>
    <p>Midas keeps every scan in <code>WTF\\Account\\&lt;account&gt;\\SavedVariables\\Midas.lua</code> inside your WoW folder. WoW writes that file when you log out or type <code>/reload</code>, so a new scan shows up here after one of those.</p>
    ${S.error ? `<p class="err">${esc(S.error)}</p>` : ''}
    ${desk ? `<div class="row2"><button class="btn pri" id="find">Find my Midas.lua</button><button class="btn" id="deep">Search all drives</button><span class="hint" id="findmsg"></span></div>
      <div class="row2"><input class="in np" id="pathin" style="flex:1;min-width:260px" placeholder="or paste the full path to Midas.lua" value="${esc(store.get('path', ''))}"><button class="btn" id="usepath">Open</button></div>
      <div id="finds"></div>` : ''}
    <label class="drop" id="drop">Drop Midas.lua here, or <u>choose the file</u><input type="file" id="pick" accept=".lua,.bak" hidden></label>
    ${desk ? '' : `<p class="hint" id="inst">In the installed app cultMidas opens the file by itself and reloads it every time WoW saves it.</p>`}
  </div>`;
}
function bindWelcome() {
  const pick = $('#pick'), drop = $('#drop');
  pick && (pick.onchange = () => pick.files[0] && loadFile(pick.files[0]));
  if (drop) {
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('hot'); };
    drop.ondragleave = () => drop.classList.remove('hot');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('hot'); const f = e.dataTransfer.files[0]; f && loadFile(f); };
  }
  const go = async deep => {
    const msg = $('#findmsg'); msg.textContent = deep ? 'Searching every drive, this can take a few minutes…' : 'Looking in the usual WoW folders…';
    try {
      const f = await findMidas(deep);
      if (!f.length) { msg.textContent = deep ? 'No Midas.lua found on any drive.' : 'Not in the usual folders. Try Search all drives, or paste the path.'; return; }
      if (f.length === 1) { msg.textContent = 'Found it.'; loadPath(f[0].p); return; }
      msg.textContent = 'Found ' + f.length + ' accounts. Pick one:';
      $('#finds').innerHTML = f.map(x => `<div class="row2"><button class="btn" data-open="${esc(x.p)}">Open</button><span class="s">${esc(x.p)}</span><span class="hint">${(x.s / 1e6).toFixed(1)} MB · saved ${esc(fdt(x.m))}</span></div>`).join('');
    } catch (e) { msg.textContent = e.message.startsWith('EPERM') ? 'cultMidas needs file access for this. Allow it, or drop the file below.' : e.message; }
  };
  $('#find') && ($('#find').onclick = () => go(false));
  $('#deep') && ($('#deep').onclick = () => go(true));
  $('#usepath') && ($('#usepath').onclick = () => { const v = $('#pathin').value.trim().replace(/^"|"$/g, ''); v && loadPath(/\.lua(\.bak)?$/i.test(v) ? v : v.replace(/[\\/]$/, '') + '\\Midas.lua'); });
  if (!hasFs() && D?.install) D.install.state().then(st => {
    const el = $('#inst'); if (!el || st === 'unavailable') return;
    el.insertAdjacentHTML('afterend', `<div class="row2"><button class="btn pri" id="instb">${st === 'installed' ? 'Open cultMidas' : 'Install cultMidas'}</button></div>`);
    $('#instb').onclick = () => (st === 'installed' ? D.install.open?.() : D.install.request()).catch(() => {});
  }).catch(() => {});
}

// ===== Icons and tooltips (standalone app only: needs the internet) ==========
// Icon names: the bundled list, else Wowhead's Forever tooltip feed. Images:
// Wowhead's icon CDN. Tooltips: the item's outof.games page. Everything is
// cached on this PC and fetched one at a time.
const NET = () => !!(D && D.net);
let ICON = null;
function iconName(id) {
  if (!ICON && ITEMS && ITEMS.icons) { ICON = new Map(); for (const r of ITEMS.rows.split(';')) { const p = r.split(','); if (p[4]) ICON.set(parseInt(p[0], 36), ITEMS.icons[parseInt(p[4], 36)]); } }
  return (ICON && ICON.get(id)) || (typeof ICX !== 'undefined' && ICX.get(+id)) || store.get('ic.' + id, null);
}
const numId = id => { const m = /(\d+)/.exec(String(id ?? '')); return m ? +m[1] : null; };
function icon(id, size = 'small') {
  if (!NET() || !store.get('icons', true)) return '';
  const n = numId(id); if (!n) return '';
  const name = iconName(n);
  if (name) return `<img class="ic ic-${size}" alt="" loading="lazy" src="https://wow.zamimg.com/images/wow/icons/${size}/${esc(name)}.jpg">`;
  return `<img class="ic ic-${size}" alt="" data-ic="${n}" data-sz="${size}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`;
}
// polite queue: one request at a time, a short pause between them
const netQ = []; let netBusy = false;
function netGet(url) { return new Promise((res, rej) => { netQ.push({ url, res, rej }); pump(); }); }
async function pump() {
  if (netBusy || !netQ.length) return; netBusy = true; const j = netQ.shift();
  try { const r = await D.net.get(j.url); r.status === 200 ? j.res(r.text) : j.rej(new Error(r.status ? new URL(j.url).hostname.replace(/^www\./, '') + ' answered ' + r.status : 'no answer: ' + (r.text || 'network error'))); } catch (e) { j.rej(e); }
  setTimeout(() => { netBusy = false; pump(); }, 350);
}
const icWant = new Set();
function resolveIcons() {
  if (!NET()) return;
  document.querySelectorAll('img[data-ic]').forEach(img => {
    const id = +img.dataset.ic; const r = img.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    if (icWant.has(id)) return; icWant.add(id);
    netGet('https://nether.wowhead.com/forever/tooltip/item/' + id).then(t => { const j = JSON.parse(t); if (j.icon) { store.set('ic.' + id, j.icon); document.querySelectorAll(`img[data-ic="${id}"]`).forEach(m => { m.src = `https://wow.zamimg.com/images/wow/icons/${m.dataset.sz}/${j.icon}.jpg`; m.removeAttribute('data-ic'); }); } }).catch(() => {});
  });
}
setInterval(resolveIcons, 1200);
const TT = new Map();
async function tooltipOf(id) {
  if (TT.has(id)) return TT.get(id);
  const c = store.get('tt2.' + id, null); if (c) { TT.set(id, c); return c; }
  const p = (async () => {
    // Wowhead first (best kept up to date), outof.games if Wowhead has nothing
    let werr; try { return await fromWowhead(id); } catch (e) { werr = e; }
    let html, err;
    try { html = await netGet('https://outof.games/realms/forever/item/' + id + '/'); } catch (e) { err = e; }
    const d = html ? new DOMParser().parseFromString(html, 'text/html') : null; const tip = d && d.querySelector('.fdb-tip');
    if (!tip) throw werr || err || new Error('no tooltip');
    const q = (/fdb-q-(\w+)/.exec(tip.className) || [])[1] || 'common';
    const lines = [];
    for (const el of tip.querySelectorAll('.fdb-tip-body > *')) {
      const k = /fdb-tip-(name|ilvl|money|green|flavor|row|red|set|gray)/.exec(el.className)?.[1] || 'p';
      if (k === 'money') { const cs = [...el.querySelectorAll('.fdb-coin')].map(x => [x.className.includes('gold') ? 'g' : x.className.includes('silver') ? 's' : 'c', (x.firstChild?.textContent || '').trim()]); lines.push({ k, cs }); continue; }
      if (k === 'row') { const sp = el.querySelectorAll('span'); lines.push({ k, l: sp[0]?.textContent.trim() || '', r: sp[1]?.textContent.trim() || '' }); continue; }
      const t = el.textContent.replace(/\s+/g, ' ').trim(); if (t) lines.push({ k, t });
    }
    const v = { q, lines, ts: Date.now(), src: 'outof.games' }; store.set('tt2.' + id, v); return v;
  })();
  TT.set(id, p); p.then(v => TT.set(id, v), () => TT.delete(id));
  return p;
}
// fallback: Wowhead's Forever tooltip feed, turned into the same lines
async function fromWowhead(id) {
  const j = JSON.parse(await netGet('https://nether.wowhead.com/forever/tooltip/item/' + id));
  if (!j.tooltip) throw new Error('no tooltip');
  if (j.icon && !iconName(id)) store.set('ic.' + id, j.icon);
  const lines = [];
  for (const chunk of j.tooltip.replace(/<!--[\s\S]*?-->/g, '').split(/<br\s*\/?>|<\/div>|<\/table>|<div[^>]*>|<table[^>]*>/)) {
    const d = new DOMParser().parseFromString('<body>' + (/<t[hd][\s>]/.test(chunk) ? '<table>' + chunk + '</table>' : chunk) + '</body>', 'text/html').body; const t = d.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
    if (!lines.length) { lines.push({ k: 'name', t }); continue; }
    if (/^Item Level/.test(t)) { lines.push({ k: 'ilvl', t }); continue; }
    if (/^Sell Price/.test(t)) { lines.push({ k: 'money', cs: [...d.querySelectorAll('[class^=money]')].map(x => [x.className.includes('gold') ? 'g' : x.className.includes('silver') ? 's' : 'c', x.textContent.trim()]) }); continue; }
    const th = d.querySelector('th'), td = d.querySelector('td');
    if (th && td) { lines.push({ k: 'row', l: td.textContent.trim(), r: th.textContent.trim() }); continue; }
    if (/^Max Stack/.test(t)) continue;
    lines.push({ k: d.querySelector('.q2') || /^(Use|Equip|Chance on hit):/.test(t) ? 'green' : /^".*"$/.test(t) ? 'flavor' : 'p', t });
  }
  const v = { q: ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom'][j.quality] || 'common', lines, ts: Date.now(), src: 'Wowhead' };
  store.set('tt2.' + id, v); return v;
}
const QC = { poor: '#9d9d9d', common: 'var(--tx)', uncommon: '#1eff00', rare: '#0070dd', epic: '#a335ee', legendary: '#ff8000', artifact: '#e6cc80', heirloom: '#00ccff' };
function ttHTML(id, v, key) {
  const i = S.byKey?.get(key) || S.byKey?.get(String(id));
  const name = iconName(id);
  let h = `<div class="wtt">${name ? `<img class="ic-large" alt="" src="https://wow.zamimg.com/images/wow/icons/large/${esc(name)}.jpg">` : ''}<div>`;
  for (const l of v.lines) {
    if (l.k === 'name') h += `<div class="wn" style="color:${QC[v.q] || 'var(--tx)'}">${esc(l.t)}</div>`;
    else if (l.k === 'row') h += `<div class="wr"><span>${esc(l.l)}</span><span>${esc(l.r)}</span></div>`;
    else if (l.k === 'money') h += `<div>Sell Price: ${l.cs.map(([u, n]) => `${esc(n)}<i class="coin c-${u}"></i>`).join(' ')}</div>`;
    else h += `<div class="w-${l.k}">${esc(l.t)}</div>`;
  }
  if (i && i.cur) h += `<div class="wm"><div><span>Midas current</span><b>${money(i.cur)}</b></div><div><span>Fair</span><b class="p">${money(i.fair)}</b></div><div><span>vs Fair</span><b class="${cls(-i.delta)}">${pct(i.delta)} ${signal(i)[0]}</b></div><div><span>Listed</span><b>${i.qty.toLocaleString('en-US')}</b></div></div>`;
  h += deTip(id);
  return h + `<div class="wsrc">${esc(v.src || 'outof.games')}</div></div></div>`;
}
let ttTimer = 0, ttFor = null;
document.addEventListener('mouseover', e => {
  if (!NET() || !store.get('tooltips', true)) return;
  const el = e.target.closest('[data-tt],[data-key]'); if (!el) return;
  const key = el.dataset.key || el.dataset.tt, id = numId(key); if (!id || ttFor === key) return;
  ttFor = key; clearTimeout(ttTimer); const ev = { clientX: e.clientX, clientY: e.clientY };
  ttTimer = setTimeout(async () => {
    showTip('<div class="hint">Loading tooltip…</div>', ev);
    try { const v = await tooltipOf(id); if (ttFor === key) showTip(ttHTML(id, v, key), lastMouse); } catch (e) { console.warn('tooltip', id, e); if (ttFor === key) showTip(`<div class="hint">No tooltip for this item (${esc(e.message || e)})</div>${deTip(id)}`, lastMouse); }
  }, 280);
});
let lastMouse = { clientX: 0, clientY: 0 };
document.addEventListener('mousemove', e => { lastMouse = { clientX: e.clientX, clientY: e.clientY }; if (ttFor && $('#tip').style.display === 'block' && !e.target.closest('.chart')) showTip($('#tip').innerHTML, e); });
document.addEventListener('mouseout', e => { const el = e.target.closest('[data-tt],[data-key]'); if (el && !el.contains(e.relatedTarget)) { ttFor = null; clearTimeout(ttTimer); if (!e.relatedTarget?.closest?.('.chart')) hideTip(); } });

// ===== Charts ===============================================================
const charts = new Map(); let chartN = 0;
let QUIET = 0; // typing in a search box redraws without any motion
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ro = new ResizeObserver(es => es.forEach(e => { const c = charts.get(e.target.id); c && drawChart(e.target, c); }));
function chartBox(opts, h = 260) {
  const id = 'ch' + (++chartN); charts.set(id, opts);
  after.push(() => { const el = document.getElementById(id); if (el) { ro.observe(el); drawChart(el, opts); } });
  return `<div class="chart" id="${id}" style="height:${h}px;position:relative"></div>`;
}
function smoothPath(p) {
  // monotone cubic (Fritsch-Carlson): smooth, but never swings past a data point
  const n = p.length; if (n < 3) return p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0] || 1e-6; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += `C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + t[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)} ${(p[i + 1][1] - t[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`; }
  return d;
}
// split a line where scans are missing: long gaps are drawn dashed, as in Midas
function gapSplit(p, gapX) {
  const segs = [[p[0]]], gaps = [];
  for (let i = 1; i < p.length; i++) { if (p[i][0] - p[i - 1][0] > gapX) { gaps.push([p[i - 1], p[i]]); segs.push([]); } segs[segs.length - 1].push(p[i]); }
  return { segs, gaps };
}
// opts: { series:[{pts:[[t,v]], col, w, area, dash, label, fmt}], stack:[{label,col,pts}], bars:[[t,v]], dots:[{t,v,col,tip}], yfmt, log, minY0 }
function drawChart(el, o) {
  const W = el.clientWidth, H = el.clientHeight; if (W < 50) return;
  const pl = 6, pr = 64, pt = 10, pb = 20, iw = W - pl - pr, ih = H - pt - pb;
  const all = []; (o.series || []).forEach(s => s.pts.forEach(p => all.push(p)));
  (o.stack || []).forEach(s => s.pts.forEach(p => all.push(p)));
  if (!all.length) { el.innerHTML = '<div class="empty">No data in this range</div>'; return; }
  let x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
  if (o.x0 != null) x0 = Math.min(x0, o.x0); if (x1 === x0) { x0 -= 43200000; x1 += 43200000; }
  let ys = all.map(p => p[1]).filter(v => v != null && isFinite(v));
  if (o.stack) { const tops = o.stack[o.stack.length - 1].pts.map(p => p[1]); ys = ys.concat(tops); }
  let y0 = Math.min(...ys), y1 = Math.max(...ys); if (o.minY0) y0 = 0;
  if (y1 === y0) { y1 = y1 * 1.05 + 1; y0 = y0 * .95; } const padY = (y1 - y0) * .08; y1 += padY; if (!o.minY0) y0 = Math.max(o.allowNeg ? -Infinity : 0, y0 - padY);
  const X = t => pl + (t - x0) / (x1 - x0) * iw, Y = v => pt + ih - (v - y0) / (y1 - y0) * ih;
  const fmt = o.yfmt || money;
  let s = `<svg width="${W}" height="${H}" style="display:block">`;
  s += `<defs><linearGradient id="gl${el.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C.gold}" stop-opacity=".28"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/></linearGradient></defs>`;
  // time ticks
  const span = x1 - x0, nt = Math.max(2, Math.floor(iw / 120));
  for (let i = 0; i <= nt; i++) { const t = x0 + span * i / nt; const d = new Date(t); const lab = span < 2.2 * 864e5 ? ftime(t) : span < 15 * 864e5 ? WDN[d.getDay()] + ' ' + fdate(t) : fdate(t); s += `<text x="${X(t)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === nt ? 'end' : 'middle'}">${lab}</text>`; }
  s += `<line x1="${pl}" x2="${pl + iw}" y1="${pt + ih + .5}" y2="${pt + ih + .5}" stroke="${C.bd}"/>`;
  // volume bars
  if (o.bars && o.bars.length) { const mb = Math.max(...o.bars.map(b => b[1])) || 1; const bw = Math.max(1.5, Math.min(8, iw / o.bars.length * .45)); for (const [t, v] of o.bars) { const h = v / mb * ih * .3; s += `<rect x="${X(t) - bw / 2}" y="${pt + ih - h}" width="${bw}" height="${h}" fill="${C.mu}" opacity=".28"/>`; } }
  // stacked areas
  if (o.stack) {
    let prev = o.stack[0].pts.map(p => [p[0], 0]);
    for (const st of o.stack) {
      const top = st.pts.map(p => [X(p[0]), Y(p[1])]), bot = prev.map(p => [X(p[0]), Y(p[1])]).reverse();
      s += `<path d="M${top.map(p => p.join(' ')).join('L')}L${bot.map(p => p.join(' ')).join('L')}Z" fill="${st.col}" opacity=".55"/>`; prev = st.pts;
    }
  }
  const anim = !o.drawn && !REDUCED && Date.now() > QUIET; o.drawn = true;
  for (const sr of o.series || []) {
    const p = sr.pts.filter(q => q[1] != null && isFinite(q[1])).map(q => [X(q[0]), Y(q[1])]); if (!p.length) continue;
    const gx = sr.gap ? (sr.gap / (x1 - x0)) * iw : Infinity;
    const { segs, gaps } = gapSplit(p, gx);
    for (const seg of segs) {
      const d = sr.smooth === false ? 'M' + seg.map(q => q.join(' ')).join('L') : smoothPath(seg);
      if (sr.area && seg.length > 1) s += `<path class="${anim ? 'fadein' : ''}" d="${d}L${seg[seg.length - 1][0]} ${pt + ih}L${seg[0][0]} ${pt + ih}Z" fill="url(#gl${el.id})"/>`;
      if (sr.glow) s += `<path d="${d}" fill="none" stroke="${sr.col}" stroke-width="5" opacity=".15"/>`;
      s += `<path class="${anim ? 'drawin' : ''}" pathLength="1" d="${d}" fill="none" stroke="${sr.col}" stroke-width="${sr.w || 1.5}"${sr.dash ? ' stroke-dasharray="4 3"' : ''} stroke-linejoin="round"/>`;
      if (seg.length === 1) s += `<circle cx="${seg[0][0]}" cy="${seg[0][1]}" r="2" fill="${sr.col}"/>`;
    }
    for (const [a, b] of gaps) s += `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${sr.col}" stroke-width="1" stroke-dasharray="3 4" opacity=".55" fill="none"/>`;
    if (sr.end !== false) { const lp = p[p.length - 1], lv = sr.pts.filter(q => q[1] != null).slice(-1)[0][1]; s += `<text class="${anim ? 'fadein' : ''}" x="${lp[0] + 5}" y="${lp[1] + 3}" style="fill:${sr.col}">${esc(sr.endLabel || (sr.fmt || fmt)(lv))}</text>`; }
  }
  for (const dt of o.dots || []) s += `<circle cx="${X(dt.t)}" cy="${Y(dt.v)}" r="3.5" fill="${dt.col}" stroke="${C.bg0}"/>`;
  s += `<text x="${W - 4}" y="${pt + 8}" text-anchor="end">${esc(fmt(y1))}</text><text x="${W - 4}" y="${pt + ih}" text-anchor="end">${esc(fmt(Math.max(0, y0)))}</text>`;
  s += `<line id="vl${el.id}" y1="${pt}" y2="${pt + ih}" stroke="${C.bdl}" visibility="hidden"/></svg>`;
  el.innerHTML = s;
  const vl = el.querySelector('line[id^=vl]'), tip = $('#tip');
  const xs = [...new Set(all.map(p => p[0]))].sort((a, b) => a - b);
  el.onmousemove = e => {
    const r = el.getBoundingClientRect(), mx = e.clientX - r.left; const t = x0 + (mx - pl) / iw * (x1 - x0);
    let best = xs[0]; for (const x of xs) if (Math.abs(x - t) < Math.abs(best - t)) best = x;
    vl.setAttribute('x1', X(best)); vl.setAttribute('x2', X(best)); vl.setAttribute('visibility', 'visible');
    const near = (pts) => { let b = null; for (const p of pts) if (b == null || Math.abs(p[0] - best) < Math.abs(b[0] - best)) b = p; return b && Math.abs(b[0] - best) < (o.snap || 864e5 * .75) ? b : null; };
    let h = `<b>${(x1 - x0) < 15 * 864e5 && !o.daily ? WDN[new Date(best).getDay()] + ' ' + fdt(best) : WDN[new Date(best).getDay()] + ' ' + fdate(best)}</b>`;
    for (const sr of o.series || []) { const p = near(sr.pts); if (p && sr.label) h += `<div><span style="color:${sr.col}">${esc(sr.label)}</span>  ${esc((sr.fmt || fmt)(p[1]))}</div>`; }
    if (o.stack) for (let i = o.stack.length - 1; i >= 0; i--) { const st = o.stack[i]; const p = near(st.raw || st.pts); if (p) h += `<div><span style="color:${st.col}">${esc(st.label)}</span>  ${esc(fmt(p[1]))}</div>`; }
    if (o.bars) { const p = near(o.bars); if (p) h += `<div class="s">listed  ${p[1].toLocaleString('en-US')}</div>`; }
    for (const dt of o.dots || []) if (Math.abs(dt.t - best) < 864e5 * .6) h += `<div style="color:${dt.col}">${esc(dt.tip)}</div>`;
    showTip(h, e);
  };
  el.onmouseleave = () => { vl.setAttribute('visibility', 'hidden'); hideTip(); };
}
function showTip(h, e) { const t = $('#tip'); t.innerHTML = h; t.style.display = 'block'; const w = t.offsetWidth, hh = t.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + hh > innerHeight - 8) y = e.clientY - hh - 14; t.style.left = x + 'px'; t.style.top = y + 'px'; }
function hideTip() { $('#tip').style.display = 'none'; }
const TF = { '1D': 1, '1W': 7, '1M': 30, '3M': 90, All: 1e9 };
const tfSeg = (cur, act, opts = ['1D', '1W', '1M', '3M', 'All']) => `<span class="seg">${opts.map(t => `<button data-${act}="${t}" class="${cur === t ? 'on' : ''}">${t}</button>`).join('')}</span>`;

// ===== Start ================================================================
function nwStats() {
  const nw = S.R.nw; if (!nw.length) return null;
  const last = nw[nw.length - 1]; const at = d => { let b = null; for (const s of nw) if (s.d <= d) b = s; return b || nw[0]; };
  return { last, prevDay: at(last.d - 1), week: at(last.d - 7) };
}
function tradeWindow(days) {
  const cut = Date.now() / 1000 - days * 86400; const t = S.R.trades.filter(x => x.ts >= cut);
  const sold = t.filter(x => x.kind === 'sold'), ret = t.filter(x => x.kind === 'returned' || x.kind === 'expired'), bought = t.filter(x => x.kind === 'bought' || x.kind === 'won');
  return { t, sold, ret, bought, net: t.reduce((a, x) => a + (x.net || 0), 0), gross: sold.reduce((a, x) => a + x.gross, 0), fees: sold.reduce((a, x) => a + x.fee, 0), spent: bought.reduce((a, x) => a + x.gross, 0), thru: sold.length + ret.length ? sold.length / (sold.length + ret.length) : null };
}
function vStart() {
  const R = S.R, ns = nwStats();
  let nwCard = '<div class="empty">No net worth snapshots yet: open the Net Worth tab in game once.</div>';
  if (ns) {
    const l = ns.last, dT = l.t - ns.prevDay.t, dW = l.t - ns.week.t;
    const tot = CLASS_ORDER.reduce((a, k) => a + Math.max(0, l.c[k] || 0), 0) || 1;
    nwCard = `<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:10px;align-items:end">
      <div style="display:flex;flex-direction:column;gap:6px"><div class="big">${money(l.t)}</div>
      <div class="row2"><span class="chip ${dT < 0 ? 'neg' : ''}">today <span class="${cls(dT)}">${short(dT)} ${pct(ns.prevDay.t ? dT / ns.prevDay.t : null)}</span></span><span class="chip ${dW < 0 ? 'neg' : ''}">7 days <span class="${cls(dW)}">${short(dW)} ${pct(ns.week.t ? dW / ns.week.t : null)}</span></span></div>
      <div style="display:flex;height:6px">${CLASS_ORDER.map(k => `<i style="flex:${Math.max(0, l.c[k] || 0) / tot};background:${CLASS_COL[k]}"></i>`).join('')}</div>
      <div class="row2 hint">${CLASS_ORDER.filter(k => (l.c[k] || 0) / tot > .02).slice(0, 4).map(k => `<span><span style="color:${CLASS_COL[k]}">■</span> ${k === 'Money' ? 'Gold' : k === 'Auctions' ? 'On AH' : k} ${short(l.c[k], false)}</span>`).join('')}</div></div>
      ${chartBox({ series: [{ pts: R.nw.slice(-30).map(s => [dayMs(s.d), s.t]), col: C.gold, w: 1.6, area: true, label: 'Net worth', end: false }], yfmt: money, daily: true }, 110)}</div>`;
  }
  const tw = tradeWindow(7), t28 = tradeWindow(28);
  const latest = []; const seen = new Set();
  for (const x of R.trades) { const k = x.kind + x.id + new Date(x.ts * 1000).toDateString(); if (seen.has(k)) { latest.find(l => l.k === k).count += x.count; latest.find(l => l.k === k).net += x.net; continue; } seen.add(k); latest.push({ ...x, k }); if (latest.length >= 6) break; }
  const trCard = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><div class="lbl">Net P/L · 7d</div><div class="big ${cls(tw.net)}" style="font-size:20px">${short(tw.net)}</div><div class="hint">${tw.sold.length} sold · ${tw.bought.length} bought</div></div>
      <div><div class="lbl">Sell-through · 28d</div><div class="big g" style="font-size:20px">${t28.thru == null ? '–' : Math.round(t28.thru * 100) + '%'}</div><div class="bar" style="height:4px;margin:3px 0"><i style="width:${(t28.thru || 0) * 100}%;background:var(--green)"></i></div><div class="hint">${t28.sold.length} sold · ${t28.ret.length} back</div></div></div>
    <table>${latest.map(x => `<tr class="row" data-key="${esc(String(x.id))}"><td style="width:46px"><span class="kind ${x.kind === 'sold' ? 'k-buy' : x.kind === 'returned' || x.kind === 'expired' ? '' : 'k-sell'}">${esc(kindLabel(x.kind).toLowerCase())}</span></td><td>${qname(x.n, x.q, x.id ?? x.k)}</td><td class="n mu">${x.count > 1 ? '×' + x.count : ''}</td><td class="n ${cls(x.net)}">${x.kind === 'returned' || x.kind === 'expired' ? '–' : short(x.net)}</td></tr>`).join('')}</table>`;
  // watchlist map
  const W = R.items.filter(i => i.w);
  const listed = W.filter(i => i.listed).sort((a, b) => (a.delta ?? 9) - (b.delta ?? 9)); const off = W.filter(i => !i.listed);
  const cheap = listed.filter(i => i.delta <= -PICK).length, toSell = listed.filter(i => i.own && i.delta >= PICK).length;
  const tiles = listed.map(i => { const c = i.delta <= -PICK ? 'buy' : i.own && i.delta >= PICK ? 'sell' : ''; return `<div class="tile ${c}" data-key="${esc(i.k)}">${icon(i.id, 'medium') || `<b class="q" style="color:${esc(qcol(i.q))}">${esc(initials(i.n))}</b>`}<span class="${cls(-i.delta)}">${pct(i.delta)}</span></div>`; }).join('') +
    (off.length ? `<div class="tile off"><b>+${off.length}</b><span>not listed</span></div>` : '');
  // next moves
  const moves = [];
  for (const i of listed) if (i.delta <= -PICK && i.w) moves.push({ t: 'BUY', i, gain: i.fair - i.cur, line: `${Math.round(-i.delta * 100)}% under Fair · ${liq(i.avgQty)}`, amt: short(i.fair - i.cur) + ' ea' });
  for (const i of R.items) if (i.own && i.listed && i.delta >= PICK) moves.push({ t: 'SELL', i, gain: (i.cur - i.fair) * i.own, line: `${i.own} held · ${Math.round(i.delta * 100)}% over Fair`, amt: '≤ ' + short(Math.max(1, i.cur - 1), false) });
  for (const [k, a] of Object.entries(R.alerts || {})) { const i = S.byKey.get(k); if (!i) continue; if (a.below && i.cur <= a.below) moves.unshift({ t: 'ALERT', i, gain: 1e12, line: 'at or below your alert ' + money(a.below), amt: money(i.cur) }); if (a.above && i.cur >= a.above) moves.unshift({ t: 'ALERT', i, gain: 1e12, line: 'at or above your alert ' + money(a.above), amt: money(i.cur) }); }
  moves.sort((a, b) => b.gain - a.gain);
  const mv = moves.slice(0, 7).map(m => `<tr class="row" data-key="${esc(m.i.k)}"><td style="width:44px;vertical-align:top"><span class="kind ${m.t === 'SELL' ? 'k-sell' : 'k-buy'}">${m.t}</span></td><td style="white-space:normal">${qname(m.i.n, m.i.q, m.i.id)}<div class="hint">${esc(m.line)}</div></td><td class="n ${m.t === 'SELL' ? 's' : 'g'}" style="vertical-align:top">${esc(m.amt)}</td></tr>`).join('');
  return `<div style="display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);grid-template-rows:auto 1fr;gap:8px;height:100%">
    <div class="card"><div class="ct">Net worth <span class="m">chart ${Math.min(30, R.nw.length)} days</span><button class="lk" data-tab="net-worth">net worth ›</button></div>${nwCard}</div>
    <div class="card"><div class="ct">Trading <button class="lk" data-tab="trades">trades ›</button></div>${trCard}</div>
    <div class="card"><div class="ct">Watchlist <span class="m">${W.length} items · <span class="g">${cheap} cheap</span> · <span class="r">${toSell} to sell</span> · ${off.length} not listed</span><button class="lk" data-tab="watchlist">watchlist ›</button></div>${W.length ? `<div class="tiles scroll">${tiles}</div>` : '<div class="empty">Your watchlist is empty: watch items in game and they show here.</div>'}</div>
    <div class="card"><div class="ct">Next moves</div>${mv ? `<table>${mv}</table>` : '<div class="empty">Nothing to do right now.</div>'}<div class="hint" style="margin-top:auto">BUY: watched items 15%+ under Fair · SELL: items you hold 15%+ over Fair</div></div></div>`;
}
const initials = n => n.replace(/^(Recipe|Pattern|Formula|Plans|Schematic|Manual): /, '').split(/[\s-]+/).filter(w => /^[A-Z0-9]/.test(w)).slice(0, 2).map(w => w[0]).join('') || n.slice(0, 2);
const liq = q => q >= 300 ? 'fast' : q >= 100 ? 'steady' : q >= 20 ? 'slow' : 'illiquid';
const kindLabel = k => ({ sold: 'Sold', expired: 'Returned', returned: 'Returned', given: 'Given', received: 'Received', bought: 'Bought', won: 'Bought', cancelled: 'Cancelled' })[k] || (k ? k[0].toUpperCase() + k.slice(1) : '');

// ===== Watchlist ============================================================
const WCOLS = [['Item', 'n'], ['Category', 'cat'], ['Today', 'sig'], ['Current', 'cur', 1], ['Fair', 'fair', 1], ['vs Fair', 'delta', 1], ['Qty', 'qty', 1], ['Days', 'days', 1]];
function sortItems(list, [k, dir]) {
  const val = i => k === 'sig' ? signal(i)[0] : k === 'delta' ? (i.listed ? i.delta ?? 9 : 99) : i[k];
  return list.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : (x ?? -1) - (y ?? -1)) * dir; });
}
function rowW(i) {
  const [sg, sc] = signal(i);
  return `<tr class="row" data-key="${esc(i.k)}" data-prev="1"><td>${qname(i.n, i.q, i.id ?? i.key)}${i.own ? ` <span class="hint">· ${i.own} held</span>` : ''}</td><td class="s" style="max-width:150px">${esc(i.cat)}</td><td class="${sc}" style="font-size:11px">${sg}</td><td class="n ${i.delta <= -PICK ? 'g' : i.delta >= PICK ? 'r' : ''}">${i.listed ? money(i.cur) : '–'}</td><td class="n s">${money(i.fair)}</td><td class="n ${cls(-i.delta)}">${i.listed ? pct(i.delta) : '–'}</td><td class="n s">${Math.round(i.avgQty).toLocaleString('en-US')}</td><td class="n mu">${i.days}</td></tr>`;
}
function vWatch() {
  const q = S.wlQ.toLowerCase();
  let list = S.R.items.filter(i => (S.wlMode === 'all' || i.w) && (!q || i.n.toLowerCase().includes(q) || i.cat.toLowerCase().includes(q)));
  sortItems(list, S.wlSort);
  const head = `<tr>${WCOLS.map(([l, k, n]) => `<th data-sort="${k}" class="${n ? 'n ' : ''}${S.wlSort[0] === k ? 'on' : ''}">${l}${S.wlSort[0] === k ? (S.wlSort[1] > 0 ? ' ▴' : ' ▾') : ''}</th>`).join('')}</tr>`;
  let body = '';
  if (S.wlMode === 'watch' && !q) {
    const groups = (S.info && S.R && window._groups) || [];
    const of = window._groupOf || {};
    const by = new Map(); for (const g of groups) by.set(g, []); by.set('UNGROUPED', []);
    for (const i of list) { const g = of[i.k] || of[i.id]; (by.get(g) || by.get('UNGROUPED')).push(i); }
    for (const [g, l] of by) body += `<tr class="grp"><td colspan="8">– ${esc(g)} <span>(${l.length})</span></td></tr>` + l.map(rowW).join('');
  } else body = list.slice(0, S.wlLimit).map(rowW).join('') + (list.length > S.wlLimit ? `<tr><td colspan="8"><button class="btn" data-act="more">Show ${Math.min(300, list.length - S.wlLimit)} more of ${list.length.toLocaleString('en-US')}</button></td></tr>` : '');
  return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:10px;height:100%">
    <div style="display:flex;flex-direction:column;gap:6px;min-height:0">
      <div class="row2"><input class="in" id="wlq" style="width:240px" placeholder="Filter, or type to find any item" value="${esc(S.wlQ)}"><span class="seg"><button data-wl="watch" class="${S.wlMode === 'watch' ? 'on' : ''}">Watchlist</button><button data-wl="all" class="${S.wlMode === 'all' ? 'on' : ''}">All items</button></span><span class="hint">${S.R.items.filter(i => i.w).length} watched · ${list.length.toLocaleString('en-US')} shown</span></div>
      <div class="scroll" style="flex:1;min-height:0"><table>${head}${body || '<tr><td colspan="8" class="empty">No items match.</td></tr>'}</table></div></div>
    <div class="card" id="prev" style="min-height:0"><div class="empty">Hover a row for a preview</div></div></div>`;
}
let prevTimer = 0;
async function preview(key) {
  const i = S.byKey.get(key); const el = $('#prev'); if (!i || !el) return; const P = cur;
  const d = await ask('item', { rk: S.rk, key }); if (SPLIT()) usePane(P); if ($('#prev') !== el) return;
  const rows = d.rows.slice(-30);
  el.innerHTML = `<div class="ct">${qname(i.n, i.q, i.id ?? i.key)}</div><div class="row2"><span class="${signal(i)[1]}">${signal(i)[0]}</span><span class="${cls(-i.delta)}">${pct(i.delta)} vs Fair</span></div>
    ${chartBox({ series: [S.fair ? { pts: d.fair.slice(-30).map(f => [dayMs(f[0]), f[1]]), col: C.purple, w: 1.2, label: 'Fair', end: false } : null, { pts: rows.map(r => [dayMs(r[0]), r[1]]), col: C.gold, area: true, glow: true, label: 'Lowest' }].filter(Boolean), bars: rows.map(r => [dayMs(r[0]), r[2]]), daily: true }, 170)}
    <table><tr><td class="s">Current</td><td class="n">${money(i.cur)}${i.live ? ' <span class="hint">live</span>' : ''}</td></tr><tr><td class="s">Fair</td><td class="n p">${money(i.fair)}</td></tr><tr><td class="s">7-day floor</td><td class="n b">${money(i.f7)}</td></tr><tr><td class="s">Listed</td><td class="n">${i.qty.toLocaleString('en-US')}</td></tr><tr><td class="s">Avg qty · days</td><td class="n">${Math.round(i.avgQty)} · ${i.days}</td></tr>${i.own ? `<tr><td class="s">You hold</td><td class="n">${i.own}</td></tr>` : ''}</table>
    <div class="hint" style="margin-top:auto">Hover: preview   ·   Click: full chart</div>`;
  after.splice(0).forEach(f => f());
}

// ===== Net Worth ============================================================
function vNet() {
  const R = S.R; if (!R.nw.length) return '<div class="empty">No net worth snapshots for this realm yet. Midas stores one a day while you play.</div>';
  const days = TF[S.nwtf]; const last = R.nw[R.nw.length - 1];
  let pts, stack, ref;
  if (days <= 7 && R.nwi.length) {
    const cut = Date.now() / 1000 - days * 86400; const ni = R.nwi.filter(p => p.ts >= cut);
    pts = ni.map(p => [p.ts * 1000, p.t]); ref = ni[0] ? { t: ni[0].t, when: ni[0].ts * 1000 } : null;
    stack = ni.length ? CLASS_ORDER.map(k => ({ k, raw: ni.map(p => [p.ts * 1000, p.c[k] || 0]) })) : null;
  } else {
    const nw = R.nw.filter(s => s.d > last.d - days);
    pts = nw.map(s => [dayMs(s.d), s.t]); ref = nw[0] ? { t: nw[0].t, when: dayMs(nw[0].d), c: nw[0].c, ch: nw[0].ch } : null;
    stack = CLASS_ORDER.map(k => ({ k, raw: nw.map(s => [dayMs(s.d), s.c[k] || 0]) }));
  }
  if (stack) { let acc = null; stack.forEach(s => { s.pts = s.raw.map((p, j) => [p[0], (acc ? acc[j][1] : 0) + Math.max(0, p[1])]); acc = s.pts; s.col = CLASS_COL[s.k]; s.label = s.k; }); }
  const refSnap = R.nw.filter(s => dayMs(s.d) <= (ref?.when ?? 0) + 864e5).slice(-1)[0] || R.nw[0];
  const ch = last.t - (ref?.t ?? last.t);
  const tot = CLASS_ORDER.reduce((a, k) => a + Math.max(0, last.c[k] || 0), 0) || 1;
  const charRows = Object.entries(last.ch || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const p = refSnap.ch?.[k]; const d = p == null ? null : v - p; return `<tr><td>${esc(k.split('-')[0])}</td><td class="n">${money(v)}</td><td class="n ${cls(d)}">${p == null ? 'new' : pct(p ? d / p : null, 1)}</td><td class="n ${cls(d)}">${d == null ? '' : short(d)}</td></tr>`; }).join('');
  const gold = R.chars.reduce((a, c) => a + c.money, 0);
  return `<div style="display:flex;flex-direction:column;gap:8px">
    <div class="row2" style="align-items:flex-start"><div><div class="lbl">Net worth · all characters</div><div class="big">${money(last.t)}</div>
      <div class="hint">since ${ref ? fdt(ref.when) : ''}  <span class="${cls(ch)}">${short(ch)} (${pct(ref?.t ? ch / ref.t : null, 1)})</span>  ·  gold on characters ${money(gold)}</div>
      <div class="row2 hint">${CLASS_ORDER.map(k => `<span><span style="color:${CLASS_COL[k]}">■</span> ${k}</span>`).join('')}</div></div>
      <span style="margin-left:auto">${tfSeg(S.nwtf, 'nwtf')}</span></div>
    ${chartBox({ stack, series: [{ pts, col: C.gold, w: 1.6, label: 'Total' }], minY0: true, snap: days <= 7 ? 36e5 : 864e5 * .75, daily: days > 7 }, 260)}
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px">
      <div><div class="lbl" style="margin-bottom:4px">By asset class · change since ${ref ? fdate(ref.when) : ''}</div><table>${CLASS_ORDER.map(k => { const v = last.c[k] || 0, p = refSnap.c?.[k]; const d = p == null ? null : v - p; return `<tr><td style="width:90px;text-align:right" class="s">${k}</td><td style="width:35%"><div class="bar"><i style="width:${Math.max(0, v) / tot * 100}%;background:${CLASS_COL[k]}"></i></div></td><td class="n">${money(v)}</td><td class="n mu">${Math.round(Math.max(0, v) / tot * 100)}%</td><td class="n ${cls(d)}">${d == null ? '' : short(d)}</td></tr>`; }).join('')}</table></div>
      <div><div class="lbl" style="margin-bottom:4px">By character (${esc(S.rk)}) · change since ${ref ? fdate(ref.when) : ''}</div><table>${charRows}</table></div></div></div>`;
}

// ===== Trades ===============================================================
function vTrades() {
  const days = { '1W': 7, '28D': 28, '3M': 90, All: 1e5 }[S.trtf]; const w = tradeWindow(days); const q = S.trQ.toLowerCase();
  const strip = `<div class="strip"><div><span class="lbl">Net P/L · ${S.trtf}</span><b class="${cls(w.net)}">${money(w.net)}</b></div><div><span class="lbl">Gross sells</span><b>${money(w.gross)}</b></div><div><span class="lbl">AH fees</span><b>${money(w.fees)}</b></div><div><span class="lbl">Bought</span><b>${money(w.spent)}</b></div><div><span class="lbl">Sold / returned</span><b>${w.sold.length} / ${w.ret.length}</b></div><div><span class="lbl">Sell-through</span><b class="g">${w.thru == null ? '–' : Math.round(w.thru * 100) + '%'}</b></div></div>`;
  let table;
  if (S.trView === 'hist') {
    const rows = w.t.filter(x => !q || x.n.toLowerCase().includes(q) || x.char.toLowerCase().includes(q));
    table = `<tr><th>Date</th><th>Type</th><th>Item</th><th class="n">Qty</th><th class="n">Unit</th><th class="n">Total</th><th class="n">Net</th><th class="n">vs Fair</th><th>Char</th></tr>` +
      rows.slice(0, 1000).map(x => `<tr class="row" data-key="${esc(x.k)}"><td class="s">${fdt(x.ts * 1000)}</td><td class="${x.kind === 'sold' ? 'g' : x.kind === 'returned' || x.kind === 'expired' ? 's' : 'b'}">${kindLabel(x.kind)}</td><td>${qname(x.n, x.q, x.id ?? x.k)}</td><td class="n">${x.count}</td><td class="n">${x.gross ? money(x.unit) : '–'}</td><td class="n">${x.gross ? money(x.gross) : '–'}</td><td class="n ${cls(x.net)}">${x.net ? (x.net > 0 ? '+' : '') + money(x.net) : '–'}</td><td class="n ${cls(x.kind === 'sold' ? x.vf : -x.vf)}">${x.gross && x.vf != null ? pct(x.vf) : '–'}</td><td class="s">${esc(x.char.split('-')[0])}${x.partner ? ' · ' + esc(x.partner) : ''}</td></tr>`).join('');
  } else {
    const by = new Map();
    for (const x of w.t) { let a = by.get(x.k); if (!a) by.set(x.k, a = { k: x.k, n: x.n, q: x.q, sold: 0, ret: 0, su: 0, sg: 0, bu: 0, bg: 0, net: 0, vf: [] }); if (x.kind === 'sold') { a.sold++; a.su += x.count; a.sg += x.gross; if (x.vf != null) a.vf.push(x.vf); } else if (x.kind === 'returned' || x.kind === 'expired') a.ret++; else if (x.kind === 'bought' || x.kind === 'won') { a.bu += x.count; a.bg += x.gross; } a.net += x.net; }
    const rows = [...by.values()].filter(a => !q || a.n.toLowerCase().includes(q)).sort((a, b) => b.net - a.net);
    table = `<tr><th>Item</th><th class="n">Sold</th><th class="n">Ret</th><th class="n">Sell-thru</th><th>Rating</th><th class="n">Avg sell</th><th class="n">Avg buy</th><th class="n">Margin</th><th class="n">Net</th><th class="n">vs Fair</th></tr>` +
      rows.map(a => { const r = a.sold + a.ret ? a.sold / (a.sold + a.ret) : null; const as = a.su ? a.sg / a.su : null, ab = a.bu ? a.bg / a.bu : null; const rt = r == null ? ['–', 'mu'] : r >= .9 ? ['too cheap?', 'b'] : r >= .5 ? ['well priced', 'g'] : r >= .25 ? ['slow', 'a'] : ['too dear', 'r']; const vf = a.vf.length ? a.vf.reduce((x, y) => x + y) / a.vf.length : null;
        return `<tr class="row" data-key="${esc(a.k)}"><td>${qname(a.n, a.q, a.k)}</td><td class="n">${a.sold}</td><td class="n">${a.ret}</td><td class="n">${r == null ? '–' : Math.round(r * 100) + '%'}</td><td class="${rt[1]}">${rt[0]}</td><td class="n">${as ? money(as) : '–'}</td><td class="n">${ab ? money(ab) : '–'}</td><td class="n ${cls(as && ab ? as * .95 - ab : 0)}">${as && ab ? pct(as * .95 / ab - 1) : '–'}</td><td class="n ${cls(a.net)}">${short(a.net)}</td><td class="n">${vf == null ? '–' : pct(vf)}</td></tr>`; }).join('');
  }
  return `<div style="display:flex;flex-direction:column;gap:4px;height:100%">
    <div class="row2"><input class="in" id="trq" style="width:240px" placeholder="Search item or character" value="${esc(S.trQ)}">${tfSeg(S.trtf, 'trtf', ['1W', '28D', '3M', 'All'])}<span style="margin-left:auto" class="seg"><button data-trv="hist" class="${S.trView === 'hist' ? 'on' : ''}">History</button><button data-trv="item" class="${S.trView === 'item' ? 'on' : ''}">By Item</button></span></div>
    ${strip}<div class="scroll" style="flex:1;min-height:0"><table>${table}</table></div></div>`;
}

// ===== Ledger ===============================================================
const LC = { lg: ['Looted gold', 'gin', 'ac'], qg: ['Quest rewards', 'gin', 'green'], pg: ['From players', 'gin', 'gold'], oi: ['Other income', 'gin', 'mu'], ur: ['Unrecorded gain', 'gin', 'sub'], rp: ['Repairs', 'gout', 'red'], fl: ['Flights', 'gout', 'blue'], tr: ['Training', 'gout', 'purple'], tw: ['Talent resets', 'gout', 'purple'], sv: ['Services', 'gout', 'blue'], qc: ['Quest costs', 'gout', 'red'], po: ['Postage', 'gout', 'mu'], ad: ['AH deposits', 'gout', 'red'], ac: ['AH cut', 'gout', 'red'], tp: ['To players', 'gout', 'red'], os: ['Other spending', 'gout', 'mu'], sa: ['Sold on the AH', 'sale', 'green'], sh: ['AH sales (net)', 'sale', 'green'], sn: ['Sold to vendors', 'sale', 'green'], sp: ['Sold to players', 'sale', 'green'], ba: ['Bought on the AH', 'buy', 'blue'], bn: ['Bought from vendors', 'buy', 'blue'], bp: ['Bought from players', 'buy', 'blue'], il: ['Looted', 'iin', 'ac'], ig: ['Gathered', 'iin', 'mint'], iq: ['Quest reward items', 'iin', 'green'], ic: ['Crafted', 'iin', 'mint'], ie: ['Disenchant & prospect yield', 'iin', 'purple'], io: ['From containers', 'iin', 'ac'], ir: ['Received', 'iin', 'gold'], ix: ['Other gained', 'iin', 'mu'], xc: ['Consumed', 'iout', 'red'], xa: ['Ammo', 'iout', 'red'], xr: ['Reagents', 'iout', 'red'], xk: ['Used for crafting', 'iout', 'mint'], xd: ['Disenchanted & prospected', 'iout', 'purple'], xo: ['Containers opened', 'iout', 'sub'], xq: ['Quest items handed in', 'iout', 'sub'], xx: ['Destroyed', 'iout', 'mu'], xg: ['Given away', 'iout', 'gold'], xu: ['Used up', 'iout', 'mu'], ag: ['From alts', 'altg', 'sub'], at: ['Goods from alts', 'alti', 'sub'], ah: ['Listed on the AH', 'int', 'sub'], ar: ['AH returns', 'int', 'sub'] };
const CV = { ac: '#e8b34a', green: '#5cd178', gold: '#fccc61', mu: '#857a63', sub: '#c2b89e', red: '#f06459', blue: '#70a3eb', purple: '#9e8cfa', mint: '#33e0bd' };
function vLedger() {
  const L = S.R.ledger; if (!L || !L.days.length) return '<div class="empty">No ledger bookings for this realm yet.</div>';
  const days = TF[S.lgtf], lastD = Math.max(...L.days.map(d => d.d));
  const tot = {}; for (const r of L.days) if (r.d > lastD - days) for (const [k, v] of Object.entries(r.v)) tot[k] = (tot[k] || 0) + v;
  const sum = side => Object.entries(tot).filter(([k]) => LC[k]?.[1] === side).reduce((a, [, v]) => a + v, 0);
  const ag = tot.ag || 0, at = tot.at || 0;
  const gIn = sum('gin') + sum('sale') + Math.max(0, ag), gOut = sum('gout') + sum('buy') + Math.max(0, -ag), iIn = sum('iin') + sum('buy') + Math.max(0, at), iOut = sum('iout') + sum('sale') + Math.max(0, -at);
  const strip = `<div class="strip"><div><span class="lbl">Gold in</span><b class="g">${money(gIn)}</b></div><div><span class="lbl">Gold out</span><b class="r">${money(gOut)}</b></div><div><span class="lbl">Net gold</span><b class="${cls(gIn - gOut)}">${(gIn - gOut > 0 ? '+' : '') + money(gIn - gOut)}</b></div><div><span class="lbl">Goods in</span><b>${money(iIn)}</b></div><div><span class="lbl">Goods out</span><b>${money(iOut)}</b></div><div><span class="lbl">Recording since</span><b>${L.since ? fdate(L.since * 1000) : '–'}</b></div></div>`;
  const { ex } = ledgerSides(tot);
  const flows = [...Object.entries(tot).filter(([k, v]) => LC[k] && v && !['altg', 'alti'].includes(LC[k][1])), ...Object.entries(ex)].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const big = Math.max(...flows.map(f => Math.abs(f[1])), 1);
  const table = `<table><tr><th>Flow</th><th class="n">Amount</th><th class="n">Share</th></tr>${flows.map(([k, v]) => `<tr><td style="color:${CV[(LC[k] || EXL[k])[EXL[k] ? 1 : 2]]}">${(LC[k] || EXL[k])[0]}</td><td class="n">${money(Math.abs(v))}</td><td class="n mu">${Math.round(Math.abs(v) / big * 100)}%</td></tr>`).join('')}</table>`;
  after.push(() => sankey($('#sk'), tot));
  return `<div style="display:flex;flex-direction:column;gap:4px;height:100%"><div class="row2"><span class="pill">BETA</span><span class="hint">bookings are made in game; this view reads them</span><span style="margin-left:auto">${tfSeg(S.lgtf, 'lgtf')}</span></div>${strip}
    <div style="display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px;flex:1;min-height:0"><div id="sk" style="min-height:340px"></div><div class="scroll"><div class="lbl">Flows</div>${table}</div></div></div>`;
}
function ledgerSides(tot) {
  // all characters: alt transfers are mail between your own characters (Midas: "Out of the mail" / "In the mail")
  const t = { ...tot }; const ex = {};
  if (t.ag) { ex[t.ag > 0 ? 'mg+' : 'mg-'] = Math.abs(t.ag); delete t.ag; }
  if (t.at) { ex[t.at > 0 ? 'mi+' : 'mi-'] = Math.abs(t.at); delete t.at; }
  const of = side => Object.entries(t).filter(([k, v]) => LC[k]?.[1] === side && v > 0).sort((x, y) => y[1] - x[1]);
  return { t, ex, of };
}
const EXL = { 'mg+': ['Out of the mail', 'gold'], 'mg-': ['In the mail', 'gold'], 'mi+': ['Goods out of the mail', 'gold'], 'mi-': ['Goods into the mail', 'gold'] };
function sankey(el, tot) {
  if (!el) return; const W = el.clientWidth, H = Math.max(360, el.clientHeight);
  const { ex, of } = ledgerSides(tot);
  const nm = c => EXL[c] ? EXL[c][0] : c === '_buy' ? 'Bought goods' : c === '_spent' ? 'Spent on goods' : c === '_ls' ? 'Smaller sources' : c === '_rs' ? 'Smaller sinks' : LC[c][0];
  const cl = c => CV[EXL[c] ? EXL[c][1] : c === '_buy' || c === '_spent' ? 'blue' : c === '_ls' || c === '_rs' ? 'mu' : LC[c][2]];
  const buyT = of('buy').reduce((a, x) => a + x[1], 0);
  let left = [...(ex['mg+'] ? [['mg+', ex['mg+'], 'G']] : []), ...of('gin').map(x => [...x, 'G']), ...(buyT ? [['_buy', buyT, 'S']] : []), ...(ex['mi+'] ? [['mi+', ex['mi+'], 'S']] : []), ...of('iin').map(x => [...x, 'S'])];
  let right = [...(buyT ? [['_spent', buyT, 'G']] : []), ...of('gout').map(x => [...x, 'G']), ...(ex['mg-'] ? [['mg-', ex['mg-'], 'G']] : []), ...of('iout').map(x => [...x, 'S']), ...(ex['mi-'] ? [['mi-', ex['mi-'], 'S']] : [])];
  const fold = (list, key) => { const T = list.reduce((a, x) => a + x[1], 0); const out = []; const small = { G: 0, S: 0 }; for (const x of list) if (x[1] < T * .015) small[x[2]] += x[1]; else out.push(x); for (const g of ['G', 'S']) if (small[g]) out.push([key, small[g], g]); return out.sort((a, b) => (a[2] > b[2]) - (a[2] < b[2])); };
  left = fold(left, '_ls'); right = fold(right, '_rs');
  const sales = of('sale'); const saleT = sales.reduce((a, x) => a + x[1], 0);
  const sumTo = (l, g) => l.filter(x => x[2] === g).reduce((a, x) => a + x[1], 0);
  const gT = Math.max(sumTo(left, 'G') + saleT, sumTo(right, 'G')), sT = Math.max(sumTo(left, 'S'), sumTo(right, 'S') + saleT);
  const gap = 5, total = Math.max(sumTo(left, 'G') + sumTo(left, 'S'), sumTo(right, 'G') + sumTo(right, 'S'), gT + sT) || 1;
  const k = (H - 50 - gap * Math.max(left.length, right.length, 3)) / total;
  const LW = 170, xL = LW, xR = W - LW, xM = W / 2 - 4, nw = 8;
  let s = `<svg width="${W}" height="${H}">`;
  const gY = 22, sY = gY + gT * k + 28;
  s += `<rect x="${xM}" y="${gY}" width="${nw}" height="${gT * k}" fill="${C.ac}"/><text x="${xM + 4}" y="${gY - 8}" text-anchor="middle" style="fill:${C.sub}">Gold ${short(gT, false)}</text>`;
  s += `<rect x="${xM}" y="${sY}" width="${nw}" height="${sT * k}" fill="${C.sub}"/><text x="${xM + 4}" y="${sY + sT * k + 13}" text-anchor="middle" style="fill:${C.sub}">Stock ${short(sT, false)}</text>`;
  const band = (x0, y0, x1, y1, h, col, tip) => `<path d="M${x0} ${y0}C${(x0 + x1) / 2} ${y0} ${(x0 + x1) / 2} ${y1} ${x1} ${y1}L${x1} ${y1 + h}C${(x0 + x1) / 2} ${y1 + h} ${(x0 + x1) / 2} ${y0 + h} ${x0} ${y0 + h}Z" fill="${col}" opacity=".42"><title>${esc(tip)}</title></path>`;
  const lab = (x, y, h, txt, anchor) => h >= 7 ? `<text x="${x}" y="${y + h / 2 + 3}" text-anchor="${anchor}" style="fill:${C.sub}">${esc(txt)}</text>` : '';
  let y = 22, gIn = gY, sIn = sY;
  for (const [c, v, to] of left) { const h = v * k, col = cl(c); s += `<rect x="${xL - nw}" y="${y}" width="${nw}" height="${Math.max(1, h)}" fill="${col}"/>` + lab(xL - nw - 6, y, Math.max(h, 7), nm(c) + ' ' + short(v, false), 'end') + band(xL, y, xM, to === 'G' ? gIn : sIn, h, col, nm(c) + ': ' + money(v)); if (to === 'G') gIn += h; else sIn += h; y += h + gap; }
  let sOut = sY;
  for (const [c, v] of sales) { const h = v * k; s += `<path d="M${xM} ${sOut}C${xM - 70} ${sOut} ${xM - 70} ${gIn} ${xM} ${gIn}L${xM} ${gIn + h}C${xM - 70} ${gIn + h} ${xM - 70} ${sOut + h} ${xM} ${sOut + h}Z" fill="${C.green}" opacity=".32"><title>${esc(LC[c][0] + ': ' + money(v))}</title></path>`; if (h > 10) s += `<text x="${xM - 56}" y="${(sOut + gIn) / 2 + h / 2}" text-anchor="end" style="fill:${C.green}">${esc(LC[c][0])}</text>`; gIn += h; sOut += h; }
  y = 22; let gO = gY, sO = sOut;
  for (const [c, v, from] of right) { const h = v * k, col = cl(c); s += band(xM + nw, from === 'G' ? gO : sO, xR, y, h, col, nm(c) + ': ' + money(v)) + `<rect x="${xR}" y="${y}" width="${nw}" height="${Math.max(1, h)}" fill="${col}"/>` + lab(xR + nw + 6, y, Math.max(h, 7), nm(c) + ' ' + short(v, false), 'start'); if (from === 'G') gO += h; else sO += h; y += h + gap; }
  el.innerHTML = s + '</svg>';
}

// ===== Charts tab ===========================================================
function vCharts() {
  if (S.chMode === 'coll') return vColls();
  const R = S.R; const q = S.chQ.toLowerCase();
  const hits = q ? R.items.filter(i => i.n.toLowerCase().includes(q)).sort((a, b) => a.n.length - b.n.length).slice(0, 60) : null;
  let rec = (hits || S.recent.map(k => S.byKey.get(k)).filter(Boolean));
  const recLabel = hits ? hits.length + ' found' : rec.length ? 'Recently viewed' : 'Your watchlist';
  if (!hits && !rec.length) rec = R.items.filter(i => i.w).sort((a, b) => a.n.localeCompare(b.n));
  if (!S.item || !S.byKey.get(S.item)) S.item = rec[0]?.k || R.items.filter(i => i.w)[0]?.k || R.items[0]?.k;
  const i = S.byKey.get(S.item);
  if (SPLIT()) {
    const pick = hits ? `<div class="list scroll" style="max-height:150px">${rec.map(x => `<button data-key="${esc(x.k)}" class="${x.k === S.item ? 'on' : ''}">${qname(x.n, x.q, x.id ?? x.k)}</button>`).join('')}</div>` : '';
    const sel = `<select class="in" id="chsel" style="flex:1;min-width:0;background-image:none;padding-left:8px">${(i ? [i, ...rec.filter(x => x !== i)] : rec).slice(0, 40).map(x => `<option value="${esc(x.k)}"${x.k === S.item ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select>`;
    var side = `<div style="display:flex;flex-direction:column;gap:6px"><div class="row2" style="flex-wrap:nowrap">${modeSeg()}<input class="in" id="chq" placeholder="Search item…" value="${esc(S.chQ)}" style="flex:1;min-width:0">${hits ? '' : sel}</div>${pick}</div>`;
  } else var side = `<div style="display:flex;flex-direction:column;gap:6px;min-height:0">${modeSeg()}<input class="in" id="chq" placeholder="Search item…" value="${esc(S.chQ)}"><div class="lbl">${recLabel}</div><div class="list scroll" style="flex:1">${rec.map(x => `<button data-key="${esc(x.k)}" class="${x.k === S.item ? 'on' : ''}">${qname(x.n, x.q, x.id ?? x.k)}</button>`).join('')}</div></div>`;
  const G = SPLIT() ? 'display:flex;flex-direction:column;gap:8px;height:100%' : 'display:grid;grid-template-columns:200px minmax(0,1fr);gap:10px;height:100%';
  if (!i) return `<div style="${G}">${side}<div class="empty">Pick an item.</div></div>`;
  const [sg, sc] = signal(i);
  const ana = S.itemAna && S.itemAna.key === i.k && S.itemAna.rk === S.rk;
  after.push(() => drawItem(i));
  return `<div style="${G}">${side}
    <div style="display:flex;flex-direction:column;gap:6px;min-height:0;flex:1">
      <div class="row2"><span style="font:500 ${SPLIT() ? 14 : 17}px Inter,sans-serif" class="big-ic">${qname(i.n, i.q, i.id ?? i.key)}</span>${i.w ? '<span class="pill">Watched</span>' : ''}${i.own ? `<span class="pill">${i.own} held</span>` : ''}<button class="btn" data-addcoll="${esc(i.k)}" style="margin-left:auto">+ Collection</button><button class="btn" data-aset="${esc(i.k)}" title="Set an alert for this item">🔔 Alert</button><button class="btn pri" data-act="analyzeitem" data-ak="${esc(i.k)}">Analyze trend</button></div>
      ${SPLIT() ? '' : `<div class="row2"><span class="${sc}" style="font-size:14px">${sg}</span><span class="${cls(-i.delta)}" style="font-size:14px">${pct(i.delta)} vs Fair</span><span class="hint" style="margin-left:auto">${esc(i.cat)} · avg qty ${Math.round(i.avgQty)} · ${i.days} days</span></div>`}
      <div class="row2">${SPLIT() ? `<span class="${sc}">${sg}</span><span class="${cls(-i.delta)}">${pct(i.delta)} vs Fair</span>` : ''}<span class="s">Current <b class="a">${money(i.cur)}</b>${i.live ? ' <span class="hint">(seen at the AH ' + ftime(i.curTs * 1000) + ')</span>' : ''}</span><span class="s">Fair <b class="p">${money(i.fair)}</b></span><span class="s">7-day floor <b class="b">${money(i.f7)}</b></span><span class="s">Listed <b>${i.qty.toLocaleString('en-US')}</b></span><span id="mytr" class="s"></span></div>
      <div class="row2"><span class="seg"><button data-chv="chart" class="${S.chView === 'chart' ? 'on' : ''}">chart</button><button data-chv="book" class="${S.chView === 'book' ? 'on' : ''}">offer book</button><button data-chv="split" class="${S.chView === 'split' ? 'on' : ''}">split</button></span><span id="alert" class="hint"></span><span style="margin-left:auto">${tfSeg(S.tf, 'tf')}</span></div>
      <div id="itemview" style="${ana ? `flex:none;height:${SPLIT() ? 220 : 340}px` : `flex:1;min-height:${SPLIT() ? 170 : 280}px`};display:grid;gap:10px;grid-template-columns:${S.chView === 'split' ? 'minmax(0,1.4fr) minmax(0,1fr)' : '1fr'}"></div>${deCard(numId(i.id ?? i.k))}<div id="itemana">${ana ? analysisView(S.itemAna.a) : ''}</div></div></div>`;
}
async function drawItem(i) {
  const P = cur; const d = await ask('item', { rk: S.rk, key: i.k }); if (SPLIT()) usePane(P); const host = $('#itemview'); if (!host || S.item !== i.k) return;
  const tr = S.R.trades.filter(x => x.k === i.k);
  const sold = tr.filter(x => x.kind === 'sold'), ret = tr.filter(x => x.kind === 'returned' || x.kind === 'expired'), bought = tr.filter(x => x.kind === 'bought' || x.kind === 'won');
  const bu = bought.reduce((a, x) => a + x.count, 0), bg = bought.reduce((a, x) => a + x.gross, 0);
  $('#mytr').innerHTML = tr.length ? `Your trades <b>${sold.length} sold · ${ret.length} returned</b>${bu ? ' · avg buy ' + money(bg / bu) : ''} · net <b class="${cls(tr.reduce((a, x) => a + x.net, 0))}">${short(tr.reduce((a, x) => a + x.net, 0))}</b>` : '';
  if (d.alert) $('#alert').textContent = 'alert ' + [d.alert.below ? 'below ' + money(d.alert.below) : '', d.alert.above ? 'above ' + money(d.alert.above) : ''].filter(Boolean).join(' · ');
  const days = TF[S.tf]; const now = Date.now(); let html = '';
  if (S.chView !== 'book') {
    let series, bars;
    if (days <= 7 && d.tail.length) {
      const pts = d.tail.filter(p => p.ts * 1000 > now - days * 864e5);
      series = [{ pts: pts.map(p => [p.ts * 1000, p.low]), col: C.gold, w: 1.8, area: true, glow: true, label: 'Lowest', gap: 8 * 36e5 }]; bars = pts.map(p => [p.ts * 1000, p.qty]);
    } else {
      const rows = d.rows.filter(r => dayMs(r[0]) > now - days * 864e5 - 864e5);
      series = [{ pts: rows.map(r => [dayMs(r[0]), r[1]]), col: C.gold, w: 1.8, area: true, glow: true, label: 'Lowest', gap: 1.6 * 864e5 }]; bars = rows.map(r => [dayMs(r[0]), r[2]]);
    }
    const P = series[0].pts, t0 = P.length ? P[0][0] : 0, tN = P.length ? P[P.length - 1][0] : 0;
    // daily lines as steps across the shown range: each day's value holds until the next day
    const step = f => { const out = []; let prev = null; for (const [dd, v] of f) { const t = dayMs(dd) - 432e5; if (t < t0) { prev = v; continue; } if (prev != null && !out.length) out.push([t0, prev]); if (out.length) out.push([t, out[out.length - 1][1]]); out.push([t, v]); prev = v; } if (!out.length && prev != null) out.push([t0, prev]); if (out.length) out.push([tN, out[out.length - 1][1]]); return out; };
    if (S.fair) series.push({ pts: step(d.fair), col: C.purple, w: 1.2, label: 'Fair', endLabel: 'Fair', smooth: false });
    if (S.ma) series.push({ pts: step(d.ma), col: C.blue, w: 1.2, label: 'Floor MA', dash: true, end: false, smooth: false });
    if (d.neutral.length && store.get('neutralLine', false)) series.push({ pts: d.neutral.filter(f => dayMs(f[0]) >= t0).map(f => [dayMs(f[0]), f[1]]), col: C.rose, w: 1.2, label: 'Neutral AH', end: false });
    const dots = S.myTrades ? tr.filter(x => x.gross && x.ts * 1000 >= t0 && x.kind !== 'expired').map(x => ({ t: x.ts * 1000, v: x.unit, col: x.kind === 'sold' ? C.red : C.green, tip: (x.kind === 'sold' ? 'Sold ' : 'Bought ') + x.count + ' at ' + money(x.unit) })) : [];
    html += chartBox({ series, bars, dots, snap: days <= 7 ? 3 * 36e5 : 864e5 * .75, daily: days > 7 }, Math.max(SPLIT() ? 170 : 280, host.clientHeight - 4));
  }
  if (S.chView !== 'chart') html += bookView(d.book, i);
  host.innerHTML = html; after.splice(0).forEach(f => f());
}
function bookView(b, i) {
  if (!b || !b.offers.length) return '<div class="empty">No offer book: it comes from your newest full scan.</div>';
  const top = b.offers.slice(0, 20); let cum = 0; const tot = top.reduce((a, o) => a + o[1], 0) || 1;
  const rows = top.map(([p, q, n]) => { const was = cum; cum += q; const under = p <= i.fair; return `<tr><td class="n ${under ? 'g' : 'a'}">${money(p)}</td><td style="width:45%"><div class="bar" style="height:10px"><i style="left:${was / tot * 100}%;width:${Math.max(.5, q / tot * 100)}%;background:${under ? C.green : C.ac}"></i><i style="width:${was / tot * 100}%;background:${C.bd}"></i></div></td><td class="n">${q.toLocaleString('en-US')}</td><td class="n mu">${n}</td><td class="n s">${money(cum ? top.slice(0, top.findIndex(o => o[0] === p) + 1).reduce((a, o) => a + o[0] * o[1], 0) : 0)}</td></tr>`; }).join('');
  const underCost = b.offers.filter(o => o[0] <= i.fair).reduce((a, o) => a + o[0] * o[1], 0), underQ = b.offers.filter(o => o[0] <= i.fair).reduce((a, o) => a + o[1], 0);
  return `<div class="scroll" style="min-height:0"><div class="row2 hint" style="margin-bottom:4px">${b.listed.toLocaleString('en-US')} listed in ${b.auctions} auctions · scan ${fdt(b.ts * 1000)} · under Fair: ${underQ.toLocaleString('en-US')} for ${money(underCost)}</div>
    <table><tr><th class="n">Unit price</th><th>Supply (cheapest first)</th><th class="n">Units</th><th class="n">Auctions</th><th class="n">Buy up to here</th></tr>${rows}</table></div>`;
}

// ===== Collections ==========================================================
const modeSeg = () => `<span class="seg" style="align-self:flex-start"><button data-chm="item" class="${S.chMode === 'item' ? 'on' : ''}">Item</button><button data-chm="coll" class="${S.chMode === 'coll' ? 'on' : ''}">Collections</button></span>`;
function saveColls() { store.set('colls', S.colls); if (hasFs()) dataWrite('collections.json', JSON.stringify(S.colls, null, 1)).catch(() => {}); }
async function loadColls() { if (!hasFs()) return; try { const t = await dataRead('collections.json', 'utf8'); const c = JSON.parse(t); if (Array.isArray(c) && c.length) { S.colls = c; store.set('colls', c); } } catch {} }
function vColls() {
  const c = S.colls[S.coll] || S.colls[0]; S.coll = S.colls.indexOf(c);
  const q = S.collQ.toLowerCase(); const hits = q ? S.R.items.filter(i => i.n.toLowerCase().includes(q) && !c.keys.includes(i.k)).sort((a, b) => a.n.length - b.n.length).slice(0, 12) : [];
  const members = c.keys.map((k, j) => ({ k, i: S.byKey.get(k), col: LINE_COLS[j % LINE_COLS.length] }));
  after.push(drawColl);
  return `<div style="display:grid;grid-template-columns:230px minmax(0,1fr);gap:10px;height:100%">
    <div style="display:flex;flex-direction:column;gap:6px;min-height:0">
      ${modeSeg()}
      <div class="lbl">Collections</div>
      <div class="list">${S.colls.map((x, j) => `<button data-coll="${j}" class="${j === S.coll ? 'on' : ''}">${esc(x.name)} <span class="hint">${x.keys.length}</span></button>`).join('')}</div>
      <div class="row2"><button class="btn" data-act="newcoll">+ New</button><button class="btn" data-act="renamecoll">Rename</button><button class="btn" data-act="delcoll"${S.colls.length < 2 ? ' disabled' : ''}>Delete</button><button class="btn" data-acoll="1" title="Set an alert for this collection">🔔 Alert</button></div>
      <div id="collname"></div>
      <div class="lbl" style="margin-top:6px">Add items</div>
      <input class="in" id="collq" placeholder="Search to add…" value="${esc(S.collQ)}">
      <div class="list">${hits.map(i => `<button data-colladd="${esc(i.k)}">+ ${qname(i.n, i.q, i.id ?? i.key)}</button>`).join('')}</div>
      <div class="lbl" style="margin-top:6px">In this collection</div>
      <div class="list scroll" style="flex:1">${members.map(m => `<button data-collrm="${esc(m.k)}" title="Remove from collection"><span style="color:${m.col}">■</span> ${m.i ? qname(m.i.n, m.i.q, m.i.id) : esc(m.k)} <span class="hint">×</span></button>`).join('') || '<div class="hint">Search above, or use + Collection on any item page.</div>'}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;min-height:0;overflow:auto">
      <div class="row2"><span style="font:500 17px Inter,sans-serif">${esc(c.name)}</span><span class="seg"><button data-cm="index" class="${S.collMode === 'index' ? 'on' : ''}">Indexed %</button><button data-cm="price" class="${S.collMode === 'price' ? 'on' : ''}">Price</button></span>${tfSeg(S.collTf, 'ctf')}<button class="btn pri" data-act="analyze" style="margin-left:auto"${c.keys.length ? '' : ' disabled'}>Analyze trend</button></div>
      <div class="hint">${S.collMode === 'index' ? 'Each line shows how far the item sits above or below its own typical (median) price in this range, so items of any price compare directly.' : 'Daily lowest buyout of each item.'}</div>
      <div id="collchart" style="min-height:300px"></div>
      <div id="analysis"></div></div></div>`;
}
async function drawColl() {
  const c = S.colls[S.coll]; const host = $('#collchart'); if (!host) return; const P = cur;
  if (!c.keys.length) { host.innerHTML = '<div class="empty">Add items on the left to see their price lines together.</div>'; return; }
  const sig = S.rk + '|' + c.keys.join(','); if (!S.collData || S.collData.sig !== sig) { const d = await ask('multi', { rk: S.rk, keys: c.keys }); if (SPLIT()) usePane(P); if (!host.isConnected) return; S.collData = { sig, d }; }
  const days = TF[S.collTf], now = Date.now();
  const series = S.collData.d.map((it, j) => {
    let pts = days <= 7 && it.tail.length ? it.tail.filter(p => p.ts * 1000 > now - days * 864e5).map(p => [p.ts * 1000, p.low]) : it.rows.filter(r => dayMs(r[0]) > now - days * 864e5 - 864e5).map(r => [dayMs(r[0]), r[1]]);
    if (S.collMode === 'index' && pts.length) { const v = pts.map(p => p[1]).sort((a, b) => a - b), b = v[Math.floor(v.length / 2)]; pts = pts.map(p => [p[0], p[1] / b - 1]); }
    return { pts, gap: days <= 7 ? 8 * 36e5 : 1.6 * 864e5, col: LINE_COLS[j % LINE_COLS.length], w: 1.6, label: it.n, end: true, endLabel: it.n.length > 14 ? it.n.slice(0, 13) + '…' : it.n };
  });
  const box = chartBox({ series, yfmt: S.collMode === 'index' ? v => pct(v) : money, allowNeg: S.collMode === 'index', snap: days <= 7 ? 3 * 36e5 : 864e5 * .75, daily: days > 7 }, 340);
  host.innerHTML = box; after.splice(0).forEach(f => f());
  if (S.analysis && S.analysis.sig === sig) $('#analysis').innerHTML = analysisView(S.analysis.a);
}
async function analyzeColl() {
  const c = S.colls[S.coll]; const el = $('#analysis'); if (!el) return; el.innerHTML = '<div class="hint">Analyzing…</div>';
  const P = cur; const a = await ask('analyze', { rk: S.rk, keys: c.keys }); if (SPLIT()) usePane(P); S.analysis = { sig: S.rk + '|' + c.keys.join(','), a }; el.innerHTML = analysisView(a);
}
async function analyzeItem(k) {
  const el = $('#itemana'); if (!el) return; el.innerHTML = '<div class="hint">Analyzing…</div>'; el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'nearest' });
  const P = cur, rk = S.rk; const a = await ask('analyze', { rk, keys: [k] }); if (SPLIT()) usePane(P);
  S.itemAna = { key: k, rk, a }; if (S.item === k) render();
}
function bestWorst(prof, labels) {
  const ok = prof.map((p, j) => p && p.n >= 2 ? { j, m: p.m, n: p.n } : null).filter(Boolean); if (ok.length < 3) return null;
  const lo = ok.reduce((a, b) => b.m < a.m ? b : a), hi = ok.reduce((a, b) => b.m > a.m ? b : a);
  return { buy: labels[lo.j], sell: labels[hi.j], spread: hi.m / lo.m - 1, lo, hi, ok };
}
const HR = ['00–03', '03–06', '06–09', '09–12', '12–15', '15–18', '18–21', '21–24'];
function profBars(prof, labels) {
  const ok = prof.filter(Boolean); if (!ok.length) return '<div class="hint">Not enough scans yet.</div>';
  const ms = ok.map(p => p.m), mn = Math.min(...ms), mx = Math.max(...ms);
  return `<div style="display:grid;grid-template-columns:repeat(${labels.length},minmax(0,1fr));gap:4px;align-items:end;height:90px">${prof.map((p, j) => { if (!p) return `<div class="hint" style="text-align:center">–<br>${labels[j]}</div>`; const h = mx > mn ? 18 + (p.m - mn) / (mx - mn) * 50 : 40; const col = p.m === mn ? C.green : p.m === mx ? C.red : C.bdl; return `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px"><span class="${p.m === mn ? 'g' : p.m === mx ? 'r' : 'mu'}">${pct(p.m - 1, 1)}</span><i style="width:70%;height:${h}px;background:${col}"></i><span class="s">${labels[j]}</span></div>`; }).join('')}</div>`;
}
function analysisView(a) {
  const wd = bestWorst(a.wd, WDN), hr = bestWorst(a.hr, HR);
  const ok = a.items.filter(i => !i.few);
  const rising = ok.filter(i => i.slope > .03 && i.r2 > .2), falling = ok.filter(i => i.slope < -.03 && i.r2 > .2);
  const avgSlope = ok.length ? ok.reduce((s, i) => s + i.slope, 0) / ok.length : 0;
  const lines = [];
  const one = a.items.length === 1, it = a.items[0];
  if (one && it.few) lines.push(`Only ${it.days} scan day${it.days === 1 ? '' : 's'} for this item so far: not enough for a 30-day trend.`);
  else if (one) {
    const tr = it.r2 < .2 || Math.abs(it.slope) < .02 ? 'flat' : it.slope > 0 ? 'rising' : 'falling';
    const noisy = tr === 'flat' && Math.abs(it.slope) >= .02;
    lines.push(`${noisy ? `No clear trend over the last 30 days: prices drift ${pct(it.slope, 1)} a week but swing too much for that to mean much.` : `This item is <b class="${tr === 'rising' ? 'g' : tr === 'falling' ? 'r' : 's'}">${tr}</b> over the last 30 days (${pct(it.slope, 1)} a week).`} Now ${money(it.cur)}, ${pct(it.vsMean)} against its 30-day average.`);
    lines.push(it.cur <= it.p25 ? `Now is in the <b class="g">BUY zone</b>: at or under its usual low (${money(it.p25)} – ${money(it.p75)}).` : it.cur >= it.p75 ? `Now is in the <b class="r">SELL zone</b>: at or over its usual high (${money(it.p25)} – ${money(it.p75)}).` : `Now sits inside its usual range (${money(it.p25)} – ${money(it.p75)}): no strong buy or sell signal.`);
  } else lines.push(`Across ${ok.length} item${ok.length === 1 ? '' : 's'} the group is ${Math.abs(avgSlope) < .02 ? 'flat' : avgSlope > 0 ? 'rising' : 'falling'} over the last 30 days (${pct(avgSlope, 1)} a week on average).`);
  if (one && it.few) { /* nothing more to say */ } else if (wd) lines.push(`Cheapest day to buy: <b class="g">${wd.buy}</b>, prices run ${pct(wd.lo.m - 1, 1)} against ${one ? 'its' : 'their'} week. Dearest day to sell: <b class="r">${wd.sell}</b> (${pct(wd.hi.m - 1, 1)}). That is a ${pct(wd.spread, 1)} swing.`);
  if (hr) lines.push(`By time of day (your last 7 days of scans): lowest prices <b class="g">${hr.buy}</b>, highest <b class="r">${hr.sell}</b>, local time.`);
  if (!wd && !hr) lines.push('Not enough scan days yet to find a weekday or time-of-day pattern.');
  const rows = a.items.map(i => {
    if (i.few) return `<tr><td>${qname(i.n, i.q, i.id ?? i.key)}</td><td colspan="7" class="hint">only ${i.days} scan day${i.days === 1 ? '' : 's'}: not enough to analyze</td></tr>`;
    const iw = bestWorst(i.wd, WDN), ih = bestWorst(i.hr, HR);
    const call = i.cur <= i.p25 ? ['BUY zone', 'g'] : i.cur >= i.p75 ? ['SELL zone', 'r'] : ['middle', 's'];
    const tr = i.r2 < .2 || Math.abs(i.slope) < .02 ? ['flat', 's'] : i.slope > 0 ? ['rising', 'g'] : ['falling', 'r'];
    return `<tr class="row" data-key="${esc(i.key)}"><td>${qname(i.n, i.q, i.id ?? i.key)}</td><td class="${tr[1]}">${tr[0]} ${pct(i.slope, 1)}/wk</td><td class="n">${money(i.cur)}</td><td class="n ${cls(-i.vsMean)}">${pct(i.vsMean)}</td><td class="n s">${money(i.p25)} – ${money(i.p75)}</td><td class="${call[1]}">${call[0]}</td><td class="s">${iw ? `buy <b class="g">${iw.buy}</b> · sell <b class="r">${iw.sell}</b>` : '–'}</td><td class="s">${ih ? `buy <b class="g">${ih.buy}</b> · sell <b class="r">${ih.sell}</b>` : '–'}</td></tr>`;
  }).join('');
  return `<div class="card"><div class="ct">Trend analysis <span class="m">from your own scans · patterns are history, not a promise</span></div>
    ${lines.map(l => `<div>${l}</div>`).join('')}
    ${!one && (rising.length || falling.length) ? `<div class="hint">${rising.length ? 'Rising: ' + rising.map(i => esc(i.n)).join(', ') + '. ' : ''}${falling.length ? 'Falling: ' + falling.map(i => esc(i.n)).join(', ') + '.' : ''}</div>` : ''}
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin:6px 0"><div><div class="lbl">Price by weekday, vs ${one ? 'its' : "each item's"} own week</div>${profBars(a.wd, WDN)}</div><div><div class="lbl">Price by time of day, last 7 days</div>${profBars(a.hr, HR.map(h => h.slice(0, 2) + 'h'))}</div></div>
    ${one ? '' : `<div class="scroll"><table><tr><th>Item</th><th>30-day trend</th><th class="n">Now</th><th class="n">vs 30d avg</th><th class="n">Usual range</th><th>Now is</th><th>Best weekday</th><th>Best time</th></tr>${rows}</table></div>`}
    <div class="hint">Usual range is the middle half of the last 30 daily lows. BUY zone: now at or under the low end. SELL zone: at or over the high end.</div></div>`;
}

// ===== Crafting, Settings, Help =============================================
// ===== Tradeskills ===========================================================
// Recipe lists ship with the app (tradeskills-seed.json.gz, read from
// wowforevertalents.com) and the standalone app re-checks that site once a
// week. Prices come from your own Midas scans.
const SKILLS = [
  ['Professions', [[171, 'Alchemy', 'trade_alchemy'], [164, 'Blacksmithing', 'trade_blacksmithing'], [333, 'Enchanting', 'trade_engraving'], [202, 'Engineering', 'trade_engineering'], [165, 'Leatherworking', 'inv_misc_armorkit_17'], [197, 'Tailoring', 'trade_tailoring']]],
  ['Gathering', [[182, 'Herbalism', 'spell_nature_naturetouchgrow'], [186, 'Mining', 'trade_mining'], [393, 'Skinning', 'inv_misc_pelt_wolf_01']]],
  ['Secondary', [[185, 'Cooking', 'inv_misc_food_15'], [129, 'First Aid', 'spell_holy_sealofsacrifice'], [356, 'Fishing', 'trade_fishing']]],
];
const SKILL = new Map(SKILLS.flatMap(([g, l]) => l.map(([id, n, ic]) => [id, { id, n, ic, g }])));
// reagents sold by vendors: their vendor price counts when it beats the AH
const VENDOR = new Set([3371, 3372, 8925, 18256, 2320, 2321, 4291, 8343, 14341, 2324, 2325, 2604, 2605, 4340, 4341, 4342, 6260, 6261, 10290, 2880, 3466, 2678, 2692, 3713, 159, 1179, 2596, 4289, 6217, 4399, 4400, 3857, 10647, 10648, 4470, 6530, 18567, 17194, 17196, 2665, 1179, 4536, 30817]);
const TSWEEK = 7 * 864e5;
// read a JSON value that starts at or after i, minding strings
function jsonAt(t, i) {
  while (i < t.length && t[i] !== '[' && t[i] !== '{') i++;
  const s = i; let d = 0, q = false;
  for (; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '\\') i++; else if (c === '"') q = false; continue; }
    if (c === '"') q = true; else if (c === '[' || c === '{') d++; else if (c === ']' || c === '}') { if (--d === 0) break; }
  }
  const src = t.slice(s, i + 1);
  try { return JSON.parse(src); } catch { return JSON.parse(quoteKeys(src)); }
}
// Wowhead mixes in a few unquoted keys (popularity: 601): quote them
function quoteKeys(src) {
  let o = '', q = false, last = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { o += c; if (c === '\\') { o += src[++i]; } else if (c === '"') q = false; continue; }
    if (c === '"') { q = true; o += c; last = c; continue; }
    if (/[A-Za-z_$]/.test(c) && (last === '{' || last === ',')) {
      let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++;
      let k = j; while (/\s/.test(src[k])) k++;
      if (src[k] === ':') { o += '"' + src.slice(i, j) + '"'; i = j - 1; last = '"'; continue; }
    }
    o += c; if (!/\s/.test(c)) last = c;
  }
  return o;
}
function lvData(t, id) {
  const m = new RegExp(`new Listview\\(\\{[\\s\\S]{0,200}?id:\\s*['"]${id}['"]`).exec(t); if (!m) return [];
  const k = t.indexOf('data:', m.index); if (k < 0 || k - m.index > 3000) return [];
  try { return jsonAt(t, k + 5); } catch { return []; }
}
function gatherer(t, type) {
  const out = {}; const re = new RegExp(`WH\\.Gatherer\\.addData\\(${type},\\s*\\d+,\\s*`, 'g'); let m;
  while ((m = re.exec(t))) { try { Object.assign(out, jsonAt(t, m.index + m[0].length)); } catch {} }
  return out;
}
const TSD = new Map();
// All recipe lists live in one gzip file in the save folder, so they are
// read from Wowhead once, then only re-checked once a week in the background.
const TSS = { state: 'idle', i: 0, n: 0, changed: [], checked: store.get('tsChecked', 0) };
async function tsSave() {
  const body = JSON.stringify({ v: 1, skills: Object.fromEntries(TSD) });
  if (!hasFs() || typeof CompressionStream === 'undefined') { try { for (const [k, v] of TSD) store.set('tsd.' + k, v); } catch {} return; }
  const gz = new Uint8Array(await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  try { await dataWrite('tradeskills.json.gz', gz); } catch {}
}
// the recipe snapshot that ships with the app, so nobody waits on a first download
let SEED = {}, TSREADY = false;
async function tsSeed() {
  try {
    let r = await fetch('tradeskills-seed.json.gz').catch(() => null);
    if (!r?.ok) r = await fetch('tradeskills-seed.json'); // the web version keeps it unzipped
    const buf = await r.arrayBuffer();
    let txt; try { txt = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } catch { txt = new TextDecoder().decode(buf); } // some servers unzip it on the way
    SEED = JSON.parse(txt).skills || {};
  } catch { SEED = {}; }
}
async function tsBoot() {
  await tsSeed();
  if (!NET()) { for (const [k, v] of Object.entries(SEED)) if (SKILL.has(+k)) tsKeep(+k, v); TSREADY = true; if (S.tab === 'crafting' || SPLIT()) render(); return; }
  try {
    const raw = await dataRead('tradeskills.json.gz');
    const txt = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    for (const [k, v] of Object.entries(JSON.parse(txt).skills || {})) tsKeep(+k, v);
  } catch {}
  for (const sid of SKILL.keys()) if (!TSD.has(sid)) { const c = store.get('tsd.' + sid, null); if (c && (c.src === 'wowforevertalents.com' || !WFT[sid])) tsKeep(sid, c); }
  for (const [sid, v] of TSD) if (!SKILL.has(sid) || (WFT[sid] && v.src !== 'wowforevertalents.com')) TSD.delete(sid); // older Wowhead copies: re-read
  let add = false;
  for (const [k, v] of Object.entries(SEED)) { const sid = +k; if (!SKILL.has(sid)) continue; const mine = TSD.get(sid);
    if (!mine) { tsKeep(sid, v); add = true; }
    else if (!mine.gathered?.length && v.gathered?.length) { mine.gathered = v.gathered; for (const id of v.gathered) if (!mine.items[id] && v.items[id]) mine.items[id] = v.items[id]; add = true; } }
  TSREADY = true;
  if (add) tsSave();
  if (S.tab === 'crafting' || SPLIT()) render();
  setTimeout(tsSync, 15000);
}
// weekly check: one skill at a time, a pause between pages
async function tsSync() {
  const due = [...SKILL.keys()].filter(sid => !TSD.has(sid) || Date.now() - TSD.get(sid).ts >= TSWEEK);
  if (!due.length || TSS.state === 'busy' || Date.now() < store.get('tsWait2', 0)) return;
  Object.assign(TSS, { state: 'busy', i: 0, n: due.length, changed: [] }); tsStatus();
  for (const sid of due) {
    const old = TSD.get(sid);
    try { const v = await tsLoad(sid, true); if (old) { const d = tsDiff(old, v); if (d) TSS.changed.push(SKILL.get(sid).n + ' ' + d); } }
    catch (e) { if (WFT[sid] && /\b(202|403|429|503)\b|no answer/.test(e.message || '')) { store.set('tsWait2', Date.now() + 864e5); TSS.blocked = true; break; } }
    TSS.i++; tsStatus(); await new Promise(r => setTimeout(r, 4000));
  }
  TSS.state = 'idle'; TSS.checked = Date.now(); store.set('tsChecked', TSS.checked); await tsSave(); tsStatus();
}
function tsDiff(a, b) {
  const sig = r => JSON.stringify([r.cr, r.at, r.rg]);
  const A = new Map(a.recipes.map(r => [r.id, sig(r)])), B = new Map(b.recipes.map(r => [r.id, sig(r)]));
  let add = 0, rem = 0, ch = 0; for (const [k, v] of B) { if (!A.has(k)) add++; else if (A.get(k) !== v) ch++; } for (const k of A.keys()) if (!B.has(k)) rem++;
  return add + rem + ch ? [add && add + ' new', ch && ch + ' changed', rem && rem + ' removed'].filter(Boolean).join(', ') : '';
}
function tsStatus() { const el = $('#tsstat'); if (el) el.innerHTML = tsStatusText(); }
function tsStatusText() {
  if (TSS.state === 'busy') return `<span class="a">checking for recipe changes ${TSS.i}/${TSS.n}…</span>`;
  if (Date.now() < store.get('tsWait2', 0)) return '<span class="mu">the recipe site is turning requests away for now: trying again tomorrow</span>';
  const last = Math.max(TSS.checked || 0, ...[...TSD.values()].map(v => v.ts || 0));
  return (TSS.changed.length ? `<span class="g">updated: ${esc(TSS.changed.join(' · '))}</span> · ` : '') + (last ? `recipes checked ${fdate(last)} · next check ${fdate(last + TSWEEK)}` : '');
}
// Recipes: wowforevertalents.com, read from the Forever game client (its
// robots.txt allows these pages). Gathered lists ship with the app.
const WFT = { 171: 'alchemy', 164: 'blacksmithing', 333: 'enchanting', 202: 'engineering', 165: 'leatherworking', 197: 'tailoring', 182: 'herbalism', 186: 'mining', 393: 'skinning', 185: 'cooking', 129: 'first-aid', 356: 'fishing' };
const WFTB = 'https://wowforevertalents.com/professions/';
const pause = ms => new Promise(r => setTimeout(r, ms));
const qOf = c => { const m = /\bq(\d)\b/.exec(c || ''); return m ? +m[1] : 1; };
const icOf = el => (/icons\/\w+\/([^./]+)\.jpg/.exec(el?.getAttribute('src') || '') || [])[1] || '';
const ICX = new Map(); // icon names from recipe data
function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function wftRows(doc, items, out, seen) {
  for (const li of doc.querySelectorAll('li.pw-row[data-r]')) {
    const id = +li.dataset.r, rd = li.querySelector('.rd');
    if (seen.has(id) || !rd || li.dataset.status === 'removed') continue; seen.add(id);
    const href = li.querySelector('.pw-row-btn')?.getAttribute('href') || '';
    const im = /item=(\d+)/.exec(href);
    const name = (li.querySelector('.pw-row-name')?.firstChild?.textContent || '').trim();
    const mk = /Makes\s*(\d+)(?:\s*[–-]\s*(\d+))?/.exec(rd.querySelector('.rd-sub')?.textContent || '');
    let cr = null;
    if (im) { cr = [+im[1], mk ? +mk[1] : 1, mk ? +(mk[2] || mk[1]) : 1]; if (!items[im[1]]) items[im[1]] = [name, qOf(rd.querySelector('.rd-name')?.className), icOf(li.querySelector('img')), 0]; }
    const rg = [];
    for (const r of rd.querySelectorAll('.rd-reagents li')) {
      const m = /item=(\d+)/.exec(r.querySelector('a')?.getAttribute('href') || ''); if (!m) continue;
      rg.push([+m[1], +(r.querySelector('.rd-count')?.textContent || 1) || 1]);
      if (!items[m[1]]) items[m[1]] = [(r.querySelector('.rd-reagent-name')?.textContent || '').trim(), qOf(r.className), icOf(r.querySelector('img')), 0];
    }
    const hd = (li.closest('section')?.querySelector('h2,h3')?.textContent || '').replace(/\s*\d+\s*$/, '').trim();
    const n = k => +li.dataset[k] || null, L = n('learn'), Y = n('yellow');
    out.push({ id, n: name, cr, at: L ?? Y, col: [L || Y, Y, n('green'), n('grey')], rg, nw: li.dataset.status === 'new', chg: li.dataset.status === 'changed', hd, how: li.dataset.src || '' });
  }
}
const parse = t => new DOMParser().parseFromString(t, 'text/html');
function tsKeep(sid, v) { for (const [id, it] of Object.entries(v.items)) if (it[2]) ICX.set(+id, it[2]); TSD.set(sid, v); }
async function tsLoad(sid, force) {
  if (!force && TSD.has(sid)) return TSD.get(sid);
  const sk = SKILL.get(sid), old = TSD.get(sid);
  let v;
  if (WFT[sid]) {
    const idx = parse(await netGet(WFTB + WFT[sid] + '/'));
    const sig = hashStr([...idx.querySelectorAll('li.pw-row[data-r]')].map(li => [li.dataset.r, li.dataset.status, li.dataset.learn, li.dataset.yellow, li.dataset.green, li.dataset.grey].join(':')).join('|'));
    // the index alone doesn't show reagent amounts, so the weekly check reads every heading page too
    const heads = [...new Set([...idx.querySelectorAll('a')].filter(a => /in full/.test(a.textContent)).map(a => new URL(a.getAttribute('href'), WFTB).pathname))];
    const items = {}, recipes = [], seen = new Set();
    if (!heads.length) wftRows(idx, items, recipes, seen);
    for (const h of heads) { await pause(1500); wftRows(parse(await netGet('https://wowforevertalents.com' + h)), items, recipes, seen); }
    if (!recipes.length) throw new Error('no recipes found on wowforevertalents.com');
    // gathered lists ship with the app: carry them over
    const gs = old?.gathered?.length ? old : SEED[sid] || {}, gathered = gs.gathered || [];
    for (const id of gathered) if (!items[id] && gs.items?.[id]) items[id] = gs.items[id];
    v = { ts: Date.now(), sig, src: 'wowforevertalents.com', recipes, items, gathered, extra: [], icon: sk.ic };
  } else throw new Error('no recipe source for this skill');
  tsKeep(sid, v); if (!force) tsSave(); return v;
}
let BYID = null, BYID_R = null;
function itemById(id) {
  if (BYID_R !== S.R) { BYID = new Map(); BYID_R = S.R; for (const i of S.R?.items || []) { const n = i.id ?? +((/^(\d+)$/.exec(i.k) || [])[1]); if (n && (!BYID.has(n) || i.k === String(n))) BYID.set(n, i); } }
  return BYID.get(+id);
}
const ahPrice = (i, basis) => !i ? null : basis === 'fair' ? (i.fair || (i.listed ? i.cur : null)) : (i.listed ? i.cur : null) || i.fair || null;
function unitCost(id, d, basis) {
  const i = itemById(id), ah = ahPrice(i, basis), v = VENDOR.has(+id) ? d.items[id]?.[3] : 0;
  if (v && (!ah || v < ah)) return [v, 'vendor'];
  return ah ? [ah, 'ah'] : [null, 'none'];
}
function sellThrough(id) {
  const tr = (S.R?.trades || []).filter(x => idOfKey(x.k) === +id); const s = tr.filter(x => x.kind === 'sold').length, r = tr.filter(x => x.kind === 'returned' || x.kind === 'expired').length;
  return s + r ? s / (s + r) : null;
}
const idOfKey = k => { const m = /^(?:g:|gr:|p:)?(\d+)/.exec(String(k ?? '')); return m ? +m[1] : null; };
function costOf(r, d, basis) {
  let c = 0, miss = 0, vend = 0;
  for (const [id, n] of r.rg) { const [u, src] = unitCost(id, d, basis); if (u == null) miss++; else { c += u * n; if (src === 'vendor') vend++; } }
  const out = r.cr ? itemById(r.cr[0]) : null, qty = r.cr ? (r.cr[1] + r.cr[2]) / 2 : 0;
  const sell = r.cr ? ahPrice(out, basis) : null;
  const profit = sell != null && !miss ? sell * qty * .95 - c : null;
  return { cost: miss ? null : c, miss, sell, qty, profit, margin: profit != null && c ? profit / c : null, out };
}
const DE = {2:[[5,15,[[10940,0.8,1,2],[10938,0.2,1,2]]],[16,20,[[10940,0.75,2,3],[10939,0.2,1,2],[10978,0.05,1,1]]],[21,25,[[10940,0.75,4,6],[10998,0.15,1,2],[10978,0.1,1,1]]],[26,30,[[11083,0.75,1,2],[11082,0.2,1,2],[11084,0.05,1,1]]],[31,35,[[11083,0.75,2,5],[11134,0.2,1,2],[11138,0.05,1,1]]],[36,40,[[11137,0.75,1,2],[11135,0.2,1,2],[11139,0.05,1,1]]],[41,45,[[11137,0.75,2,5],[11174,0.2,1,2],[11177,0.05,1,1]]],[46,50,[[11176,0.75,1,2],[11175,0.2,1,2],[11178,0.05,1,1]]],[51,55,[[11176,0.75,2,5],[16202,0.2,1,2],[14343,0.05,1,1]]],[56,60,[[16204,0.75,1,2],[16203,0.2,1,2],[14344,0.05,1,1]]],[61,65,[[16204,0.75,2,5],[16203,0.2,2,3],[14344,0.05,1,1]]],[66,79,[[22445,0.75,1,3],[22447,0.22,1,3],[22448,0.03,1,1]]],[80,99,[[22445,0.75,2,3],[22447,0.22,2,3],[22448,0.03,1,1]]],[100,120,[[22445,0.75,2,5],[22446,0.22,1,2],[22449,0.03,1,1]]]],3:[[1,25,[[10978,1.0,1,1]]],[26,30,[[11084,1.0,1,1]]],[31,35,[[11138,1.0,1,1]]],[36,40,[[11139,1.0,1,1]]],[41,45,[[11177,1.0,1,1]]],[46,50,[[11178,1.0,1,1]]],[51,55,[[14343,1.0,1,1]]],[56,65,[[14344,0.995,1,1],[20725,0.005,1,1]]],[66,99,[[22448,0.995,1,1],[22450,0.005,1,1]]],[100,164,[[22449,0.995,1,1],[22450,0.005,1,1]]]],4:[[40,45,[[11177,1.0,2,4]]],[46,50,[[11178,1.0,2,4]]],[51,55,[[14343,1.0,2,4]]],[56,60,[[20725,1.0,1,1]]],[61,94,[[20725,1.0,1,2]]],[95,164,[[22450,1.0,1,2]]]]};
const DEN = {10938:["Lesser Magic Essence",2,"inv_enchant_essencemagicsmall"],10939:["Greater Magic Essence",2,"inv_enchant_essencemagiclarge"],10940:["Strange Dust",1,"inv_enchant_duststrange"],10978:["Small Glimmering Shard",3,"inv_enchant_shardglimmeringsmall"],10998:["Lesser Astral Essence",2,"inv_enchant_essenceastralsmall"],11082:["Greater Astral Essence",2,"inv_enchant_essenceastrallarge"],11083:["Soul Dust",1,"inv_enchant_dustsoul"],11084:["Large Glimmering Shard",3,"inv_enchant_shardglimmeringlarge"],11134:["Lesser Mystic Essence",2,"inv_enchant_essencemysticalsmall"],11135:["Greater Mystic Essence",2,"inv_enchant_essencemysticallarge"],11137:["Vision Dust",1,"inv_enchant_dustvision"],11138:["Small Glowing Shard",3,"inv_enchant_shardglowingsmall"],11139:["Large Glowing Shard",3,"inv_enchant_shardglowinglarge"],11174:["Lesser Nether Essence",2,"inv_enchant_essencenethersmall"],11175:["Greater Nether Essence",2,"inv_enchant_essencenetherlarge"],11176:["Dream Dust",1,"inv_enchant_dustdream"],11177:["Small Radiant Shard",3,"inv_enchant_shardradientsmall"],11178:["Large Radiant Shard",3,"inv_enchant_shardradientlarge"],14343:["Small Brilliant Shard",3,"inv_enchant_shardbrilliantsmall"],14344:["Large Brilliant Shard",3,"inv_enchant_shardbrilliantlarge"],16202:["Lesser Eternal Essence",2,"inv_enchant_essenceeternalsmall"],16203:["Greater Eternal Essence",2,"inv_enchant_essenceeternallarge"],16204:["Illusion Dust",1,"inv_enchant_dustillusion"],20725:["Nexus Crystal",4,"inv_enchant_shardnexuslarge"],22445:["Arcane Dust",1,"inv_enchant_dustarcane"],22446:["Greater Planar Essence",2,"inv_enchant_essencearcanelarge"],22447:["Lesser Planar Essence",2,"inv_enchant_essencearcanesmall"],22448:["Small Prismatic Shard",3,"inv_enchant_shardprismaticsmall"],22449:["Large Prismatic Shard",3,"inv_enchant_shardprismaticlarge"],22450:["Void Crystal",4,"inv_enchant_voidcrystal"]};
// ===== Disenchanting =========================================================
// The same table Midas 1.4.4 uses (Crafting.lua, by Rebo, MIT): quality -> bands
// of item level -> results { id, chance, min, max }. Odds are community-measured
// and approximate. Uncommon weapons swap the dust and essence odds.
let GEAR = null;
function gearOf(id) {
  if (!GEAR && ITEMS) { GEAR = new Map(); for (const r of ITEMS.rows.split(';')) { const p = r.split(','); if (p.length > 6) GEAR.set(parseInt(p[0], 36), { q: +p[1], w: /^Weapon/.test(ITEMS.cats[parseInt(p[2], 36)] || ''), ilvl: parseInt(p[5], 36), sell: parseInt(p[6], 36) || 0 }); } }
  return GEAR ? GEAR.get(+id) : null;
}
const deBand = (q, l) => (DE[q] || []).find(b => l >= b[0] && l <= b[1]) || null;
const deName = id => itemById(id)?.n || DEN[id]?.[0] || 'Item #' + id;
const deQ = id => DEN[id] ? DEN[id][1] : 1;
// what one item disenchants into, and whether to disenchant, sell or vendor it; null when it can't be disenchanted
function deInfo(id) {
  const g = gearOf(id); if (!g || g.q < 2 || g.q > 4) return null; const b = deBand(g.q, g.ilvl); if (!b) return null;
  const swap = g.w && g.q === 2 && b[2].length >= 2;
  const res = { results: [], now: 0, fair: 0, complete: true, vendor: g.sell, q: g.q, ilvl: g.ilvl, weapon: g.w };
  b[2].forEach((r, j) => {
    const chance = swap && j < 2 ? b[2][1 - j][1] : r[1], it = itemById(r[0]), now = ahPrice(it, 'cur'), fair = ahPrice(it, 'fair'), avg = (r[2] + r[3]) / 2;
    res.results.push({ id: r[0], chance, lo: r[2], hi: r[3], now, fair, it });
    if (now && fair) { res.now += chance * avg * now; res.fair += chance * avg * fair; } else res.complete = false;
  });
  res.results.sort((a, b) => b.chance - a.chance);
  // the player's Disenchant bonus from Midas counts for uncommon gear only; the result rows keep the plain counts, as in Midas
  res.bonus = g.q === 2 ? S.info?.deBonus || 0 : 0;
  if (res.bonus) { res.now *= 1 + res.bonus / 100; res.fair *= 1 + res.bonus / 100; }
  const me = itemById(id); res.buy = me?.listed ? me.cur : null; res.sellNow = me?.listed ? me.cur * .95 : null; res.sellFair = me?.fair ? me.fair * .95 : null;
  let best = 'vendor', bv = res.vendor;
  if (res.complete && res.now > bv) { best = 'disenchant'; bv = res.now; }
  if (res.sellNow && res.sellNow > bv) best = 'sell';
  res.best = best; return res;
}
// which disenchants yield this material
function deSources(id) {
  const out = []; for (const q of [2, 3, 4]) for (const b of DE[q]) b[2].forEach((r, j) => { if (r[0] === +id) out.push({ q, lo: b[0], hi: b[1], chance: r[1], min: r[2], max: r[3], slot: j }); });
  return out;
}
const QWORD = { 2: 'Uncommon', 3: 'Rare', 4: 'Epic' };
const deOdds = c => (c * 100 < 1 ? (c * 100).toFixed(1) : Math.round(c * 100)) + '%';
const deQty = (a, b) => a === b ? String(a) : a + '–' + b;
const deBon = de => de.bonus ? ` <span class="mu">(+${de.bonus}%)</span>` : '';
const deBest = b => b === 'disenchant' ? 'disenchant it' : b === 'sell' ? 'sell it on the AH' : 'vendor it';
const deMat = id => `<span class="tsi" data-tt="${id}"${itemById(id) ? ` data-key="${esc(itemById(id).k)}"` : ''}>${icon(id)}<span class="q" style="color:${QN[deQ(id)]}">${esc(deName(id))}</span></span>`;
// a few lines at the foot of an item tooltip
function deTip(id) {
  if (!store.get('deTip', true)) return '';
  const de = deInfo(id);
  if (de) return `<div class="wde"><div class="wr"><span>Disenchant${de.complete ? '' : ' <i class="mu">(partial)</i>'}${deBon(de)}</span><span><b class="a">~${money(de.now)}</b> <b class="p">fair ~${money(de.fair)}</b></span></div>${de.results.map(r => `<div class="wr s"><span>${icon(r.id)} <span style="color:${QN[deQ(r.id)]}">${esc(deName(r.id))}</span> <span class="mu">~${deOdds(r.chance)} · ${deQty(r.lo, r.hi)}×</span></span><span>${r.now ? money(r.now) : '–'}</span></div>`).join('')}<div class="hint">Best: ${deBest(de.best)}</div></div>`;
  const src = deSources(id); if (!src.length) return '';
  const lv = src.map(s => s.lo + '–' + s.hi);
  return `<div class="wde"><div class="wr"><span>From disenchanting</span><span class="mu">${[...new Set(src.map(s => QWORD[s.q]))].join(', ')} gear</span></div><div class="hint">Item level ${lv.slice(0, 4).join(', ')}${lv.length > 4 ? ' and more' : ''}</div></div>`;
}
// the card under an item's chart
function deCard(id) {
  const de = deInfo(id);
  if (de) {
    const ch = [['disenchant', 'Disenchant', de.complete ? '~' + money(de.now) : '<span class="mu">no price</span>', de.bonus ? `mats at current prices, +${de.bonus}% bonus` : 'mats at current prices'], ['sell', 'Sell on the AH', de.sellNow ? money(de.sellNow) : '<span class="mu">not listed</span>', 'after the 5% cut'], ['vendor', 'Vendor', de.vendor ? money(de.vendor) : '<span class="mu">–</span>', 'sell price']];
    return `<div class="card decard"><div class="row2"><b>Disenchants into</b><span class="hint">${QWORD[de.q]} ${de.weapon ? 'weapon' : 'armor'} · item level ${de.ilvl} · odds as Midas shows them</span><span class="hint" style="margin-left:auto">fair ~${money(de.fair)}</span></div>
      <div class="deres">${de.results.map(r => `<div class="dei">${deMat(r.id)}<span class="mu">~${deOdds(r.chance)} · ${deQty(r.lo, r.hi)}×</span><span>${r.now ? money(r.now) + ' each' : '<span class="mu">no price</span>'}</span></div>`).join('')}</div>
      <div class="dech">${ch.map(([k, l, v, h]) => `<div class="${de.best === k ? 'on' : ''}"><span class="lbl">${l}${de.best === k ? ' · best' : ''}</span><b>${v}</b><span class="hint">${h}</span></div>`).join('')}</div></div>`;
  }
  const src = deSources(id); if (!src.length) return '';
  return `<div class="card decard"><div class="row2"><b>From disenchanting</b><span class="hint">Gear that breaks down into ${esc(deName(id))}. Uncommon weapons swap the dust and essence odds.</span></div>
    <table class="detab"><tr><th>Gear</th><th class="n">Item level</th><th class="n">Odds</th><th class="n">Count</th></tr>${src.map(s => `<tr><td style="color:${QN[s.q]}">${QWORD[s.q]}</td><td class="n">${s.lo}–${s.hi}</td><td class="n">${deOdds(s.chance)}</td><td class="n">${deQty(s.min, s.max)}</td></tr>`).join('')}</table></div>`;
}
const QN = ['#9d9d9d', 'var(--tx)', '#1eff00', '#0070dd', '#a335ee', '#ff8000', '#e6cc80'];
const SKC = ['#ff8040', '#ffff00', '#40bf40', '#808080'];
function skillBand(col) { if (!col) return ''; return `<span class="skb">${col.map((v, j) => v ? `<i style="color:${SKC[j]}">${v}</i>` : '').join('')}</span>`; }
const BRK = [['Apprentice', 0, 75], ['Journeyman', 75, 150], ['Expert', 150, 225], ['Artisan', 225, 301], ['Beyond Artisan', 301, 1e9]];
function tsItem(id, d, extraCls = '') {
  const it = d.items[id] || []; const ah = itemById(id);
  return `<span class="tsi ${extraCls}" data-tt="${id}"${ah ? ` data-key="${esc(ah.k)}"` : ''}>${icon(id)}<span class="q" style="color:${esc(ah ? qcol(ah.q) : QN[it[1]] || 'var(--tx)')}">${esc(it[0] || ah?.n || '#' + id)}</span></span>`;
}
// ===== Craft from what you have ==============================================
// Bags, bank and mail of this realm's characters, as Midas last saw them,
// against every recipe: what you can make right now, and what you're one or two reagents short of.
const HAVE = -1;
function haveInv() {
  const chars = (S.R?.chars || []).filter(c => !c.dead && c.inv && Object.keys(c.inv).length), who = S.tsWho || '';
  const inv = {}; let known = null;
  for (const c of chars) { if (who && c.key !== who) continue; for (const id in c.inv) inv[id] = (inv[id] || 0) + c.inv[id]; if (c.known) { known = known || { items: new Set(), ench: new Set() }; c.known.items.forEach(x => known.items.add(x)); c.known.ench.forEach(x => known.ench.add(x)); } }
  return { chars, inv, known };
}
// where a reagent is: "Bleef · bank 6, bags 2", one entry per character that holds it
function whereOf(id, chars) {
  const out = []; for (const c of chars) { const parts = ['bags', 'bank', 'mail'].map(b => [b, +(c.loc?.[b]?.[id] || 0)]).filter(x => x[1]); if (parts.length) out.push({ name: c.name, parts }); }
  return out;
}
function tsFilters() {
  const g = k => S[k] ?? store.get(k, '');
  return { p: parseMoney(g('tsfp')), m: parseFloat(g('tsfm')), c: parseMoney(g('tsfc')), raw: { p: g('tsfp'), m: g('tsfm'), c: g('tsfc') } };
}
const tsFilterOk = (c, f) => (f.p == null || (c.profit != null && c.profit >= f.p)) && (isNaN(f.m) || (c.margin != null && c.margin * 100 >= f.m)) && (f.c == null || (c.cost != null && c.cost <= f.c));
function tsFilterBar() {
  const f = tsFilters().raw, on = f.p || f.m || f.c;
  return `<div class="row2 tsfil"><span class="lbl">Show only</span><label>profit at least <input class="in" id="tsfp" placeholder="e.g. 10g" value="${esc(f.p)}"></label><label>margin at least <input class="in" id="tsfm" placeholder="e.g. 20" value="${esc(f.m)}"> %</label><label>costs at most <input class="in" id="tsfc" placeholder="e.g. 50s" value="${esc(f.c)}"></label>${on ? '<button class="lnk hint" data-act="tsfclear">clear</button>' : ''}</div>`;
}
function haveRows(inv, known, mode, basis, q) {
  const vend = store.get('tsVend', true), onlyKnown = known && store.get('tsKnown', true), rows = [];
  for (const [sid, d] of TSD) {
    if (!SKILL.has(sid)) continue;
    const isKnown = r => (r.cr && known.items.has(r.cr[0])) || known.ench.has(r.id);
    // a profession whose window Midas never read has no known recipes: show all of it
    const kOn = onlyKnown && d.recipes.some(isKnown);
    for (const r of d.recipes) {
      if (!r.rg.length) continue;
      if (kOn && !isKnown(r)) continue;
      let n = Infinity, any = false; const miss = [];
      for (const [id, need] of r.rg) {
        const h = inv[id] || 0;
        if (vend && VENDOR.has(+id)) continue; // bought from a vendor as you craft
        if (h) any = true; n = Math.min(n, Math.floor(h / need)); if (h < need) miss.push([id, need - h]);
      }
      if (!any || n === Infinity) continue;
      if (mode === 'now' ? n < 1 : (n >= 1 || miss.length > 2)) continue;
      const nm = (r.cr ? d.items[r.cr[0]]?.[0] || itemById(r.cr[0])?.n : '') || r.n || '';
      if (q && !nm.toLowerCase().includes(q) && !r.rg.some(([id]) => (d.items[id]?.[0] || itemById(id)?.n || '').toLowerCase().includes(q))) continue;
      const c = costOf(r, d, basis);
      rows.push({ sid, d, r, n, miss, c, tot: c.profit != null ? c.profit * n : null });
    }
  }
  return rows;
}
function vHave() {
  if (!S.R) return '<div class="empty">Load your Midas.lua first.</div>';
  const { chars, inv, known } = haveInv(), mode = S.tsHaveMode === 'near' ? 'near' : 'now', basis = S.tsBasis === 'fair' ? 'fair' : 'cur', q = (S.tsQ || '').toLowerCase(), f = tsFilters();
  const vend = store.get('tsVend', true), kn = known && store.get('tsKnown', true);
  if (!chars.length) return `<div class="empty" style="max-width:560px;margin:30px auto">Midas hasn't saved any bags yet. Log in on a character and open your bags (and the bank once), then /reload.</div>`;
  const now = haveRows(inv, known, 'now', basis, q).filter(x => tsFilterOk(x.c, f)), near = haveRows(inv, known, 'near', basis, q).filter(x => tsFilterOk(x.c, f));
  const rows = mode === 'now' ? now.sort((a, b) => (b.tot ?? -1e15) - (a.tot ?? -1e15) || b.n - a.n) : near.sort((a, b) => a.miss.length - b.miss.length || (b.c.profit ?? -1e15) - (a.c.profit ?? -1e15));
  const ago = t => t ? fdate(t * 1000) : 'never';
  const bar = `<div class="row2 tshead"><span class="tsn">🎒 What can I craft?</span>
    <select class="in np" id="tswho" style="max-width:220px;background-image:none;padding-left:8px"><option value="">All characters</option>${chars.map(c => `<option value="${esc(c.key)}"${S.tsWho === c.key ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <span class="seg"><button data-tshm="now" class="${mode === 'now' ? 'on' : ''}">Can make now <b>${now.length}</b></button><button data-tshm="near" class="${mode === 'near' ? 'on' : ''}">Almost <b>${near.length}</b></button></span>
    <span class="seg" title="Price used for items"><button data-tsb="cur" class="${basis !== 'fair' ? 'on' : ''}">Current</button><button data-tsb="fair" class="${basis === 'fair' ? 'on' : ''}">Fair</button></span>
    <input class="in" id="tsq" placeholder="Filter…" value="${esc(S.tsQ || '')}" style="width:150px">
    <button class="chk${vend ? ' on' : ''}" data-tsopt="tsVend" title="Thread, vials, flux and other vendor reagents are bought as you craft">Vendor reagents count as owned</button>${known ? `<button class="chk${kn ? ' on' : ''}" data-tsopt="tsKnown" title="Recipes Midas saw in your profession windows. Professions it hasn't seen yet show every recipe.">Only recipes I know</button>` : ''}<button class="chk${store.get('tsWhere', true) ? ' on' : ''}" data-tsopt="tsWhere" title="Which character holds each reagent, and in bags, bank or mail">Show where items are</button></div>`;
  const who = S.tsWho ? chars.filter(c => c.key === S.tsWho) : chars;
  const info = `<div class="hint" style="margin:-2px 0 6px">From bags, bank and mail as Midas last saw them: ${who.map(c => `${esc(c.name)} ${ago(c.invTs)}${c.bank ? '' : ' (bank not seen yet)'}`).join(' · ')}. Profit = sale price × amount made − 5% AH cut − what your reagents would fetch on the AH.${known ? '' : ' Recipes your characters know show up after Midas 1.4.4 or newer reads your profession windows; until then every recipe counts.'}</div>`;
  const showWhere = store.get('tsWhere', true);
  const chip = (d, id, need) => { const h = inv[id] || 0, isV = vend && VENDOR.has(+id), v = isV && !h, w = whereOf(id, who), wt = w.map(x => `${x.name}: ${x.parts.map(([b, k]) => `${k} in ${b}`).join(', ')}`).join('\n');
    return `<span class="chip${!isV && h < need ? ' short' : ''}"${wt ? ` title="${esc(wt)}"` : ''}>${tsItem(id, d)}<b>${v ? 'vendor' : `${h.toLocaleString('en-US')}/${need}`}</b>${showWhere && w.length ? `<span class="wh">${w.map(x => `<i>${esc(x.name)}</i> ${x.parts.map(([b, k]) => `${b} ${k.toLocaleString('en-US')}`).join(', ')}`).join(' · ')}</span>` : ''}</span>`; };
  const body = rows.length ? `<div class="card"><table><tr><th>Profession</th><th>Makes</th><th class="n">${mode === 'now' ? 'You can make' : 'Short of'}</th><th>Reagents (you have / one craft needs)</th><th class="n">Profit each</th>${mode === 'now' ? '<th class="n">Profit for all</th>' : ''}</tr>${rows.slice(0, 400).map(({ sid, d, r, n, miss, c, tot }) => `<tr class="row"${c.out ? ` data-key="${esc(c.out.k)}"` : ''}><td class="s"><button class="lnk" data-ts="${sid}">${esc(SKILL.get(sid).n)}</button></td><td>${r.cr ? tsItem(r.cr[0], d) + (r.cr[2] > 1 ? ` <span class="mu">×${r.cr[1] === r.cr[2] ? r.cr[1] : r.cr[1] + '–' + r.cr[2]}</span>` : '') : `<span class="q">${esc(r.n)}</span>`}</td><td class="n">${mode === 'now' ? `<b>×${n.toLocaleString('en-US')}</b>` : miss.map(([id, k]) => `<span class="r">${k}× ${esc(d.items[id]?.[0] || itemById(id)?.n || '#' + id)}</span>`).join('<br>')}</td><td class="hvr"><div class="tsrg">${r.rg.map(([id, need]) => chip(d, id, need)).join('')}</div></td><td class="n ${c.profit == null ? 'mu' : c.profit >= 0 ? 'g' : 'r'}">${c.profit == null ? '–' : (c.profit >= 0 ? '+' : '') + money(c.profit)}</td>${mode === 'now' ? `<td class="n ${tot == null ? 'mu' : tot >= 0 ? 'g' : 'r'}">${tot == null ? '–' : (tot >= 0 ? '+' : '') + money(tot)}</td>` : ''}</tr>`).join('')}</table>${rows.length > 400 ? `<div class="hint" style="padding:6px">Showing 400 of ${rows.length}. Use the filter to narrow it down.</div>` : ''}</div>`
    : `<div class="empty">${mode === 'now' ? 'Nothing you can craft from what you have' : 'Nothing within two reagents'}${q || f.raw.p || f.raw.m || f.raw.c ? ' with these filters' : ''}.</div>`;
  return bar + info + tsFilterBar() + body;
}
function tsPicker() {
  if (SPLIT()) return `<select class="in np" id="tssel" style="max-width:220px"><option value="">Pick a tradeskill…</option><option value="-1"${S.tsSkill === HAVE ? ' selected' : ''}>🎒 What can I craft?</option>${SKILLS.map(([g, l]) => `<optgroup label="${g}">${l.map(([id, n]) => `<option value="${id}"${S.tsSkill === id ? ' selected' : ''}>${n}</option>`).join('')}</optgroup>`).join('')}</select>`;
  return `<div class="tsstrip"><div class="tsg"><span class="lbl">Your bags</span><div><button class="tsk tshave${S.tsSkill === HAVE ? ' on' : ''}" data-ts="-1" title="What you can craft from your bags, bank and mail"><i>🎒</i><span>What can I craft?</span></button></div></div>${SKILLS.map(([g, l]) => `<div class="tsg"><span class="lbl">${g}</span><div>${l.map(([id, n, ic]) => `<button class="tsk${S.tsSkill === id ? ' on' : ''}" data-ts="${id}" title="${n}">${NET() ? `<img alt="" src="https://wow.zamimg.com/images/wow/icons/medium/${ic}.jpg">` : ''}<span>${n}</span></button>`).join('')}</div></div>`).join('')}</div>`;
}
function vCraft() {
  if (S.tsSkill === HAVE) return `${tsPicker()}${TSREADY ? `<div class="tsbody${S._tsEnter ? ' tsin' : ''}">${vHave()}</div>` : '<div class="tsload"><i></i><i></i><i></i><span>Loading recipe lists…</span></div>'}`;
  const sk = SKILL.get(S.tsSkill);
  const head = sk || SPLIT() ? tsPicker() : '';
  if (!TSREADY) return `${head}<div class="tsload"><i></i><i></i><i></i><span>Loading recipe lists…</span></div>`;
  if (!sk) return `${head}<div class="tsintro"><button class="card tshavebig" data-ts="-1"><i>🎒</i><span><b>What can I craft?</b><span class="hint">Every recipe you can make from your bags, bank and mail right now, with the profit, and which character holds each reagent.</span></span></button>${SKILLS.map(([g, l]) => `<div class="card"><div class="ct">${g}</div><div class="tsbig">${l.map(([id, n, ic]) => `<button data-ts="${id}">${NET() ? `<img alt="" src="https://wow.zamimg.com/images/wow/icons/large/${ic}.jpg">` : ''}<b>${n}</b><span class="hint">${TSD.has(id) ? (TSD.get(id).recipes.length ? TSD.get(id).recipes.length + ' recipes' : TSD.get(id).gathered.length + ' items') : 'not loaded yet'}</span></button>`).join('')}</div></div>`).join('')}</div>`;
  const d = TSD.get(sk.id);
  if (!d && !NET()) return `${head}<div class="empty" style="max-width:560px;margin:30px auto">${esc(sk.n)} isn't in the built-in recipe list.</div>`;
  if (!d && S._tsErr && S._tsErr.sid === sk.id) return `${head}<div class="empty" style="max-width:560px;margin:30px auto">Couldn't read ${esc(sk.n)} recipes (${esc(S._tsErr.msg)}).${/202|403|429/.test(S._tsErr.msg) ? ' The site is turning requests from this PC away for a while, usually after a lot of page loads. Give it an hour or so.' : ''}<br><br><button class="btn" data-tsretry="${sk.id}">Try again</button></div>`;
  if (!d || S._tsLoading === sk.id) {
    if (S._tsLoading !== sk.id) { const P = cur; S._tsLoading = sk.id; tsLoad(sk.id).then(() => { S._tsErr = null; }).catch(e => { S._tsErr = { sid: sk.id, msg: e.message || String(e) }; if (/\b(202|403|429)\b/.test(S._tsErr.msg)) store.set('tsWait2', Date.now() + 864e5); }).finally(() => { if (SPLIT()) usePane(P); S._tsLoading = null; if (S.tsSkill === sk.id) render(); }); }
    return `${head}<div class="tsload"><i></i><i></i><i></i><span>Loading ${esc(sk.n)} recipes from wowforevertalents.com, one page at a time…</span></div>`;
  }
  const hasG = d.gathered.length > 0, hasR = d.recipes.length > 0;
  const views = [['craft', 'Craftables', hasR], ['ingr', 'Ingredients', hasR], ['gath', 'Gathered', hasG], ['profit', 'Profit', d.recipes.some(r => r.cr)], ['de', 'Disenchant', sk.id === 333]].filter(v => v[2]);
  if (!views.some(v => v[0] === S.tsView)) S.tsView = views[0]?.[0] || 'craft';
  const q = (S.tsQ || '').toLowerCase();
  const bar = `<div class="row2 tshead">${NET() ? `<img class="tsic" alt="" src="https://wow.zamimg.com/images/wow/icons/large/${esc(d.icon)}.jpg">` : ''}<span class="tsn">${esc(sk.n)}</span><span class="seg">${views.map(([k, l]) => `<button data-tsv="${k}" class="${S.tsView === k ? 'on' : ''}">${l}</button>`).join('')}</span><span class="seg" title="Price used for items"><button data-tsb="cur" class="${S.tsBasis !== 'fair' ? 'on' : ''}">Current</button><button data-tsb="fair" class="${S.tsBasis === 'fair' ? 'on' : ''}">Fair</button></span><input class="in" id="tsq" placeholder="Filter…" value="${esc(S.tsQ || '')}" style="width:150px"><span class="hint" style="margin-left:auto">${esc(d.src || 'wowforevertalents.com')}${NET() ? ' · ' : ''}</span>${NET() ? `<span class="hint" id="tsstat">${tsStatusText()}</span><button class="lnk hint" data-tsr="${sk.id}" title="Re-read this skill from wowforevertalents.com now">refresh</button>` : ''}</div>`;
  const basis = S.tsBasis === 'fair' ? 'fair' : 'cur';
  const name = id => (d.items[id]?.[0] || itemById(id)?.n || '').toLowerCase();
  const rq = r => !q || (r.n || '').toLowerCase().includes(q) || (r.cr && name(r.cr[0]).includes(q)) || r.rg.some(([id]) => name(id).includes(q));
  let body = '';
  if (S.tsView === 'craft') {
    const rs = d.recipes.filter(rq);
    const groups = rs.some(r => r.hd) ? [...new Set(rs.map(r => r.hd || 'Other'))].map(h => [h, rs.filter(r => (r.hd || 'Other') === h), '']) : BRK.map(([lab, lo, hi]) => [lab, rs.filter(r => (r.at ?? 0) >= lo && (r.at ?? 0) < hi), `${lo}–${Math.min(hi - 1, 300)}${hi > 301 ? '+' : ''} · `]);
    body = groups.map(([lab, list0, rng]) => {
      const list = list0.slice().sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || (a.n || '').localeCompare(b.n || ''));
      if (!list.length) return '';
      return `<div class="tsbr"><div class="lbl">${esc(lab)} <span class="mu">${rng}${list.length}</span></div>${list.map(r => { const c = costOf(r, d, basis);
        return `<div class="tsr${r.nw ? ' nw' : ''}"><div class="tsout">${r.cr ? tsItem(r.cr[0], d) + (r.cr[2] > 1 ? ` <span class="mu">×${r.cr[1] === r.cr[2] ? r.cr[1] : r.cr[1] + '–' + r.cr[2]}</span>` : '') : `<span class="q">${esc(r.n)}</span>`}${r.nw ? ' <span class="pill" title="New in Forever">new</span>' : r.chg ? ' <span class="mu" title="Changed from Classic">◆</span>' : ''}${skillBand(r.col)}</div>
          <div class="tsrg">${r.rg.map(([id, n]) => `<span class="chip">${tsItem(id, d)}<b>×${n}</b></span>`).join('')}</div>
          <div class="tsnum"><span class="s">cost</span> ${c.cost != null ? money(c.cost) : '<span class="mu">?</span>'}${r.cr ? `<span class="s">sells</span> ${c.sell != null ? money(c.sell) : '<span class="mu">–</span>'}<b class="${c.profit == null ? 'mu' : c.profit >= 0 ? 'g' : 'r'}">${c.profit == null ? '–' : (c.profit >= 0 ? '+' : '') + money(c.profit)}</b>` : ''}</div></div>`; }).join('')}</div>`;
    }).join('') || '<div class="empty">No recipes match.</div>';
  } else if (S.tsView === 'ingr') {
    const use = new Map(); for (const r of d.recipes) for (const [id, n] of r.rg) { const u = use.get(id) || { n: 0, rs: [] }; u.n++; u.rs.push(r.cr ? (d.items[r.cr[0]]?.[0] || r.n) : r.n); use.set(id, u); }
    const rows = [...use].filter(([id]) => !q || name(id).includes(q)).sort((a, b) => b[1].n - a[1].n);
    body = `<div class="card"><table><tr><th>Ingredient</th><th class="n">Recipes</th><th class="n">Now</th><th class="n">Fair</th><th class="n">vs Fair</th><th class="n">Listed</th><th>Source</th><th>Used for</th></tr>${rows.map(([id, u]) => { const i = itemById(id); const [uc, src] = unitCost(id, d, basis);
      return `<tr class="row"${i ? ` data-key="${esc(i.k)}"` : ''}><td>${tsItem(id, d)}</td><td class="n">${u.n}</td><td class="n">${i?.listed ? money(i.cur) : '–'}</td><td class="n p">${i?.fair ? money(i.fair) : '–'}</td><td class="n ${i ? cls(-i.delta) : ''}">${i?.listed && i.delta != null ? pct(i.delta) : '–'}</td><td class="n s">${i ? i.qty.toLocaleString('en-US') : '–'}</td><td class="s">${src === 'vendor' ? 'Vendor ' + money(uc) : src === 'ah' ? 'Auction House' : '<span class="mu">no price</span>'}</td><td class="s" style="white-space:normal;max-width:340px">${esc(u.rs.slice(0, 4).join(', '))}${u.rs.length > 4 ? ` +${u.rs.length - 4}` : ''}</td></tr>`; }).join('')}</table></div>`;
  } else if (S.tsView === 'gath') {
    const ids = d.gathered.filter(id => !q || name(id).includes(q));
    const rows = ids.map(id => ({ id, i: itemById(id) })).sort((a, b) => (b.i?.fair || 0) - (a.i?.fair || 0));
    const top = rows.filter(x => x.i?.listed).slice(0, 3);
    body = `${top.length ? `<div class="hint" style="margin-bottom:6px">Worth the most right now: ${top.map(x => `${tsItem(x.id, d)} ${money(x.i.cur)}`).join(' · ')}</div>` : ''}<div class="card"><table><tr><th>Item</th><th class="n">Now</th><th class="n">Fair</th><th class="n">vs Fair</th><th>Signal</th><th class="n">7-day floor</th><th class="n">Listed</th><th class="n">Avg qty</th></tr>${rows.map(({ id, i }) => { const sg = i ? signal(i) : ['not seen at the AH', 'mu'];
      return `<tr class="row"${i ? ` data-key="${esc(i.k)}"` : ''}><td>${tsItem(id, d)}</td><td class="n">${i?.listed ? money(i.cur) : '–'}</td><td class="n p">${i?.fair ? money(i.fair) : '–'}</td><td class="n ${i ? cls(-i.delta) : ''}">${i?.listed && i.delta != null ? pct(i.delta) : '–'}</td><td class="${sg[1]}">${sg[0]}</td><td class="n b">${i?.f7 ? money(i.f7) : '–'}</td><td class="n s">${i ? i.qty.toLocaleString('en-US') : '–'}</td><td class="n s">${i ? Math.round(i.avgQty).toLocaleString('en-US') : '–'}</td></tr>`; }).join('')}</table></div>`;
  } else if (S.tsView === 'de') {
    body = vDisenchant(q, basis);
  } else {
    const all = d.recipes.filter(r => r.cr && rq(r)).map(r => ({ r, c: costOf(r, d, basis) }));
    const f = tsFilters(), ok = all.filter(x => x.c.profit != null && tsFilterOk(x.c, f)).sort((a, b) => b.c.profit - a.c.profit);
    const priced = all.filter(x => x.c.profit != null).length, good = ok.filter(x => x.c.profit > 0), noPrice = all.length - priced, hidden = priced - ok.length;
    const mx = Math.max(1, ...ok.map(x => Math.abs(x.c.margin || 0)));
    body = tsFilterBar() + `<div class="row2" style="margin-bottom:6px"><span>${good.length} of ${ok.length} priced recipes make money right now${good[0] ? `; best is ${tsItem(good[0].r.cr[0], d)} at <b class="g">+${money(good[0].c.profit)}</b> a craft` : ''}.</span><span class="hint">${hidden ? hidden + ' hidden by the filters above. ' : ''}${noPrice ? noPrice + ' left out: no AH price for the item or a reagent. ' : ''}Profit = sale price × amount made − 5% AH cut − reagents (vendor price where cheaper).</span></div>
      <div class="card"><table><tr><th>Makes</th><th class="n">Skill</th><th class="n">Sells at</th><th class="n">Reagents</th><th class="n">Profit</th><th style="width:16%">Margin</th><th class="n">Listed</th><th class="n">Your sell-through</th></tr>${ok.map(({ r, c }) => { const st = sellThrough(r.cr[0]); const m = c.margin;
        return `<tr class="row"${c.out ? ` data-key="${esc(c.out.k)}"` : ''}><td>${tsItem(r.cr[0], d)}${c.qty > 1 ? ` <span class="mu">×${c.qty}</span>` : ''}</td><td class="n" style="color:${SKC[0]}">${r.at ?? '–'}</td><td class="n">${money(c.sell)}</td><td class="n s">${money(c.cost)}</td><td class="n ${c.profit >= 0 ? 'g' : 'r'}">${c.profit >= 0 ? '+' : ''}${money(c.profit)}</td><td><div class="bar tsbar"><i style="width:${m == null ? 0 : Math.min(100, Math.abs(m) / mx * 100)}%;background:${(m ?? 0) >= 0 ? C.green : C.red}"></i></div><span class="hint">${m == null ? '' : pct(m)}</span></td><td class="n s">${c.out ? c.out.qty.toLocaleString('en-US') : '–'}</td><td class="n">${st == null ? '<span class="mu">–</span>' : Math.round(st * 100) + '%'}</td></tr>`; }).join('')}</table></div>`;
  }
  return `${head}${bar}<div class="tsbody${S._tsEnter ? ' tsin' : ''}">${body}</div>`;
}
// Enchanting > Disenchant: gear on the AH now, cheapest to break down first
function vDisenchant(q, basis) {
  // plain keys only: the cheapest of every suffix, since a suffix doesn't change what an item breaks down into
  const rows = [];
  for (const i of S.R?.items || []) {
    if (!i.listed || !/^\d+$/.test(i.k)) continue; const id = +i.k; const de = deInfo(id); if (!de || !de.complete) continue;
    const val = basis === 'fair' ? de.fair : de.now;
    if (q && !i.n.toLowerCase().includes(q) && !de.results.some(r => deName(r.id).toLowerCase().includes(q))) continue;
    rows.push({ i, id, de, val, profit: val * .95 - i.cur });
  }
  rows.sort((a, b) => b.profit - a.profit);
  const good = rows.filter(r => r.profit > 0), shown = rows.slice(0, 300);
  return `<div class="row2" style="margin-bottom:6px"><span>${rows.length ? `${good.length} of ${rows.length} pieces of gear on the AH are worth more broken down than they cost${good[0] ? `; best is ${qname(good[0].i.n, good[0].i.q, good[0].id)} at <b class="g">+${money(good[0].profit)}</b>` : ''}.` : 'No gear that can be disenchanted is listed in this scan' + (q ? ' for this filter' : '') + '.'}</span><span class="hint">Profit = expected value of the mats − 5% AH cut − buyout. Odds are approximate, as in Midas, so one item can land well above or below this.${S.info?.deBonus ? ` Uncommon gear includes your +${S.info.deBonus}% disenchant bonus from Midas.` : ''}</span></div>
    <div class="card"><table><tr><th>Item</th><th class="n">Item level</th><th class="n">Buyout</th><th class="n">Mats worth</th><th class="n">Profit</th><th>Breaks down into</th><th class="n">Listed</th></tr>${shown.map(({ i, id, de, val, profit }) => `<tr class="row" data-key="${esc(i.k)}"><td>${qname(i.n, i.q, id)}</td><td class="n s">${de.ilvl}</td><td class="n">${money(i.cur)}</td><td class="n ${basis === 'fair' ? 'p' : 'a'}">~${money(val)}${deBon(de)}</td><td class="n ${profit >= 0 ? 'g' : 'r'}">${profit >= 0 ? '+' : ''}${money(profit)}</td><td class="s" style="white-space:normal">${de.results.map(r => `${icon(r.id)}<span style="color:${QN[deQ(r.id)]}">${esc(deName(r.id))}</span> <span class="mu">${deOdds(r.chance)}</span>`).join(' · ')}</td><td class="n s">${i.qty.toLocaleString('en-US')}</td></tr>`).join('')}</table>${rows.length > 300 ? `<div class="hint" style="padding:6px">Showing the top 300 of ${rows.length}. Use the filter to find others.</div>` : ''}</div>`;
}
function vSettings() {
  const sw = (k, d) => `<button class="sw${store.get(k, d) ? ' on' : ''}" data-set="${k}" data-def="${d ? 1 : 0}" aria-label="toggle"></button>`;
  const p = S.file?.path || S.file?.name || 'none yet';
  return `<div style="display:grid;grid-template-columns:180px minmax(0,1fr);gap:14px;max-width:1000px">
    <div class="list"><button class="on" data-jump="appearance">Appearance</button><button data-jump="datafile">Data file</button>${hasFs() ? '<button data-jump="savefolder">Save folder</button>' : ''}${D?.update ? '<button data-jump="updates">Updates</button>' : ''}</div>
    <div style="display:flex;flex-direction:column;gap:6px">
      <div id="appearance" style="font:500 16px Inter,sans-serif">Appearance</div>
      <div class="themes">${THEMES.map(([id, n, d]) => `<button class="theme${(document.documentElement.dataset.mtheme || 'midas') === id ? ' on' : ''}" data-theme="${id}" data-mtheme="${id}"><span class="sw4"><i style="background:var(--bg0)"></i><i style="background:var(--bg2)"></i><i style="background:var(--ac)"></i><i style="background:var(--green)"></i></span><b>${n}</b><span class="hint">${d}</span></button>`).join('')}</div>
      <div id="datafile" style="font:500 16px Inter,sans-serif;margin-top:10px">Data file</div>
      <div class="hint">cultMidas only reads Midas.lua. It never changes it, and nothing leaves your PC.</div>
      <div class="setrow"><div class="t"><b>Midas.lua</b><div>${esc(p)}${S.file?.size ? ' · ' + (S.file.size / 1e6).toFixed(1) + ' MB' : ''}${S.loadedAt ? ' · loaded ' + fdt(S.loadedAt) : ''}</div></div><button class="btn" data-act="change">${hasFs() ? 'Change' : 'Choose file'}</button></div>
      ${hasFs() ? `<div class="setrow"><div class="t"><b>Reload when WoW saves</b><div>Checks the file every 5 seconds and reloads after a /reload or logout.</div></div>${sw('auto', true)}</div>
      <div class="setrow"><div class="t"><b>Notify me about new scans</b><div>A Windows notification when a reload brings a newer scan.</div></div>${sw('notify', false)}</div>
      <div class="setrow"><div class="t"><b>Icon in the system tray</b><div>Right-click it to reload the data or bring the window back.</div></div>${sw('tray', false)}</div>` : '<div class="hint">Install the app to have it open and reload Midas.lua by itself.</div>'}
      ${hasFs() && D.net ? `<div class="setrow"><div class="t"><b>Item icons</b><div>Icons from Wowhead's Forever database, loaded as you scroll.</div></div>${sw('icons', true)}</div>
      <div class="setrow"><div class="t"><b>Item tooltips</b><div>Hover an item for its tooltip from outof.games, kept on this PC after the first look.</div></div>${sw('tooltips', true)}</div>
      <div class="setrow"><div class="t"><b>Disenchant results in tooltips</b><div>On gear: what it breaks down into, the odds, and whether to disenchant, sell or vendor it. On dusts, essences and shards: which gear they come from.</div></div>${sw('deTip', true)}</div>` : '<div class="hint">Item icons and tooltips come from the internet, so they are in the standalone Windows app only.</div>'}
      ${D?.update ? `<div id="updates" style="font:500 16px Inter,sans-serif;margin-top:10px">Updates</div>
      <div class="hint">New versions come from the cultMidas page on GitHub. Nothing is installed: the new exe goes next to this one.</div>
      <div id="updbox">${updHTML()}</div>
      <div class="setrow"><div class="t"><b>Check once a day</b><div>Shows an Update button at the top when a new version is out.</div></div>${sw('updAuto', true)}</div>` : ''}
      ${hasFs() ? `<div id="savefolder" style="font:500 16px Inter,sans-serif;margin-top:10px">Save folder</div>
      <div class="hint">Where cultMidas keeps your collections, saved views and recipe updates. Midas.lua itself stays where WoW puts it.</div>
      <div class="setrow"><div class="t"><b>Folder</b><div id="ddir">${esc(showDir(DIR()))}${DIR() === DATA_DEF ? ' (default)' : ''}</div></div>${D.dialog ? '<button class="btn" data-act="ddpick">Choose folder…</button>' : ''}${DIR() !== DATA_DEF ? '<button class="btn" data-act="ddreset">Back to Documents</button>' : ''}</div>
      ${D.dialog ? '' : `<div class="setrow"><div class="t"><b>Move to</b><div>Paste a full folder path.</div></div><input class="in" id="ddin" style="width:280px" placeholder="D:\\Games\\cultMidas"><button class="btn" data-act="ddgo">Move</button></div>`}
      <div class="hint" id="ddmsg"></div>` : ''}
      <div class="setrow"><div class="t"><b>Neutral AH line in charts</b><div>Your own scans at Booty Bay, Gadgetzan or Everlook as a rose line.</div></div>${sw('neutralLine', false)}</div>
      <div class="setrow"><div class="t"><b>Fair price half-life</b><div>Taken from your Midas settings: ${S.info?.hl ?? 7} days. Fair here is Midas's trimmed 14-day market base; the in-game Fair can sit up to 10% higher when your own sales prove buyers pay more.</div></div></div>
      <div class="setrow"><div class="t"><b>Disenchant bonus</b><div>Taken from your Midas settings: ${S.info?.deBonus ? `+${S.info.deBonus}% materials` : 'none set'}. It raises the disenchant value of uncommon gear, for buffs like the Arcane Salvager's camp buff. Change it in game (Midas 1.4.9 or newer: Settings, Tooltips, Disenchant bonus), then /reload.</div></div></div>
      <div class="hint">Item quality and categories come from the wow-classic-items list (MIT licence).</div></div></div>`;
}
function vHelp() {
  const A = [['Where does the data come from?', 'Midas stores every scan in Midas.lua. WoW writes that file only when you log out, quit or type /reload, so after a scan, /reload once and the app picks it up within seconds.'], ['What is Fair?', 'A recency-weighted average of the last 14 daily lowest prices, with no-demand spikes and one-off dips trimmed out (half-life from your Midas settings). BUY means 15% or more under Fair, SELL 15% or more over.'], ['Today, Current, Qty', 'Current is the newest scan price, or a newer price Midas saw in an AH search. Qty is the average number listed per day over 60 days. NOT LISTED means the item was missing from your newest full scan.'], ['Collections', 'Make your own groups of items, see their lines together, and use Analyze trend to find the weekday and time of day each item and the whole group has been cheapest and dearest. Indexed % starts every line at 0% so items of any price compare.'], ['What is not here', 'Scanning, the Score column, sell odds, crafting trees and anything that needs the game itself. Watchlist and alerts are read from Midas: change them in game.']];
  return `<div style="max-width:760px;display:flex;flex-direction:column;gap:12px">${A.map(([h, t]) => `<div class="card"><div class="ct">${esc(h)}</div><div class="s">${esc(t)}</div></div>`).join('')}</div>`;
}

async function ddMove(to, mode) {
  const msg = $('#ddmsg'); const say = h => { if (msg) msg.innerHTML = h; };
  say('Copying…');
  try {
    const r = await moveData(to, mode);
    if (r.conflict) { say(`<span class="a">${esc(showDir(to))} already has cultMidas files (${esc(r.conflict.join(', '))}).</span> <button class="lnk" id="ddrep">Replace them with mine</button> · <button class="lnk" id="dduse">Use the files already there</button>`);
      $('#ddrep').onclick = () => ddMove(to, 'replace'); $('#dduse').onclick = () => ddMove(to, 'use'); return; }
    render(); const m2 = $('#ddmsg');
    if (m2) m2.innerHTML = `<span class="g">Saved to ${esc(showDir(DIR()))} from now on${r.copied ? ` (${r.copied} file${r.copied === 1 ? '' : 's'} copied and checked)` : ''}.</span> ${mode === 'use' ? '' : `Your old copy is still in ${esc(showDir(r.from))}: delete it whenever you like.`}`;
  } catch (e) { say(`<span class="r">${esc(e.message || e)}</span>`); }
}
// ===== Alerts ================================================================
// Rules you set on items or collections. They are checked each time Midas.lua
// brings a new scan; what matched shows on the bell until you clear it.
S.alerts = store.get('alerts', []); S.hits = store.get('alertHits', []);
const ATYPES = [
  ['price', 'price', ['above', 'below'], 'gold'],
  ['fair', 'price vs Fair', ['above', 'below'], 'pct'],
  ['trend', 'price vs its 30-day average', ['above', 'below'], 'pct'],
  ['signal', 'Midas signal', ['BUY', 'SELL'], null],
  ['extreme', 'price', ['new 30-day low', 'new 30-day high'], null],
  ['supply', 'listed amount', ['below'], 'num'],
  ['group', 'whole collection', ['up', 'down'], 'pct'],
];
const ATYPE = Object.fromEntries(ATYPES.map(t => [t[0], t]));
function parseMoney(s) {
  s = String(s || '').toLowerCase().replace(/,/g, '').trim(); if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * 10000);
  let c = 0, ok = false; const re = /(\d+(?:\.\d+)?)\s*([gsc])/g; let m;
  while ((m = re.exec(s))) { ok = true; c += parseFloat(m[1]) * { g: 10000, s: 100, c: 1 }[m[2]]; }
  return ok ? Math.round(c) : null;
}
const aTarget = a => a.coll != null ? `collection “${a.coll}”` : (S.byKey?.get(a.k)?.n || a.n || 'item');
function aText(a) {
  const t = ATYPE[a.type]; if (!t) return '';
  const v = t[3] === 'gold' ? money(a.val) : t[3] === 'pct' ? a.val + '%' : t[3] === 'num' ? a.val : '';
  const who = a.coll != null && a.type !== 'group' ? `any item in ${aTarget(a)}` : aTarget(a);
  if (a.type === 'signal') return `${who} turns ${a.op}`;
  if (a.type === 'extreme') return `${who} hits a ${a.op}`;
  if (a.type === 'supply') return `${who}: fewer than ${v} listed`;
  if (a.type === 'group') return `${who} moves ${a.op} ${v} vs its 30-day average`;
  if (a.type === 'fair' || a.type === 'trend') return `${who}: price ${a.op === 'above' ? 'rises' : 'drops'} ${v} ${a.op} ${a.type === 'fair' ? 'Fair' : 'its 30-day average'}`;
  return `${who}: price ${a.op === 'above' ? 'rises above' : 'drops below'} ${v}`;
}
function saveAlerts() {
  store.set('alerts', S.alerts); store.set('alertHits', S.hits.slice(0, 200));
  if (hasFs()) dataWrite('alerts.json', JSON.stringify({ alerts: S.alerts, hits: S.hits.slice(0, 200) }, null, 1)).catch(() => {});
  bellBadge();
}
async function loadAlerts() { if (!hasFs()) return; try { const o = JSON.parse(await dataRead('alerts.json', 'utf8')); if (Array.isArray(o.alerts)) { S.alerts = o.alerts; S.hits = o.hits || []; store.set('alerts', S.alerts); store.set('alertHits', S.hits); } } catch {} bellBadge(); }
function bellBadge() {
  const b = document.getElementById('bell'); if (!b) return; b.hidden = !S.R;
  const n = S.hits.length, i = b.querySelector('.bn'); i.textContent = n > 99 ? '99+' : n; b.classList.toggle('lit', n > 0);
  b.title = n ? `${n} alert${n === 1 ? '' : 's'}` : 'Alerts';
}
// one rule against one item; ctx carries the trend and 30-day range numbers
function aMatch(a, i, ctx) {
  if (!i) return null; const listed = i.listed && i.cur != null;
  switch (a.type) {
    case 'price': return listed && (a.op === 'above' ? i.cur > a.val : i.cur < a.val) ? `${i.n} is ${money(i.cur)} (${a.op} ${money(a.val)})` : null;
    case 'fair': return listed && i.delta != null && (a.op === 'above' ? i.delta >= a.val / 100 : i.delta <= -a.val / 100) ? `${i.n} is ${pct(i.delta)} vs Fair at ${money(i.cur)}` : null;
    case 'trend': { const x = ctx.an?.get(i.k); return listed && x && (a.op === 'above' ? x.vsMean >= a.val / 100 : x.vsMean <= -a.val / 100) ? `${i.n} is ${pct(x.vsMean)} vs its 30-day average at ${money(i.cur)}` : null; }
    case 'signal': return signal(i)[0] === a.op ? `${i.n} turned ${a.op} at ${money(i.cur)} (${pct(i.delta)} vs Fair)` : null;
    case 'extreme': { const r = ctx.rng?.get(i.k); if (!listed || !r) return null; return a.op.includes('low') ? (i.cur < r.lo ? `${i.n} hit a 30-day low: ${money(i.cur)}` : null) : (i.cur > r.hi ? `${i.n} hit a 30-day high: ${money(i.cur)}` : null); }
    case 'supply': return i.qty < a.val ? `${i.n}: only ${i.qty} listed` : null;
  }
  return null;
}
const aKeys = a => a.coll != null ? (S.colls.find(c => c.name === a.coll)?.keys || []) : [a.k];
let ALERT_BUSY = false;
async function checkAlerts(force) {
  if (!S.R || !S.alerts.length || ALERT_BUSY) return; ALERT_BUSY = true;
  try {
    const scan = S.rk + ':' + (S.info?.lastIngest || 0), act = S.alerts.filter(a => a.on && (force === a.id || a.seen !== scan));
    if (!act.length) return;
    const need = t => [...new Set(act.filter(a => t.includes(a.type)).flatMap(aKeys))].filter(k => S.byKey.get(k));
    const ctx = {}, rk = S.rk;
    const ka = need(['trend', 'group']); if (ka.length) { const r = await ask('analyze', { rk, keys: ka }); ctx.an = new Map(r.items.filter(x => !x.few).map(x => [x.key, x])); }
    const kr = need(['extreme']); if (kr.length) { const r = await ask('multi', { rk, keys: kr }); ctx.rng = new Map(r.map(x => { const rows = x.rows || []; const last = rows[rows.length - 1]; const prev = rows.filter(q => last && q.d < last.d && q.d > last.d - 30).map(q => q.low); return [x.key, prev.length >= 5 ? { lo: Math.min(...prev), hi: Math.max(...prev) } : null]; })); }
    if (S.rk !== rk) return;
    const fresh = [];
    for (const a of act) {
      let msgs = [];
      if (a.type === 'group') {
        const xs = aKeys(a).map(k => ctx.an?.get(k)).filter(Boolean);
        if (xs.length) { const m = xs.reduce((s, x) => s + x.vsMean, 0) / xs.length; if (a.op === 'up' ? m >= a.val / 100 : m <= -a.val / 100) msgs.push([`“${a.coll}” is ${pct(m)} vs its 30-day average (${xs.length} items)`, null]); }
      } else for (const k of aKeys(a)) { const i = S.byKey.get(k), m = aMatch(a, i, ctx); if (m) msgs.push([m, k]); }
      a.seen = scan;
      if (!msgs.length) { a.armed = true; continue; }
      if (a.mode !== 'every' && a.armed === false) continue; // already told you; waits until it stops matching
      a.armed = false;
      for (const [msg, k] of msgs.slice(0, 10)) fresh.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), aid: a.id, t: Date.now(), msg, k, coll: a.coll ?? null });
      if (a.mode !== 'every') a.on = false;
      if (a.win && D?.notification) D.notification.show({ title: 'cultMidas alert', body: msgs.map(m => m[0]).slice(0, 3).join('\n') }).catch(() => {});
    }
    if (fresh.length) { S.hits = [...fresh, ...S.hits].slice(0, 200); const b = document.getElementById('bell'); if (b) { b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); } }
    saveAlerts(); if (document.getElementById('amenu')) drawAMenu();
  } catch (e) { console.warn('alerts', e); } finally { ALERT_BUSY = false; }
}
// ----- the bell's panel -----
let AM = { tab: 'hits', edit: null };
function closeAMenu() { document.getElementById('amenu')?.remove(); document.getElementById('bell')?.classList.remove('open'); }
function openAMenu(tab, edit) {
  closeVMenu(); closeIMenu?.();
  const b = document.getElementById('bell'); if (!b) return;
  if (document.getElementById('amenu') && !tab) return closeAMenu();
  AM = { tab: tab || (S.hits.length ? 'hits' : 'rules'), edit: edit || null };
  let m = document.getElementById('amenu');
  if (!m) { m = document.createElement('div'); m.id = 'amenu'; m.className = 'vmenu amenu'; document.body.appendChild(m); m.addEventListener('mousedown', e => e.stopPropagation()); m.addEventListener('click', e => e.stopPropagation()); }
  const r = b.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px';
  b.classList.add('open'); drawAMenu();
}
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : fdate(t); };
function drawAMenu() {
  const m = document.getElementById('amenu'); if (!m) return;
  const tabs = `<div class="atabs"><button data-at="hits" class="${AM.tab === 'hits' ? 'on' : ''}">Triggered <span class="mu">${S.hits.length}</span></button><button data-at="rules" class="${AM.tab === 'rules' ? 'on' : ''}">My alerts <span class="mu">${S.alerts.length}</span></button><button data-at="new" class="${AM.tab === 'new' ? 'on' : ''}">+ New</button></div>`;
  let body = '';
  if (AM.tab === 'hits') body = S.hits.length ? `<div class="vl">${S.hits.map(h => { const i = h.k && S.byKey?.get(h.k);
      return `<div class="vr ahit"><button class="vgo" data-ago="${esc(h.id)}">${i ? `<b>${qname(i.n, i.q, i.id ?? i.k)}</b>` : `<b>${esc(h.coll ?? '')}</b>`}<span class="am">${esc(h.msg)}</span><span>${ago(h.t)}</span></button><button class="vic" data-adis="${esc(h.id)}" title="Dismiss">✕</button></div>`; }).join('')}</div><div class="row2"><button class="btn" id="aclear">Clear all</button></div>`
    : `<div class="vh">Nothing yet. Alerts are checked each time WoW saves Midas.lua (after a /reload or logout).</div>`;
  else if (AM.tab === 'rules') body = S.alerts.length ? `<div class="vl">${S.alerts.map(a => `<div class="vr arule${a.on ? '' : ' off'}"><button class="vgo" data-aed="${a.id}"><b>${esc(aText(a))}</b><span>${a.mode === 'every' ? 'every time' : 'once'}${a.win ? ' · Windows notification' : ''}${a.on ? '' : ' · done, click to turn back on'}</span></button><button class="sw${a.on ? ' on' : ''}" data-aon="${a.id}" title="${a.on ? 'Pause' : 'Turn on'}"></button><button class="vic" data-adel="${a.id}" title="Delete">✕</button></div>`).join('')}</div>`
    : `<div class="vh">No alerts yet. Right-click any item and pick <b>Set alert…</b>, or use + New.</div>`;
  else body = aForm();
  m.innerHTML = `<div class="vt">Alerts</div>${tabs}${body}`;
  m.onclick = aClick; if (AM.tab === 'new') aBind();
}
function aForm() {
  const e = AM.edit || {}; const coll = e.coll != null;
  const t = ATYPE[e.type || 'price'];
  const tsel = ATYPES.filter(x => coll || x[0] !== 'group').map(([k, l]) => `<option value="${k}"${(e.type || 'price') === k ? ' selected' : ''}>${k === 'extreme' ? 'price extremes' : l}</option>`).join('');
  const osel = t[2].map(o => `<option${e.op === o ? ' selected' : ''}>${o}</option>`).join('');
  const vtxt = e.val == null ? (t[3] === 'pct' ? 15 : '') : t[3] === 'gold' ? money(e.val).replace(/ 00s$/, '') : e.val;
  const who = coll ? `<select class="in" id="awho">${S.colls.map(c => `<option${c.name === e.coll ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`
    : `<input class="in" id="awho" list="aitems" placeholder="Item name" value="${esc(e.k ? S.byKey?.get(e.k)?.n || '' : '')}"><datalist id="aitems">${(S.R?.items || []).filter(i => i.w || i.listed).slice(0, 4000).map(i => `<option value="${esc(i.n)}">`).join('')}</datalist>`;
  return `<div class="aform">
    <div class="seg"><button data-awho="item" class="${coll ? '' : 'on'}">Item</button><button data-awho="coll" class="${coll ? 'on' : ''}"${S.colls.length ? '' : ' disabled'}>Collection</button></div>
    <label>Tell me when</label>${who}
    <div class="row2"><select class="in" id="atype">${tsel}</select><select class="in" id="aop">${osel}</select>${t[3] ? `<input class="in" id="aval" style="width:90px" placeholder="${t[3] === 'gold' ? '2g 50s' : t[3] === 'pct' ? '15' : '20'}" value="${esc(vtxt)}">${t[3] === 'pct' ? '<span class="mu">%</span>' : ''}` : ''}</div>
    <div class="row2"><span class="seg"><button data-amode="once" class="${e.mode !== 'every' ? 'on' : ''}">Once</button><button data-amode="every" class="${e.mode === 'every' ? 'on' : ''}">Every time</button></span>${D?.notification ? `<label class="chk"><input type="checkbox" id="awin"${e.win ? ' checked' : ''}> Windows notification</label>` : ''}</div>
    <div class="vh" id="aprev"></div>
    <div class="row2"><button class="btn pri" id="asave">${e.id ? 'Save changes' : 'Set alert'}</button>${e.id ? '<button class="lnk" data-at="rules">Cancel</button>' : ''}</div></div>`;
}
function aRead() {
  const e = AM.edit || {}; const coll = e.coll != null;
  const who = document.getElementById('awho')?.value.trim() || '';
  const type = document.getElementById('atype').value, t = ATYPE[type], op = document.getElementById('aop').value;
  const raw = document.getElementById('aval')?.value;
  const a = { ...e, type, op, mode: e.mode || 'once', win: !!document.getElementById('awin')?.checked };
  if (coll) { a.coll = who; delete a.k; } else { const lw = who.toLowerCase(); const i = (S.R?.items || []).find(x => x.n.toLowerCase() === lw) || (S.R?.items || []).find(x => x.n.toLowerCase().startsWith(lw)); a.k = i?.k; a.n = i?.n; delete a.coll; }
  if (t[3] === 'gold') a.val = parseMoney(raw); else if (t[3]) { const v = parseFloat(raw); a.val = isFinite(v) && v >= 0 ? v : null; } else delete a.val;
  const err = !coll && !a.k ? 'Pick an item from the list.' : coll && !a.coll ? 'Pick a collection.' : t[3] && a.val == null ? (t[3] === 'gold' ? 'Type a price, like 2g or 2g 50s.' : 'Type a number.') : '';
  return [a, err];
}
function aBind() {
  const m = document.getElementById('amenu'), prev = () => { const [a, err] = aRead(); m.querySelector('#aprev').innerHTML = err ? `<span class="mu">${esc(err)}</span>` : 'Alert when ' + esc(aText(a)) + '.'; };
  m.querySelector('#atype').onchange = () => { const [a] = aRead(); AM.edit = { ...a, op: ATYPE[a.type][2][0], val: null }; drawAMenu(); };
  for (const id of ['awho', 'aop', 'aval', 'awin']) { const el = m.querySelector('#' + id); if (el) { el.oninput = prev; el.onchange = prev; } }
  prev();
}
async function aClick(e) {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.at) { AM.tab = d.at; if (d.at === 'new' && !AM.edit?.type) AM.edit = AM.edit || {}; if (d.at !== 'new') AM.edit = null; return drawAMenu(); }
  if (d.awho) { const [a] = aRead(); AM.edit = d.awho === 'coll' ? { ...a, coll: S.colls[S.coll]?.name || S.colls[0]?.name, k: undefined, type: a.type === 'group' ? 'group' : a.type } : { ...a, coll: undefined, type: a.type === 'group' ? 'price' : a.type }; if (d.awho === 'item') delete AM.edit.coll; return drawAMenu(); }
  if (d.amode) { const [a] = aRead(); AM.edit = { ...a, mode: d.amode }; return drawAMenu(); }
  if (b.id === 'asave') {
    const [a, err] = aRead(); if (err) return aBind();
    if (a.win && D?.permissions) { try { const r = await D.permissions.request(['notifications']); if (r.notifications !== 'granted') a.win = false; } catch { a.win = false; } }
    a.on = true; a.armed = true; delete a.seen;
    if (a.id) S.alerts = S.alerts.map(x => x.id === a.id ? a : x); else { a.id = Date.now().toString(36); a.made = Date.now(); S.alerts.push(a); }
    AM = { tab: 'rules', edit: null }; saveAlerts(); drawAMenu(); return checkAlerts(a.id);
  }
  if (d.aed) { AM = { tab: 'new', edit: { ...S.alerts.find(a => a.id === d.aed) } }; return drawAMenu(); }
  if (d.aon) { const a = S.alerts.find(x => x.id === d.aon); a.on = !a.on; if (a.on) { a.armed = true; delete a.seen; } saveAlerts(); drawAMenu(); return a.on && checkAlerts(a.id); }
  if (d.adel) { const row = b.closest('.vr'); if (!row.classList.contains('cf')) { row.classList.add('cf'); b.textContent = 'Delete?'; return; } S.alerts = S.alerts.filter(a => a.id !== d.adel); saveAlerts(); return drawAMenu(); }
  if (d.adis) { S.hits = S.hits.filter(h => h.id !== d.adis); saveAlerts(); return drawAMenu(); }
  if (b.id === 'aclear') { S.hits = []; saveAlerts(); return drawAMenu(); }
  if (d.ago) { const h = S.hits.find(x => x.id === d.ago); closeAMenu(); if (h?.k && S.byKey.get(h.k)) { if (SPLIT()) usePane(S.focus); S.chMode = 'item'; openItem(h.k); } else if (h?.coll != null) { const ci = S.colls.findIndex(c => c.name === h.coll); if (ci >= 0) { if (SPLIT()) usePane(S.focus); S.coll = ci; S.chMode = 'coll'; setTab('charts'); } } }
}
addEventListener('mousedown', e => { if (!e.target.closest('#amenu,#bell')) closeAMenu(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeAMenu(); });
addEventListener('resize', closeAMenu);

// ===== Updates ===============================================================
// The standalone app asks the project's GitHub page for its newest release.
const UPD = { st: 'idle', info: null, rel: null, err: null, got: 0, total: 0, file: null };
const vnum = v => String(v || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function updCheck(quiet) {
  if (!D?.update) return; UPD.info ??= await D.update.info();
  if (UPD.st === 'downloading') return;
  UPD.st = 'checking'; UPD.err = null; if (!quiet) updDraw();
  const r = await D.update.check(); store.set('updChecked', Date.now());
  if (r.error) { UPD.st = 'error'; UPD.err = r.error; }
  else { UPD.rel = r; UPD.st = newer(r.version, UPD.info.version) ? 'available' : 'current'; }
  updDraw();
}
function updDraw() {
  const pill = document.getElementById('upd');
  if (pill) { pill.hidden = UPD.st !== 'available' && UPD.st !== 'ready' && UPD.st !== 'downloading'; pill.textContent = UPD.st === 'ready' ? 'Restart to update' : UPD.st === 'downloading' ? 'Updating… ' + (UPD.total ? Math.floor(UPD.got / UPD.total * 100) + '%' : '') : 'Update ' + (UPD.rel?.version || ''); }
  const el = document.getElementById('updbox'); if (el) el.innerHTML = updHTML();
}
function updHTML() {
  if (!D?.update) return '<div class="hint">Updates are checked by the standalone Windows app.</div>';
  const v = UPD.info?.version || '', r = UPD.rel;
  const notes = r?.notes ? `<div class="updnotes">${esc(r.notes.replace(/\r|\*\*/g, '').split('\n').filter(l => l.trim()).slice(0, 8).join('\n'))}</div>` : '';
  let st = '';
  if (UPD.st === 'checking') st = '<span class="a">Checking GitHub…</span>';
  else if (UPD.st === 'current') st = `<span class="g">You have the newest version.</span>`;
  else if (UPD.st === 'error') st = `<span class="r">${esc(UPD.err)}</span>`;
  else if (UPD.st === 'available') st = `<b class="a">cultMidas ${esc(r.version)} is out.</b>${notes}<div class="row2">${UPD.info?.portable && r.asset ? '<button class="btn pri" data-act="upddl">Download and restart</button>' : ''}<a class="lnk" href="${esc(r.page)}" target="_blank" rel="noopener">See it on GitHub</a></div>`;
  else if (UPD.st === 'downloading') st = `<span class="a">Downloading ${esc(r.version)}…</span><div class="bar updbar"><i style="width:${UPD.total ? UPD.got / UPD.total * 100 : 3}%"></i></div><span class="hint">${(UPD.got / 1e6).toFixed(1)} of ${(UPD.total / 1e6).toFixed(1)} MB</span>`;
  else if (UPD.st === 'ready') st = `<b class="g">${esc(r.version)} is downloaded and checked.</b><div class="row2"><button class="btn pri" data-act="updgo">Restart now</button><span class="hint">Your settings and files stay as they are. The old exe is removed after the restart.</span></div>`;
  const last = store.get('updChecked', 0);
  return `<div class="setrow"><div class="t"><b>cultMidas ${esc(v)}</b><div>${last ? 'Last checked ' + fdt(last) : 'Not checked yet'}</div></div><button class="btn" data-act="updcheck"${UPD.st === 'checking' || UPD.st === 'downloading' ? ' disabled' : ''}>Check for updates</button></div>
    <div class="updst">${st}</div>`;
}
async function updDownload() {
  const r = UPD.rel; if (!r?.asset) return;
  UPD.st = 'downloading'; UPD.got = 0; UPD.total = r.asset.size; updDraw();
  try { const res = await D.update.download(r.asset, (g, t) => { UPD.got = g; UPD.total = t || UPD.total; updDraw(); }); UPD.file = res.path; UPD.st = 'ready'; }
  catch (e) { UPD.st = 'error'; UPD.err = 'Download failed: ' + (e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); }
  updDraw();
}
async function updBoot() { if (!D?.update) return; UPD.info = await D.update.info(); updDraw(); if (store.get('updAuto', true) && Date.now() - store.get('updChecked', 0) > 864e5) setTimeout(() => updCheck(true), 8000); }

// ===== Right-click item menu =================================================
// Reading only: watchlist edits stay in game, since WoW rewrites Midas.lua on logout.
function closeIMenu() { document.getElementById('imenu')?.remove(); }
function skillsFor(id) {
  const out = []; for (const [sid, d] of TSD) { if (!SKILL.has(sid)) continue; const mk = d.recipes.some(r => r.cr && r.cr[0] === id), use = d.recipes.some(r => r.rg.some(x => x[0] === id)), g = d.gathered.includes(id); if (mk || use || g) out.push([sid, mk ? 'craft' : g ? 'gath' : 'ingr', mk ? 'made by' : g ? 'gathered by' : 'used in']); }
  return out.sort((a, b) => ({ craft: 0, gath: 1, ingr: 2 })[a[1]] - ({ craft: 0, gath: 1, ingr: 2 })[b[1]]);
}
document.addEventListener('contextmenu', e => {
  const el = e.target.closest('[data-tt],[data-key]'); closeIMenu();
  if (!el || e.target.closest('input,textarea,select')) return;
  if (SPLIT()) { const pk = paneOf(el); if (pk != null) { S.focus = pk; usePane(pk); navFor(); } }
  const key0 = el.dataset.key || null, id = numId(el.dataset.tt || key0); const i = (key0 && S.byKey?.get(key0)) || (id && itemById(id)) || null;
  const key = i?.k || null; let nm = i?.n || ''; if (!nm && id) for (const d of TSD.values()) if (d.items[id]?.[0]) { nm = d.items[id][0]; break; }
  if (!nm) nm = (el.querySelector('.q') || el).textContent.trim();
  if (!key && !id) return; e.preventDefault(); hideTip(); ttFor = null; clearTimeout(ttTimer);
  const sk = id ? skillsFor(id) : [], coll = S.colls[S.coll] || S.colls[0];
  const rows = [];
  if (key) rows.push(['chart', 'Open price chart'], ['book', 'Open offer book'], ['ana', 'Analyze trend']);
  if (key && coll) rows.push(['coll', coll.keys.includes(key) ? `Already in “${coll.name}”` : `Add to “${coll.name}”`, coll.keys.includes(key)]);
  if (sk.length) rows.push(['-'], ...sk.slice(0, 3).map(([sid, v, how]) => ['ts:' + sid + ':' + v, `Tradeskills: ${how} ${SKILL.get(sid).n}`]));
  const de = id ? deInfo(id) : null, des = !de && id ? deSources(id) : [];
  if (de) rows.push(['-'], ['de', `Disenchant: ~${money(de.now)}${de.complete ? '' : ' (partial)'}${de.bonus ? ` (+${de.bonus}%)` : ''} · best: ${de.best}`]);
  else if (des.length && TSD.has(333)) rows.push(['-'], ['dem', 'Gear that disenchants into this']);
  if (key) rows.push(['alert', 'Set alert…']);
  rows.push(['-'], ['copy', 'Copy name for AH search']);
  if (id) rows.push(['wh', 'Open on Wowhead']);
  const m = document.createElement('div'); m.id = 'imenu'; m.className = 'imenu';
  m.innerHTML = `<div class="it">${esc(nm)}</div>` + rows.map(([a, l, off]) => a === '-' ? '<hr>' : `<button data-im="${esc(a)}"${off ? ' disabled' : ''}>${esc(l)}</button>`).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.min(e.clientX, innerWidth - r.width - 6) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - r.height - 6) + 'px';
  const P = S.focus;
  m.addEventListener('mousedown', ev => ev.stopPropagation());
  m.addEventListener('click', async ev => {
    ev.stopPropagation(); const b = ev.target.closest('button[data-im]'); if (!b) return; const a = b.dataset.im; closeIMenu(); if (SPLIT()) usePane(P);
    if (a === 'chart' || a === 'book' || a === 'ana') { S.chMode = 'item'; S.chView = a === 'book' ? 'book' : 'chart'; openItem(key); if (a === 'ana') analyzeItem(key); return; }
    if (a === 'alert') return openAMenu('new', { k: key, type: 'price', op: 'above', mode: 'once', val: i?.cur ? Math.round(i.cur * 1.15 / 100) * 100 : null });
    if (a === 'coll') { coll.keys.push(key); saveColls(); if (S.tab === 'charts') render(); return; }
    if (a === 'de' && key) { S.chMode = 'item'; S.chView = 'chart'; return openItem(key); }
    if (a === 'de' || a === 'dem') { S.tsSkill = 333; S.tsView = 'de'; S.tsQ = nm; S._tsEnter = true; return setTab('crafting'); }
    if (a.startsWith('ts:')) { const [, sid, v] = a.split(':'); S.tsSkill = +sid; S.tsView = v; S.tsQ = nm; S._tsEnter = true; return setTab('crafting'); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(nm); } catch { const t = document.createElement('textarea'); t.value = nm; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } setStatus(`Copied “${nm}”: paste it into the AH search box in game`); return; }
    if (a === 'wh') window.open('https://www.wowhead.com/forever/item=' + id, '_blank', 'noopener');
  });
});
addEventListener('mousedown', e => { if (!e.target.closest('#imenu')) closeIMenu(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeIMenu(); });
addEventListener('blur', closeIMenu);
addEventListener('wheel', e => { if (!e.target.closest?.('#imenu')) closeIMenu(); }, { passive: true }); // a scroll the page makes by itself (a preview redraw) must not close it

// ===== Events ===============================================================
function setTab(t) { const changed = S.tab !== t; S.tab = t; S._enter = changed; if (SPLIT()) { savePanes(); render(); $('#main').scrollTop = 0; return; } store.set('tab', t); if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t); render(); $('#main').scrollTop = 0; }
function openItem(k) { if (!S.byKey.get(k)) return; S.item = k; store.set('item', k); S.recent = [k, ...S.recent.filter(x => x !== k)].slice(0, 30); store.set('recent', S.recent); S.chQ = ''; setTab('charts'); }
document.addEventListener('click', async e => {
  if (SPLIT()) { const pk = paneOf(e.target); if (pk != null && pk !== S.focus) { S.focus = pk; usePane(pk); navFor(); } usePane(pk ?? S.focus); }
  const t = e.target.closest('button,[data-key],th[data-sort],.tile'); if (!t) return;
  const ds = t.dataset;
  if (t.id === 'split') { closeVMenu(); return toggleSplit(); }
  if (t.id === 'upd') { if (UPD.st === 'ready') { try { await D.update.restart(UPD.file); } catch {} return; } if (SPLIT()) toggleSplit(); setTab('settings'); setTimeout(() => document.getElementById('updates')?.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }), 60); return; }
  if (t.id === 'bell') return openAMenu();
  if (t.id === 'vsave') return openVMenu('save');
  if (t.id === 'vlist') return openVMenu('list');
  if (ds.pmax != null) { S.focus = +ds.pmax; return toggleSplit(); }
  if (ds.tab) return setTab(ds.tab);
  if (ds.jump) { document.getElementById(ds.jump)?.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); return; }
  if (ds.theme) { applyTheme(ds.theme); charts.forEach(o => o.drawn = true); return renderAll(); }
  if (ds.tog) { S[ds.tog] = !S[ds.tog]; store.set(ds.tog, S[ds.tog]); return renderAll(); }
  for (const [k, sk] of [['tf', 'tf'], ['nwtf', 'nwtf'], ['trtf', 'trtf'], ['lgtf', 'lgtf'], ['ctf', 'collTf']]) if (ds[k]) { S[sk] = ds[k]; store.set(sk, ds[k]); return render(); }
  if (ds.wl) { S.wlMode = ds.wl; S.wlLimit = 300; return render(); }
  if (ds.trv) { S.trView = ds.trv; return render(); }
  if (ds.chv) { S.chView = ds.chv; return render(); }
  if (ds.chm) { S.chMode = ds.chm; store.set('chMode', ds.chm); return render(); }
  if (ds.cm) { S.collMode = ds.cm; return render(); }
  if (ds.ts) { S.tsSkill = +ds.ts; S.tsQ = ''; S._tsEnter = true; store.set('tsSkill', S.tsSkill); savePanes(); render(); S._tsEnter = false; return; }
  if (ds.tsv) { S.tsView = ds.tsv; S._tsEnter = true; render(); S._tsEnter = false; return; }
  if (ds.tshm) { S.tsHaveMode = ds.tshm; return render(); }
  if (ds.tsopt) { store.set(ds.tsopt, !store.get(ds.tsopt, true)); return render(); }
  if (ds.tsb) { S.tsBasis = ds.tsb; store.set('tsBasis', ds.tsb); return render(); }
  if (ds.tsretry) { S._tsErr = null; store.set('tsWait2', 0); return render(); }
  if (ds.tsr) { const id = +ds.tsr, old = TSD.get(id); t.textContent = 'refreshing…'; try { const v = await tsLoad(id, true); const df = old ? tsDiff(old, v) : ''; TSS.changed = df ? [SKILL.get(id).n + ' ' + df] : []; await tsSave(); } catch {} return render(); }
  if (ds.sort) { S.wlSort = [ds.sort, S.wlSort[0] === ds.sort ? -S.wlSort[1] : (['n', 'cat', 'sig', 'delta'].includes(ds.sort) ? 1 : -1)]; store.set('wlSort', S.wlSort); return render(); }
  if (ds.coll) { S.coll = +ds.coll; S.analysis = null; return render(); }
  if (ds.colladd) { S.colls[S.coll].keys.push(ds.colladd); saveColls(); S.collQ = ''; return render(); }
  if (ds.collrm) { const c = S.colls[S.coll]; c.keys = c.keys.filter(k => k !== ds.collrm); saveColls(); return render(); }
  if (ds.aset) { const it = S.byKey.get(ds.aset); return openAMenu('new', { k: ds.aset, type: 'price', op: 'above', mode: 'once', val: it?.cur ? Math.round(it.cur * 1.15 / 100) * 100 : null }); }
  if (ds.acoll) return openAMenu('new', { coll: S.colls[S.coll]?.name, type: 'group', op: 'up', val: 10, mode: 'once' });
  if (ds.addcoll) { const c = S.colls[S.coll] || S.colls[0]; if (!c.keys.includes(ds.addcoll)) c.keys.push(ds.addcoll); saveColls(); t.textContent = '✓ In ' + c.name; return; }
  if (ds.open) return loadPath(ds.open);
  if (ds.set) { const v = !store.get(ds.set, ds.def === '1'); store.set(ds.set, v); if (ds.set === 'tray' && D?.tray) { if (v) { try { await D.permissions.request(['menu-bar']); await setTray(); } catch { store.set('tray', false); } } else D.tray.remove().catch(() => {}); } if (ds.set === 'notify' && v && D?.notification) { try { const r = await D.permissions.request(['notifications']); if (r.notifications !== 'granted') store.set('notify', false); } catch { store.set('notify', false); } } return render(); }
  const act = ds.act;
  if (act === 'more') { S.wlLimit += 300; return render(); }
  if (act === 'analyze') return analyzeColl();
  if (act === 'analyzeitem') return analyzeItem(ds.ak);
  if (act === 'newcoll' || act === 'renamecoll') {
    const el = $('#collname'); el.innerHTML = `<div class="row2"><input class="in np" id="cname" style="flex:1" placeholder="Collection name" value="${act === 'renamecoll' ? esc(S.colls[S.coll].name) : ''}"><button class="btn" id="cok">OK</button></div>`;
    const inp = $('#cname'); inp.focus();
    const ok = () => { const v = inp.value.trim(); if (!v) return; if (act === 'newcoll') { S.colls.push({ name: v, keys: [] }); S.coll = S.colls.length - 1; } else S.colls[S.coll].name = v; saveColls(); render(); };
    $('#cok').onclick = ok; inp.onkeydown = ev => { if (ev.key === 'Enter') ok(); }; return;
  }
  if (act === 'delcoll') { const el = $('#collname'); el.innerHTML = `<div class="row2"><span class="s">Delete “${esc(S.colls[S.coll].name)}”?</span><button class="btn" id="cdel">Delete</button></div>`; $('#cdel').onclick = () => { S.colls.splice(S.coll, 1); S.coll = 0; saveColls(); render(); }; return; }
  if (act === 'ddpick' || act === 'ddreset' || act === 'ddgo') {
    let to = act === 'ddreset' ? DATA_DEF : act === 'ddgo' ? ($('#ddin')?.value || '') : await D.dialog.pickFolder(DIR());
    if (!to) return; return ddMove(to);
  }
  if (act === 'updcheck') return updCheck();
  if (act === 'upddl') return updDownload();
  if (act === 'updgo') { try { await D.update.restart(UPD.file); } catch (e) { UPD.st = 'error'; UPD.err = String(e.message || e); updDraw(); } return; }
  if (act === 'tsfclear') { for (const k of ['tsfp', 'tsfm', 'tsfc']) { S[k] = ''; store.set(k, ''); } return render(); }
  if (act === 'change') { if (hasFs()) { store.set('path', null); S.R = null; S.info = null; S.file = null; setTab('start'); } else { const i = document.createElement('input'); i.type = 'file'; i.accept = '.lua,.bak'; i.onchange = () => i.files[0] && loadFile(i.files[0]); i.click(); } return; }
  if (t.id === 'reload') return reload();
  if (ds.key && (t.tagName !== 'BUTTON' || t.closest('.list'))) return openItem(ds.key);
});
document.addEventListener('mouseover', e => { const r = e.target.closest('tr[data-prev]'); if (!r) return; const pk = paneOf(r); clearTimeout(prevTimer); prevTimer = setTimeout(() => { if (SPLIT()) usePane(pk); preview(r.dataset.key); }, 90); });
let qT = 0;
document.addEventListener('input', e => {
  const id = e.target.id; const v = e.target.value;
  const map = { wlq: 'wlQ', trq: 'trQ', chq: 'chQ', collq: 'collQ', tsq: 'tsQ', tsfp: 'tsfp', tsfm: 'tsfm', tsfc: 'tsfc' }; if (!map[id]) return; if (/^tsf/.test(id)) store.set(id, v);
  const pk = paneOf(e.target); if (SPLIT()) usePane(pk);
  S[map[id]] = v; clearTimeout(qT); qT = setTimeout(() => { if (SPLIT()) usePane(pk); const pos = e.target.selectionStart; QUIET = Date.now() + 1500; S._enter = false; render(); const el = $('#' + id); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }, 200);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.ptab != null) { const k = +t.dataset.ptab; S.focus = k; usePane(k); navFor(); return setTab(t.value); }
  if (t.id === 'tssel') { if (SPLIT()) usePane(paneOf(t)); S.tsSkill = +t.value || null; S._tsEnter = true; savePanes(); render(); S._tsEnter = false; return; }
  if (t.id === 'tswho') { if (SPLIT()) usePane(paneOf(t)); S.tsWho = t.value; store.set('tsWho', t.value); return render(); }
  if (t.id === 'chsel') { if (SPLIT()) usePane(paneOf(t)); return openItem(t.value); }
});
addEventListener('beforeunload', savePanes);
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === '\\' && S.R) { e.preventDefault(); toggleSplit(); } });
$('#realm').onchange = e => { S.rk = e.target.value; loadRealm(); };
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (!SPLIT() && h && h !== S.tab && TABS.some(t => t[0] === h)) setTab(h); });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) loadFile(f); });

initDesktop().then(loadColls).then(loadViews).then(loadAlerts).then(tsBoot).then(updBoot);
window.__midas = { S, loadFile, parseText };
}
