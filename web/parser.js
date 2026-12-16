// Parses a WoW SavedVariables file (a list of `Name = <lua value>` lines) into
// plain JS values. Tables with only positional values become arrays, all other
// tables become null-prototype objects keyed by string.
function parseSavedVariables(src) {
  let i = 0; const n = src.length; const out = Object.create(null);
  const err = m => { const ln = src.slice(0, i).split('\n').length; throw new Error(m + ' at line ' + ln); };
  function ws() {
    for (;;) {
      const c = src.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) { i++; continue; }
      if (c === 45 && src.charCodeAt(i + 1) === 45) { // -- comment
        if (src.charCodeAt(i + 2) === 91 && src.charCodeAt(i + 3) === 91) { const e = src.indexOf(']]', i); i = e < 0 ? n : e + 2; continue; }
        const e = src.indexOf('\n', i); i = e < 0 ? n : e + 1; continue;
      }
      return;
    }
  }
  function str() {
    const q = src.charCodeAt(i++); let s = '', st = i;
    for (;;) {
      if (i >= n) err('Unclosed string');
      const c = src.charCodeAt(i);
      if (c === q) { s += src.slice(st, i); i++; return s; }
      if (c === 92) {
        s += src.slice(st, i); i++;
        const e = src[i];
        if (e >= '0' && e <= '9') { let d = ''; while (d.length < 3 && src[i] >= '0' && src[i] <= '9') d += src[i++]; s += String.fromCharCode(+d); st = i; continue; }
        s += ({ n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', '\n': '\n' })[e] ?? e; i++; st = i; continue;
      }
      i++;
    }
  }
  function longStr() { const e = src.indexOf(']]', i); const s = src.slice(i + 2, e); i = e + 2; return s; }
  function num() {
    const st = i;
    while (i < n) { const c = src[i]; if ((c >= '0' && c <= '9') || c === '.' || c === '-' || c === '+' || c === 'e' || c === 'E' || c === 'x' || c === 'X' || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) i++; else break; }
    const t = src.slice(st, i); const v = /^-?0x/i.test(t) ? parseInt(t, 16) : Number(t);
    if (Number.isNaN(v)) err('Bad number ' + t); return v;
  }
  function ident() { const st = i; while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++; return src.slice(st, i); }
  function value() {
    ws(); const c = src[i];
    if (c === '{') return table();
    if (c === '"' || c === "'") return str();
    if (c === '[' && src[i + 1] === '[') return longStr();
    if (c === '-' || c === '.' || (c >= '0' && c <= '9')) {
      if (src.startsWith('-inf', i)) { i += 4; return -Infinity; }
      if (src.startsWith('-nan', i)) { i += 4; return NaN; }
      return num();
    }
    const w = ident();
    if (w === 'true') return true; if (w === 'false') return false; if (w === 'nil') return null;
    if (w === 'inf') return Infinity; if (w === 'nan') return NaN;
    err('Unexpected ' + JSON.stringify(src.slice(i, i + 12)));
  }
  function table() {
    i++; const obj = Object.create(null); let arr = [], pos = 1, hasKeys = false;
    for (;;) {
      ws(); const c = src[i];
      if (c === '}') { i++; break; }
      let key = null;
      if (c === '[' && src[i + 1] !== '[') { i++; key = value(); ws(); if (src[i] !== ']') err('Expected ]'); i++; ws(); if (src[i] !== '=') err('Expected ='); i++; }
      else if (/[A-Za-z_]/.test(c)) { const save = i; const w = ident(); ws(); if (src[i] === '=' && src[i + 1] !== '=') { i++; key = w; } else i = save; }
      const v = value();
      if (key === null) { if (arr) arr.push(v); obj[pos++] = v; }
      else {
        if (typeof key === 'number' && arr && key === arr.length + 1 && v !== null) { arr.push(v); pos = key + 1; }
        else if (v !== null) { hasKeys = true; arr = null; }
        if (v !== null) obj[key] = v;
      }
      ws(); if (src[i] === ',' || src[i] === ';') i++;
    }
    return arr && !hasKeys && arr.length ? arr : obj;
  }
  for (;;) {
    ws(); if (i >= n) break;
    const name = ident(); if (!name) err('Expected a name');
    ws(); if (src[i] !== '=') err('Expected = after ' + name); i++;
    out[name] = value();
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = parseSavedVariables;
