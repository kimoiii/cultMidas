# Third-party notices

## Midas (the addon)
cultMidas reads the SavedVariables file written by **Midas**, the WoW: Forever
auction house addon by Rebo (https://github.com/RebboLOL/Midas). Midas is released
under the MIT License. cultMidas is an independent viewer that reads the file format. The one
part taken from Midas is its disenchanting table (item level bands, results, odds and counts, from
`Midas/Crafting.lua`, Midas 1.4.4), used under the MIT License. Its license (Copyright (c) 2026 Rebo) is included in `licenses/Midas-LICENSE`.

## wow-classic-items
`web/items.json` is built from the npm package wow-classic-items by Nakroma
(MIT License). Full text: `web/items-LICENSE.md`.

## Inter
Fonts in `web/fonts/` are Inter by Rasmus Andersson, SIL Open Font License 1.1.
Full text: `web/fonts/OFL.txt`.

## Electron
The Windows app is built with Electron (MIT License) and electron-builder (MIT License).

## Data read at runtime
- Recipe lists: wowforevertalents.com. A snapshot ships as
  `web/tradeskills-seed.json.gz` so the Tradeskills tab works without a first download.
- Item icons and tooltips: Wowhead (wowhead.com), with outof.games as a fallback.
  These are fetched live and cached on the user's PC; none are included here.
World of Warcraft and its item names and icons are trademarks of Blizzard Entertainment.
