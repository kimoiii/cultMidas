# cultMidas

**An unofficial desktop companion for the [Midas](https://github.com/RebboLOL/Midas) auction house addon for WoW: Forever.**

cultMidas opens the data Midas saves (`Midas.lua`) and shows it outside the game, styled like the addon's own window:
watchlist, net worth, trades, ledger, item price charts, collections with trend analysis, and a Tradeskills tab with
recipes, ingredients, gathered items and crafting profit priced from your own scans.

> Midas is made by **Rebo**. This project is not made by, or affiliated with, Rebo or the Midas addon.
> Please report problems with cultMidas here, not to Rebo.
>
> **Get the original Midas addon:** [GitHub](https://github.com/RebboLOL/Midas) · [CurseForge](https://www.curseforge.com/wow/addons/midas). cultMidas needs it installed in game.

![cultMidas: unofficial companion for the Midas addon](docs/images/1-what-is-this.png)
![How cultMidas works](docs/images/2-how-it-works.png)
![Collections and trend analysis](docs/images/3-analysis.png)
![Tradeskills, net worth and split view](docs/images/4-crafting-portfolio.png)

## Download

Get the newest `cultMidas-<version>-portable.exe` (or the zip) from the
[Releases](../../releases/latest) page. It's a portable app: nothing gets installed.

## First run

1. Double-click `cultMidas-<version>-portable.exe`.
2. **Windows SmartScreen** may say "Windows protected your PC", because the app isn't code-signed.
   Click **More info**, then **Run anyway**.
3. Click **Find my Midas.lua**. It looks in the usual WoW folders, at
   `WTF\Account\<account>\SavedVariables\Midas.lua`. You can also paste the path, or drop the file onto the window.
4. WoW writes that file when you log out or type `/reload`. cultMidas notices and reloads by itself.

cultMidas only **reads** Midas.lua. It never changes it, and your data never leaves your PC.
Watchlist changes stay in game, because WoW overwrites the file on logout.

## Features

- Watchlist, Net Worth, Trades, Ledger and Charts tabs, like the addon.
- Collections: overlay several items' prices and analyse the best days and hours to buy and sell.
- Split view (grid button or `Ctrl+\`): four tabs at once. Save a grid as a view and load it again from the list button.
- Right-click any item: chart, offer book, trend analysis, collection, tradeskill, copy name for the AH search, or Wowhead.
- Tradeskills: every profession plus Cooking, First Aid and Fishing, with profit per craft. Recipes are built in and re-checked weekly.
- Colour themes, item icons and Wowhead tooltips.

Files cultMidas keeps (collections, saved views, recipe updates) are in `Documents\cultMidas`.

## Credits and licenses

- Midas addon by Rebo ([GitHub](https://github.com/RebboLOL/Midas) · [CurseForge](https://www.curseforge.com/wow/addons/midas)), MIT License. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Item data: wow-classic-items (MIT). Fonts: Inter (OFL 1.1). Recipes: wowforevertalents.com. Icons and tooltips: Wowhead.
- cultMidas's own code: [MIT License](LICENSE).
