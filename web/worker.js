// cultMidas worker: parses Midas.lua and answers the window's questions.
// parseSavedVariables (parser.js) is prepended when the page builds the worker.
let DB = null, UP = null, CACHE = {}, IDB = null;
function loadItems(j) { if (!j || IDB) return; IDB = { cats: j.cats, m: new Map() }; for (const r of j.rows.split(';')) { const p = r.split(','); IDB.m.set(parseInt(p[0], 36), [+p[1], parseInt(p[2], 36), parseInt(p[3] || '0', 36)]); } }
const DAY0 = new Date(2020, 0, 1).getTime() / 1000;
const QCOL = ['#9d9d9d', '#ffffff', '#1eff00', '#0070dd', '#a335ee', '#ff8000', '#e6cc80', '#00ccff'];
const CLASS = { 0: 'Consumable', 1: 'Container', 2: 'Weapon', 3: 'Gem', 4: 'Armor', 5: 'Reagent', 6: 'Projectile', 7: 'Trade Goods', 9: 'Recipe', 11: 'Quiver', 12: 'Quest', 13: 'Key', 15: 'Miscellaneous', 16: 'Glyph', 17: 'Battle Pet' };
const SUB7 = { 1: 'Parts', 2: 'Explosives', 3: 'Devices', 4: 'Jewelcrafting', 5: 'Cloth', 6: 'Leather', 7: 'Metal & Stone', 8: 'Cooking', 9: 'Herb', 10: 'Elemental', 11: 'Other', 12: 'Enchanting' };
const SUB0 = { 1: 'Potions', 2: 'Elixirs', 3: 'Flasks', 4: 'Scrolls', 5: 'Food & Drink', 6: 'Item Enhancement', 7: 'Bandages', 8: 'Other' };
const isObj = v => v && typeof v === 'object';
const list = v => Array.isArray(v) ? v : isObj(v) ? Object.keys(v).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b).map(k => v[k]) : [];
const median = a => { const n = a.length; if (!n) return 0; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const dec36 = s => parseInt(s, 36);

function idOf(key) { const m = /^(?:g:|gr:|p:)?(\d+)/.exec(String(key)); return m ? +m[1] : null; }
function nameOf(key) {
  const id = idOf(key); const k = String(key);
  let n = (DB.names && DB.names[id]) || (UP.names && UP.names[id]);
  if (!n && DB.trade && DB.trade.log) { CACHE.tn = CACHE.tn || buildTradeNames(); n = CACHE.tn[id]; }
  if (k.startsWith('p:')) return n || 'Pet #' + id;
  n = n || 'Item #' + id;
  if (k.startsWith('gr:')) n += ' ' + k.split(':').slice(2).join(':');
  return n;
}
function buildTradeNames() { const m = {}; for (const e of list(DB.trade.log)) if (e && e.id && e.name) m[e.id] = e.name; return m; }
function qualityOf(key) { const id = idOf(key); let q = UP.quality && UP.quality[id]; if (q == null && IDB) { const e = IDB.m.get(id); if (e) q = e[0]; } return q == null ? null : QCOL[q] || null; }
function categoryOf(key) {
  const meta = UP.meta && UP.meta[idOf(key)];
  if (!meta) { const e = IDB && IDB.m.get(idOf(key)); return e ? IDB.cats[e[1]] : ''; }
  const p = String(meta).split(':'); const c = +p[1], s = +p[2];
  const cn = CLASS[c] || ''; const sn = c === 7 ? SUB7[s] : c === 0 ? SUB0[s] : '';
  return sn ? cn + ' · ' + sn : cn;
}
function seriesOf(rk, key) {
  const it = DB.realms && DB.realms[rk] && DB.realms[rk][key]; if (!isObj(it)) return [];
  const out = [];
  for (const d in it) { const r = it[d]; if (isObj(r) && r.low > 0) out.push({ d: +d, low: r.low, qty: r.qty || 0, cur: r.cur || r.low, ts: r.ts || 0, quick: !!r.quick }); }
  if (Array.isArray(it)) return out; // never: days are not 1-based
  return out.sort((a, b) => a.d - b.d);
}
// Midas M.Floor7: median of daily lows over the 7 (then 14) days up to `upto`
function floor7(rows, upto) {
  for (const span of [7, 14]) { const lows = rows.filter(r => r.d > upto - span && r.d <= upto).map(r => r.low).sort((a, b) => a - b); if (lows.length >= 2) return median(lows); }
  let best = null; for (const r of rows) if (r.d <= upto) best = r.low; return best;
}
// Midas M.DemandBase, simplified: recency-weighted mean of the 14-day lows with
// no-demand spikes (> median x 1.5) and dips (< median / 1.5) trimmed out.
function fairAt(rows, upto, hl) {
  const win = rows.filter(r => r.d > upto - 14 && r.d <= upto);
  if (win.length < 4) return floor7(rows, upto);
  const med = median(win.map(r => r.low).sort((a, b) => a - b));
  let sw = 0, sv = 0;
  for (const r of win) { if (r.low > med * 1.5 || r.low < med / 1.5) continue; const w = Math.pow(0.5, (upto - r.d) / hl); sw += w; sv += w * r.low; }
  return sw ? sv / sw : floor7(rows, upto);
}
function halflife() { const h = +(DB.config && DB.config.fairHalflife); return h >= 2 && h <= 14 ? h : 7; }
// Midas M.DisenchantBonus (1.4.9+): extra percent of materials a buff gives on uncommon gear, 0 when unset
function deBonus() { const v = +(DB.config && DB.config.deBonus); return v > 0 ? Math.min(100, Math.round(v)) : 0; }
function charsOf(rk) {
  const out = [];
  for (const k in (DB.chars || {})) { const c = DB.chars[k]; if (!isObj(c)) continue; if (c.scope && c.scope !== rk) continue; out.push({ key: k, c }); }
  return out;
}
function ownedMap(rk) {
  const own = {};
  for (const { c } of charsOf(rk)) for (const b of ['bags', 'bank', 'mail']) { const t = c[b]; if (isObj(t)) for (const id in t) if (typeof t[id] === 'number') own[id] = (own[id] || 0) + t[id]; }
  return own;
}
function lastDayOf(rk) {
  let ld = -1; const st = DB.realms[rk] || {};
  for (const k in st) { const it = st[k]; if (!isObj(it)) continue; for (const d in it) { const r = it[d]; if (+d > ld && isObj(r) && !r.quick) ld = +d; } }
  return ld;
}

function info() {
  const realms = [];
  for (const rk in (DB.realms || {})) { const n = isObj(DB.realms[rk]) ? Object.keys(DB.realms[rk]).length : 0; realms.push({ rk, n, neutral: / Neutral$/.test(rk), last: lastDayOf(rk) }); }
  realms.sort((a, b) => (a.neutral - b.neutral) || (b.last - a.last) || (b.n - a.n));
  const cfg = DB.config || {};
  return { realms, lastIngest: cfg.lastIngest || 0, scanDays: cfg.scanDays || 0, addon: UP.addon || '', chars: Object.keys(DB.chars || {}).length, hl: halflife(), deBonus: deBonus(), hasLedger: !!(DB.ledger && DB.ledger.d), groups: list(cfg.watchGroups).filter(g => typeof g === 'string'), groupOf: JSON.parse(JSON.stringify(cfg.watchGroupOf || {})) };
}

function realm(rk) {
  const hl = halflife(); const st = DB.realms[rk] || {}; const lastDay = lastDayOf(rk);
  const live = (DB.live && DB.live[rk]) || {}; const watch = DB.watch || {}; const own = ownedMap(rk);
  const items = []; const fairNow = {};
  for (const key in st) {
    const rows = seriesOf(rk, key); if (!rows.length) continue;
    const last = rows[rows.length - 1]; const lv = live[key];
    let cur = last.cur, curTs = last.ts, isLive = false;
    if (isObj(lv) && lv.p > 0 && (lv.ts || 0) > last.ts) { cur = lv.p; curTs = lv.ts; isLive = true; }
    const fair = fairAt(rows, last.d, hl); fairNow[key] = fair;
    let qs = 0, qn = 0; for (const r of rows) if (r.d > last.d - 60) { qs += r.qty; qn++; }
    const listed = last.d >= lastDay || isLive;
    const delta = fair ? cur / fair - 1 : null;
    const id = idOf(key);
    items.push({ k: key, id, n: nameOf(key), q: qualityOf(key), cat: categoryOf(key), cur, curTs, live: isLive, fair, f7: floor7(rows, last.d), delta, qty: listed ? (isLive && lv.q != null ? lv.q : last.qty) : 0, avgQty: qn ? qs / qn : 0, days: rows.length, lastD: last.d, listed, w: watch[key] === true || watch[id] === true, own: (String(id) === key ? own[id] : 0) || 0 });
  }
  // watched items with no price row at all: not listed
  for (const wk in watch) { if (watch[wk] !== true || st[wk]) continue; const id = idOf(wk); items.push({ k: wk, id, n: nameOf(wk), q: qualityOf(wk), cat: categoryOf(wk), cur: null, fair: null, f7: null, delta: null, qty: 0, avgQty: 0, days: 0, lastD: -1, listed: false, w: true, own: own[id] || 0 }); }
  // net worth
  const nwT = (DB.nw && DB.nw[rk]) || {}; const nw = [];
  for (const d in nwT) { const s = nwT[d]; if (isObj(s) && typeof s.t === 'number') nw.push({ d: +d, t: s.t, m: s.m || 0, c: s.c || {}, ch: s.chars || {} }); }
  nw.sort((a, b) => a.d - b.d);
  const nwi = list(DB.nwi && DB.nwi[rk]).filter(p => isObj(p) && p.t != null).map(p => ({ ts: p.ts, t: p.t, c: p.c || {} }));
  const invOf = c => { const out = {}; for (const b of ['bags', 'bank', 'mail']) { const t = c[b]; if (isObj(t)) for (const id in t) if (typeof t[id] === 'number') out[id] = (out[id] || 0) + t[id]; } return out; };
  // recipes a character knows (Midas 1.4.4+ reads them when a profession window opens)
  const knownOf = key => { const k = isObj(DB.crafts) && DB.crafts[key]; if (!isObj(k)) return null; const ids = t => isObj(t) ? Object.keys(t).filter(x => t[x]).map(Number) : []; return { items: ids(k.items), ench: ids(k.ench) }; };
  const chars = charsOf(rk).map(({ key, c }) => ({ key, name: c.name || key.split('-')[0], money: c.money || 0, dead: !!c.dead, inv: invOf(c), loc: { bags: isObj(c.bags) ? c.bags : {}, bank: isObj(c.bank) ? c.bank : {}, mail: isObj(c.mail) ? c.mail : {} }, invTs: Math.max(c.bagsTs || 0, c.bankTs || 0, c.mailTs || 0), bank: !!c.bankTs, known: knownOf(key) }));
  // trades
  const trades = [];
  for (const e of list(DB.trade && DB.trade.log)) {
    if (!isObj(e) || (e.realm && e.realm !== rk)) continue;
    const key = String(e.id); const rows = st[key] ? seriesOf(rk, key) : null;
    const unit = e.count ? (e.gross || 0) / e.count : 0;
    const fd = rows && rows.length ? fairAt(rows, e.day != null ? e.day : Math.floor((e.ts - DAY0) / 86400), hl) : null;
    trades.push({ ts: e.ts || 0, kind: e.kind || '', id: e.id, k: key, n: e.name || nameOf(key), q: qualityOf(key), count: e.count || 0, gross: e.gross || 0, fee: e.fee || 0, net: e.net || 0, unit, vf: fd && unit ? unit / fd - 1 : null, char: e.char || '', partner: e.partner || '', src: e.src || 'ah' });
  }
  trades.sort((a, b) => b.ts - a.ts);
  const alerts = (DB.alerts && DB.alerts[rk]) || {};
  const book = DB.book && DB.book[rk];
  return { rk, lastDay, items, nw, nwi, chars, trades, alerts: JSON.parse(JSON.stringify(alerts)), bookTs: (book && book.ts) || (DB.depth && DB.depth[rk] && DB.depth[rk].ts) || 0, ledger: ledger(rk) };
}

function decodeTail(s) {
  const out = []; let base = 0, body = s; const m = /^(\w+)\|(.*)$/s.exec(s);
  if (m) { base = dec36(m[1]); body = m[2]; }
  let prev = 0;
  for (const seg of body.split(';')) {
    const p = /^(\w+),(\w+),(\w+)/.exec(seg); if (!p) continue;
    const ts = (m ? base : prev) + (dec36(p[1]) || 0); prev = ts;
    out.push({ ts, low: Math.max(1, dec36(p[2]) || 1), qty: dec36(p[3]) || 0 });
  }
  return out;
}
function bookOf(rk, id) {
  const b = (DB.book && DB.book[rk]) || (DB.depth && DB.depth[rk]); if (!b || !isObj(b.items)) return null;
  const v = b.items[id]; let auctions = 0, listed = 0; const offers = [];
  if (typeof v === 'string') {
    let p = 0; v.split(',').forEach((part, i) => {
      if (i === 0) auctions = dec36(part) || 0; else if (i === 1) listed = dec36(part) || 0;
      else { const m = /^(\w+):(\w+):(\w+)$/.exec(part); if (m) { p += dec36(m[1]) || 0; offers.push([p, dec36(m[2]) || 0, dec36(m[3]) || 0]); } }
    });
  } else if (v) { const f = list(v); auctions = f[0] || 0; for (let i = 1; i + 2 < f.length + 1; i += 3) if (f[i] != null) offers.push([f[i], f[i + 1] || 0, f[i + 2] || 0]); listed = (b.qty && b.qty[id]) || offers.reduce((s, o) => s + o[1], 0); }
  else return null;
  return { ts: b.ts || 0, auctions, listed, offers };
}
function item(rk, key) {
  const hl = halflife(); const rows = seriesOf(rk, key); const id = idOf(key);
  const fair = rows.map(r => [r.d, fairAt(rows, r.d, hl)]);
  const ma = rows.map(r => [r.d, floor7(rows, r.d)]);
  let tail = []; const s2 = DB.intra2 && DB.intra2[rk] && DB.intra2[rk][key];
  if (typeof s2 === 'string') tail = decodeTail(s2);
  else { const leg = DB.intra && DB.intra[rk] && DB.intra[rk][key]; tail = list(leg).filter(isObj).map(e => ({ ts: e.ts, low: e.low, qty: e.qty || 0 })); }
  const neutral = seriesOf(rk.replace(/ (Alliance|Horde)$/, '') + ' Neutral', key);
  const al = DB.alerts && DB.alerts[rk] && DB.alerts[rk][key];
  return { key, rows: rows.map(r => [r.d, r.low, r.qty, r.cur]), fair, ma, tail, book: bookOf(rk, id), neutral: neutral.map(r => [r.d, r.low]), alert: isObj(al) ? { below: al.below || null, above: al.above || null } : null };
}

// Ledger: d[realm][day][char].v[cat] = copper; mo[realm][month][char].v (older days folded)
function ledger(rk) {
  const L = DB.ledger; if (!isObj(L) || !isObj(L.d)) return null;
  const days = []; const r = L.d[rk] || {};
  for (const d in r) { const byChar = r[d]; if (!isObj(byChar)) continue; for (const ck in byChar) { const c = byChar[ck]; if (isObj(c) && isObj(c.v)) days.push({ d: +d, ck, v: Object.assign({}, c.v) }); } }
  const since = []; for (const ck in (L.since || {})) since.push(L.since[ck]);
  return { days, since: since.length ? Math.min(...since) : 0 };
}

// Trend analysis for a collection. Each item's prices are indexed to its own
// mean so cheap and expensive items weigh the same.
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function analyze(rk, keys) {
  const items = [], wdAll = Array.from({ length: 7 }, () => []), hrAll = Array.from({ length: 8 }, () => []);
  for (const key of keys) {
    const rows = seriesOf(rk, key); if (rows.length < 3) { items.push({ key, n: nameOf(key), q: qualityOf(key), few: true, days: rows.length }); continue; }
    const last = rows[rows.length - 1];
    const recent = rows.filter(r => r.d > last.d - 30);
    // trend: least squares on ln(low) over the last 30 days -> % per week
    let slope = 0, r2 = 0;
    if (recent.length >= 4) {
      const xs = recent.map(r => r.d), ys = recent.map(r => Math.log(r.low)); const n = xs.length;
      const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
      let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
      const b = sxx ? sxy / sxx : 0; slope = Math.exp(b * 7) - 1; r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
    }
    const lows = recent.map(r => r.low); const mean = lows.reduce((a, b) => a + b, 0) / lows.length;
    const sd = Math.sqrt(lows.reduce((a, b) => a + (b - mean) ** 2, 0) / lows.length);
    const sorted = [...lows].sort((a, b) => a - b);
    const p25 = sorted[Math.floor((sorted.length - 1) * 0.25)], p75 = sorted[Math.ceil((sorted.length - 1) * 0.75)];
    // weekday profile from all daily lows (index = low / 7-day centred median)
    const wd = Array.from({ length: 7 }, () => []);
    for (let i = 0; i < rows.length; i++) {
      const win = rows.filter(r => Math.abs(r.d - rows[i].d) <= 3).map(r => r.low).sort((a, b) => a - b); if (win.length < 3) continue;
      const idx = rows[i].low / median(win); const w = new Date(2020, 0, 1 + rows[i].d).getDay(); wd[w].push(idx); wdAll[w].push(idx);
    }
    // time-of-day profile from the intraday tail (3-hour windows, local time)
    const hr = Array.from({ length: 8 }, () => []);
    const it = item(rk, key); const tail = it.tail;
    if (tail.length >= 6) { const tm = median(tail.map(p => p.low).sort((a, b) => a - b)); for (const p of tail) { const h = Math.floor(new Date(p.ts * 1000).getHours() / 3); hr[h].push(p.low / tm); hrAll[h].push(p.low / tm); } }
    const prof = a => a.map(v => v.length ? { m: v.reduce((x, y) => x + y, 0) / v.length, n: v.length } : null);
    items.push({ key, n: nameOf(key), q: qualityOf(key), days: rows.length, cur: last.cur || last.low, mean, cv: mean ? sd / mean : 0, p25, p75, slope, r2, vsMean: mean ? (last.cur || last.low) / mean - 1 : 0, wd: prof(wd), hr: prof(hr), fair: fairAt(rows, last.d, halflife()) });
  }
  const prof = a => a.map(v => v.length ? { m: v.reduce((x, y) => x + y, 0) / v.length, n: v.length } : null);
  return { items, wd: prof(wdAll), hr: prof(hrAll), WD };
}

onmessage = e => {
  const m = e.data;
  try {
    if (m.t === 'parse') {
      loadItems(m.items); const r = parseSavedVariables(m.text); m.text = null;
      if (!isObj(r.MidasDB)) throw new Error('This file has no MidasDB in it. Pick the Midas.lua in WTF\\Account\\<account>\\SavedVariables.');
      DB = r.MidasDB; UP = isObj(r.MidasUplinkDB) ? r.MidasUplinkDB : {}; CACHE = {};
      DB.realms = DB.realms || {};
      postMessage({ id: m.id, ok: info() });
    } else if (m.t === 'realm') postMessage({ id: m.id, ok: realm(m.rk) });
    else if (m.t === 'item') postMessage({ id: m.id, ok: item(m.rk, m.key) });
    else if (m.t === 'multi') postMessage({ id: m.id, ok: m.keys.map(k => { const it = item(m.rk, k); return { key: k, n: nameOf(k), q: qualityOf(k), rows: it.rows, tail: it.tail, fair: it.fair }; }) });
    else if (m.t === 'analyze') postMessage({ id: m.id, ok: analyze(m.rk, m.keys) });
  } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
};
