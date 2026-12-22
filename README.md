<div align="center">

# cultMidas

**Your Midas data, out of game.**<br>
Charts, collections, trend analysis and crafting profit for WoW: Forever.

[![Latest release](https://img.shields.io/github/v/release/kimoiii/cultMidas?label=version&color=e8b34a)](../../releases/latest)
[![Download](https://img.shields.io/badge/download-Windows%20.exe-2b2b2b?logo=windows)](../../releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-5cd178)](LICENSE)
[![Unofficial](https://img.shields.io/badge/Midas%20companion-unofficial-f06459)](#is-this-official)

</div>

> **Unofficial and fan-made.** cultMidas is a companion for **Midas**, the auction house addon by **Rebo**.
> It is not made by, or affiliated with, Rebo or the Midas addon. Please report problems with cultMidas here, not to Rebo.
>
> **Get the original Midas addon:** [GitHub](https://github.com/RebboLOL/Midas) · [CurseForge](https://www.curseforge.com/wow/addons/midas). cultMidas needs it installed in game.

## What's new

### 1.10 · Disenchant bonus
Midas 1.4.9 has a **Disenchant bonus** setting for the extra materials a buff gives, like the Arcane Salvager's camp buff.
cultMidas now reads it and raises the disenchant value of uncommon gear by the same percentage everywhere it shows one:
charts, tooltips, right-click and the Disenchant tab. Set it in game (Midas Settings → Tooltips → Disenchant bonus), then `/reload`.

### 1.9 · What can I craft?
**Tradeskills → 🎒 What can I craft?** checks the bags, bank and mail of every character on the realm (as Midas last saw them)
against every recipe. It lists what you can make right now and how many, plus what you're one or two reagents short of.
Under each reagent you can see **which character has it and where** (bags, bank or mail). Pick one character or all of them.
Vendor reagents like thread and vials can count as owned, and **Only recipes I know** hides recipes your characters haven't
learned (Midas 1.4.4 or newer saves these when you open a profession window).

**Profit filters** too: on the Profit tab, or in What can I craft?, show only recipes that make at least 10g, have at least a
20% margin, or cost no more than 50s to craft. Use any mix of the three.

### 1.8 · Disenchanting
Brought over for the guild's disenchanters: **Rebo** added disenchant results to Midas in 1.4.4 and 1.4.5, and cultMidas now
uses the same table. Big shout out to Rebo for adding it. Pretty cool.

- **Charts**: gear shows what it breaks down into (dust, essence, shards, with odds and counts) and whether to
  **disenchant, sell or vendor** it at today's prices. Dusts, essences and shards show which gear they come from.
- **Tooltips**: the same results at the foot of an item's tooltip (Settings → Disenchant results in tooltips).
- **Right-click** gear for its disenchant value.
- **Tradeskills → Enchanting → Disenchant**: every piece of gear on the AH right now, ranked by what you'd make buying it and
  breaking it down (mats value − 5% AH cut − buyout).

Odds are approximate (community-measured), exactly as in Midas.

### 1.7 · Update from inside the app
No more checking this page for new versions. When one is out, an **Update** button appears at the top of cultMidas (it checks
once a day), or use **Settings → Updates → Check for updates**. One click downloads the new exe next to the old one, checks it
against GitHub's copy, restarts into it and removes the old exe. Your settings and files stay as they are.

### 1.6 · Alerts
A 🔔 next to the grid button glows with a red count when something you're watching moves. Right-click any item (or use
**🔔 Alert** on a chart or collection) and set a rule like *Large Glowing Shard: price rises above 2g*: price above or below an
amount, % vs Fair, % vs the 30-day average, BUY/SELL, new 30-day lows and highs, low supply, or a whole collection moving.
Fire once or every time, with an optional Windows notification. **Clear all** empties the list.

![Alerts in cultMidas 1.6: right-click Set alert, the bell lights up, open the alert, clear all](docs/images/detailed/9-alerts.gif)

<details><summary>Earlier updates</summary>

- **1.5.0** · Choose where cultMidas saves its files (Settings → Save folder).
- **1.4.0** · Renamed to cultMidas; your settings and files carry over.
- **1.3.x** · Saved split-view layouts, right-click item menu, built-in recipes for every tradeskill.

</details>

![cultMidas: unofficial companion for the Midas addon](docs/images/1-what-is-this.png)
![What cultMidas adds to Midas](docs/images/detailed/1-what-cultmidas-adds.png)

## What it does for you

- **See the whole market at a glance**: your watchlist, net worth, trades and ledger on a big screen, not a tiny addon window.
- **Know when to buy and sell**: trend analysis tells you which days and hours an item is usually cheapest and dearest.
- **Find crafts that make gold**: every recipe priced from your own scans, ranked by profit after the AH cut.
- **Watch four things at once**: split the window into four tabs and save layouts you like.
- **Stay in sync with no effort**: `/reload` in game and it refreshes by itself. It never touches your game files.

## Quick start

1. Download `cultMidas-<version>-portable.exe` from [Releases](../../releases/latest). Nothing to install.
2. Open it. If SmartScreen warns you, click **More info**, then **Run anyway**.
3. Click **Find my Midas.lua**, or drop the file onto the window.
4. Scan in game, `/reload`, done.

## What cultMidas adds

### Check the AH without logging in
![Check the AH without logging in](docs/images/2-how-it-works.png)
![Live icons, Wowhead tooltips and auto-reload](docs/images/detailed/2-outside-the-game.png)

### Collections
![Collections: group items and read the whole group](docs/images/detailed/3-collections.png)

### Analyze trends
![Is it cheap right now? Analyze trends](docs/images/detailed/4-item-analysis.png)

### Split view and saved views
![Split view with four tabs, saved as named views](docs/images/detailed/5-split-view-saved-views.gif)

### Right-click menu
![Right-click any item for its chart, analysis, tradeskills, AH search name or Wowhead](docs/images/detailed/6-right-click-menu.png)

### Tradeskills profit
![What should I craft today? Recipes ranked by profit](docs/images/detailed/7-tradeskills-profit.png)

### Themes
![12 colour themes and smooth animations](docs/images/detailed/8-themes.png)

### At a glance

| | |
|---|---|
| **Market tabs** | Watchlist, Net Worth, Trades, Ledger, Charts: laid out like the addon |
| **Collections** | Several items' prices on one chart, with buy and sell zones |
| **Analyze trend** | 30-day trend, usual range, best weekday and hour to buy or sell |
| **Tradeskills** | All professions plus Cooking, First Aid and Fishing, with profit per craft and filters for profit, margin and cost |
| **What can I craft?** | Recipes you can make from your bags, bank and mail, and which character holds each reagent |
| **Split view** | Four tabs at once (`Ctrl+\`), saved layouts |
| **Disenchanting** | What gear breaks down into, disenchant vs sell vs vendor, and gear on the AH worth buying to disenchant (from Midas 1.4.4 by Rebo) |
| **Alerts** | A bell with a glowing count: price above or below an amount, vs Fair, vs the 30-day average, BUY/SELL, 30-day lows and highs, low supply, whole collections |
| **Right-click** | Chart, offer book, analysis, collection, tradeskill, disenchant value, copy name, Wowhead |
| **Looks** | 12 themes, item icons, Wowhead tooltips |
| **Your save folder** | Keeps collections, saved views and recipes in `Documents\cultMidas`, or any folder you pick in Settings |

## FAQ

### Is this official?
No. cultMidas is a fan-made viewer for the cult (guild). Midas itself is made by Rebo; get it on
[GitHub](https://github.com/RebboLOL/Midas) or [CurseForge](https://www.curseforge.com/wow/addons/midas).
Bugs in cultMidas go to this repo's [Issues](../../issues), not to Rebo.

### Do I still need the Midas addon?
Yes. Midas does the scanning in game. cultMidas only reads what Midas saves.

### Does it change my game files or send my data anywhere?
No. It only **reads** Midas.lua and never writes to it. Your data stays on your PC. The only internet use is for
item icons and tooltips (Wowhead) and the weekly recipe check (wowforevertalents.com); icons and tooltips can be switched off.

### How do alerts work?
Right-click any item and pick **Set alert…**, or use the 🔔 button on a chart or collection. Each alert reads like a sentence,
for example *Large Glowing Shard: price rises above 2g*. Alerts are checked every time WoW saves Midas.lua (after a `/reload`
or logout). What matched shows on the bell, with an optional Windows notification. **Clear all** empties the list.

### Can I edit my watchlist here?
No, keep doing that in game. WoW rewrites Midas.lua when you log out, so changes made outside the game would be lost.

### How do I update?
cultMidas checks for new versions once a day and shows an **Update** button at the top when one is out. You can also check any
time in **Settings → Updates**. Updating from 1.6 or older: download 1.7 from [Releases](../../releases/latest) once; after that
it updates itself.

### Why does Windows warn me when I open it?
The exe isn't code-signed, so SmartScreen doesn't know it yet. Click **More info**, then **Run anyway**.

### Where are my collections and saved views kept?
In `Documents\cultMidas` by default, along with recipe updates.

### Can I keep my cultMidas files somewhere else?
Yes. Go to **Settings → Save folder → Choose folder…** and pick any folder, for example on another drive or in a synced folder.
cultMidas copies your files there, checks every copy, and only then switches. Your old copy stays put until you delete it.
**Back to Documents** switches back.

## Credits and licenses

- Midas addon by Rebo ([GitHub](https://github.com/RebboLOL/Midas) · [CurseForge](https://www.curseforge.com/wow/addons/midas)), MIT License. The disenchanting table comes from Midas 1.4.4. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Item data: wow-classic-items (MIT). Fonts: Inter (OFL 1.1). Recipes: wowforevertalents.com. Icons and tooltips: Wowhead.
- cultMidas's own code: [MIT License](LICENSE). Building it yourself: [CONTRIBUTING.md](CONTRIBUTING.md).
