# Midas Desktop

**An unofficial desktop companion for the [Midas](https://github.com/RebboLOL/Midas) auction house addon for WoW: Forever.**

Midas Desktop opens the data Midas saves (`Midas.lua`) and shows it outside the game, styled like the addon's own window:
watchlist, net worth, trades, ledger, item price charts, collections with trend analysis, and a Tradeskills tab with
recipes, ingredients, gathered items and crafting profit priced from your own scans.

> Midas is made by **Rebo**. This project is not made by, or affiliated with, Rebo or the Midas addon.
> Please report problems with Midas Desktop here, not to Rebo.

![Midas Desktop: unofficial companion for the Midas addon](docs/images/1-what-is-this.png)
![How Midas Desktop works](docs/images/2-how-it-works.png)
![Collections and trend analysis](docs/images/3-analysis.png)
![Tradeskills, net worth and split view](docs/images/4-crafting-portfolio.png)

## Download

Get the newest `MidasDesktop-<version>-portable.exe` (or the zip) from the
[Releases](../../releases/latest) page. It's a portable app: nothing gets installed.

## First run

1. Double-click `MidasDesktop-<version>-portable.exe`.
2. **Windows SmartScreen** may say "Windows protected your PC", because the app isn't code-signed.
   Click **More info**, then **Run anyway**.
3. Click **Find my Midas.lua**. It looks in the usual WoW folders, at
   `WTF\Account\<account>\SavedVariables\Midas.lua`. You can also paste the path, or drop the file onto the window.
4. WoW writes that file when you log out or type `/reload`. Midas Desktop notices and reloads by itself.

Midas Desktop only **reads** Midas.lua. It never changes it, and your data never leaves your PC.
Watchlist changes stay in game, because WoW overwrites the file on logout.

## Features

- Watchlist, Net Worth, Trades, Ledger and Charts tabs, like the addon.
- Collections: overlay several items' prices and analyse the best days and hours to buy and sell.
- Split view (grid button or `Ctrl+\`): four tabs at once. Save a grid as a view and load it again from the list button.
- Right-click any item: chart, offer book, trend analysis, collection, tradeskill, copy name for the AH search, or Wowhead.
- Tradeskills: every profession plus Cooking, First Aid and Fishing, with profit per craft. Recipes are built in and re-checked weekly.
- Colour themes, item icons and Wowhead tooltips.

Files Midas Desktop keeps (collections, saved views, recipe updates) are in `Documents\Midas Desktop`.

## Building from source

Needs Node.js 20+.

```sh
cd app
npm ci
npm start          # run it
npm run dist       # build app/out/MidasDesktop-<version>-portable.exe
```

`web/` is the page itself (`web/build.sh` assembles `web/dist`); `app/` is the Electron shell.
To publish a release: **Actions → Release → Run workflow**. It builds the exe on GitHub, tags `v<version>` from `app/package.json`, and attaches the exe and a zip. Pushing a tag like `v1.3.3` does the same.

## Credits and licenses

- Midas addon: Rebo, MIT License. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Item data: wow-classic-items (MIT). Fonts: Inter (OFL 1.1). Recipes: wowforevertalents.com. Icons and tooltips: Wowhead.
- Midas Desktop's own code: [MIT License](LICENSE).
