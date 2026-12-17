#!/bin/sh
# assembles dist/index.html from the parts
set -e
cd "$(dirname "$0")"; mkdir -p dist
{
cat <<'H'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>cultMidas</title>
<meta name="claude:search" content="A desktop viewer for the Midas auction house addon's saved data, styled like the addon's own dark gold window. Pick or auto-find Midas.lua to browse the watchlist, net worth, trades, ledger and item price charts outside the game, and build collections of items whose price lines overlay with a trend analysis of the best days and hours to buy and sell.">
<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access", "menu-bar", "notifications"]}</script>
<link rel="stylesheet" href="app.css">
</head><body>
<div id="win">
<header id="hd"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="8" cy="13" r="7" fill="#f2c14e" stroke="#7a5208"/><circle cx="14" cy="9" r="7" fill="#f6cf62" stroke="#7a5208"/><circle cx="14" cy="9" r="4.4" fill="none" stroke="#9a6a12" stroke-width=".8"/></svg><span class="mark">cultMidas</span><span class="sub">AH Market Analysis</span><span class="st"><select id="realm" aria-label="Realm" hidden></select><span id="last"></span><button id="upd" class="updpill" hidden>Update</button><button id="bell" class="gridbtn bell" hidden title="Alerts" aria-label="Alerts"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="ln" d="M4 11.5V7.2a4 4 0 0 1 8 0v4.3l1.2 1.3H2.8z"/><path class="ln" d="M6.6 14a1.5 1.5 0 0 0 2.8 0"/></svg><i class="bn"></i></button><button id="vsave" class="gridbtn" hidden title="Save this grid as a view" aria-label="Save view"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="ln" d="M4 1.8h8a.7.7 0 0 1 .7.7v11.4L8 10.9l-4.7 3V2.5a.7.7 0 0 1 .7-.7z"/><path class="ln" d="M8 4.3v4M6 6.3h4"/></svg></button><button id="vlist" class="gridbtn" hidden title="Saved views" aria-label="Saved views"><svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true"><path class="ln" d="M2 4h9M2 8h9M2 12h9"/><path class="ln" d="M14 6.5l2.2 2.3 2.2-2.3"/></svg></button><button id="split" class="gridbtn" hidden title="Split view: 4 tabs at once (Ctrl+\)" aria-label="Split view"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="5.2" height="5.2" rx=".8"/><rect x="9.3" y="1.5" width="5.2" height="5.2" rx=".8"/><rect x="1.5" y="9.3" width="5.2" height="5.2" rx=".8"/><rect x="9.3" y="9.3" width="5.2" height="5.2" rx=".8"/></svg></button></span></header>
<nav id="nav"></nav>
<main id="main"><div class="empty">Loading…</div></main>
<footer id="ft"><span id="hint"></span><span class="fr"><span id="fst"></span><button class="btn" id="reload" hidden>Reload</button></span></footer>
</div><div class="tip" id="tip"></div>
<script type="text/plain" id="wsrc">
H
cat parser.js worker.js | sed 's#</script#<\\/script#g'
echo '</script>'
echo '<script src="app.js"></script>'
echo '</body></html>'
} > dist/index.html
cp app.css app.js items.json items-LICENSE.md tradeskills-seed.json.gz dist/ && mkdir -p dist/fonts && cp fonts/* dist/fonts/
ls -la dist
