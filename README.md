# Tarkov Loot Optimiser

![Tarkov Loot Optimiser: the Maps tab with quest pins, kill objectives and favourite items, plus the To do, Weapons, Keys, Items to collect, Hideout and Loot tabs](docs/feature-overview.png)

A Windows desktop app that tells you which Escape from Tarkov items are worth the space in your
bag. Every item is ranked by **roubles per inventory slot**, using live flea market and trader
prices, your PMC level and the game mode you play. It also has:

- **Flea trends:** liquid flea items whose price follows a daily pattern, the best time of day to
  buy and to sell them, and which to buy or sell right now;
- **Quests:** a quest tracker that ticks off quests as you start, finish or fail them in game, by
  reading the game's log files, with the main story's chapters, objectives you tick off as you go
  (and count, like 6/15 cigarettes handed over) or that the app ticks off itself where it can, each
  quest's keys, items, rewards and the wiki's guide and pictures of where to go;
- **To do:** which map to raid next to move your active quests on, each map at a glance and then
  its quests, what to take, and what to hand in, hand over or build before you go;
- **Weapons:** the guns to bring to each map for kill quests that need particular weapons, up to two
  per map (and per game mode), shown fully built in To do and the map's reminder;
- **Items to collect:** what your hideout's upgrades and your quests' hand-ins still need (both, or
  just one of them), with the items you've put aside ticked off, which of those you could sell (and
  buy or craft back later), every hideout craft ranked by profit, and the items not to sell (rare
  ones flagged) marked in the loot list;
- **Hideout:** what to craft next at each station you've built, for your upgrades and quests or
  for profit, with a **Started** button that updates Items to collect;
- **Keys:** the keys to buy and the keys you own (ticked by hand), each split into the ones your
  quests need and the rest, with how to get each (buy it, a quest that gives it, or where it spawns) and where its locks are on the map;
- **Maps:** 2D and 3D maps with your quests (named, with their trader) and story chapter steps,
  extracts, transits, spawns, the locks and spawn spots of the keys you need, and what your starred
  items, upgrades and quests still need from raids;
- **Raids:** your raid history and flea market sales, also from the logs.

## Download

**[Download the latest installer](https://github.com/will123sykv/Tarkov-app/releases/latest)**
(`TarkovLootOptimiser-Setup-x.y.z.exe`).

### Install

1. Run the downloaded `.exe`.
2. The installer isn't code-signed yet, so Windows SmartScreen may say it "protected your PC".
   Click **More info → Run anyway**.
3. Pick an install folder and finish. The app appears in the Start menu and on the desktop.

The app checks GitHub Releases for new versions at startup and every 6 hours. Updates download
in the background. Install them from **Settings → Restart and install**, or they install the
next time you close the app.

## Features

- **Steady page headers.** Each tab's grey summary next to its title stays on one line, cut off with
  "…" when it's long (point at it for all of it), so the tabs and filters under it are always in the
  same place. The tabs along the top stay put too, whichever is open (the top left shows just the
  app's name; point at a tab for what it's for). Below 1,600px wide the tab names get a row of their
  own in the top bar, so nothing squeezes or runs off the edge.
- **All · Story · Side.** The Quests, To do, Maps and Weapons tabs each have an **All · Story ·
  Side** switch: every quest, just the main story's chapters (Tour, Falling Skies…), or just the
  side quests (traders' and event quests). It's one setting, so switching on one tab switches them
  all, and it's remembered. A search in Quests still looks through every kind, and a quest you open
  (or a story step you're pinning) shows whichever is chosen. What to keep and collect (Items to
  collect, Keys, Loot's keep tags, Hideout crafts) still counts every quest, so nothing a hidden
  quest needs gets sold.
- **Kills on any map show on every map.** One rule on every page: an objective naming no map, or one
  with no particular place to go to (no zones or item spots) that says "any location" or "any map" or
  names six maps or more (tarkov.dev lists most maps for many "any location" kills), can be done on
  any map. To do lists it on every map's card under **Also on any
  map** and counts it on every tile (with nothing left on a particular map, an **Any map** card lists
  it, and a map opened with nothing of its own shows it); Weapons lists every map for it, so a gun
  can be chosen wherever you raid; the Maps tab's kill banner and
  heading count it; the Quests tab's **Map** filter keeps its quest under every map, and the quest
  says **Any map**.
- **Sort any table by any column.** Click a column's header to sort by it (A to Z, or biggest
  first), again to reverse it (▲ or ▼ shows which), and a third time to go back to the table's own
  order. Empty cells (no price, —) stay at the bottom either way, and each table remembers how
  it's sorted.
- **Sidebars you can trim.** Point at a sidebar section and click its **×** to take it out; the
  line at the bottom of the sidebar lists what's hidden, to bring a section back (or **Show all**).
  **«** folds a tab's whole sidebar away so the page gets the full width, and **»** brings it back.
  Each tab remembers its own.
- **One place for settings that span tabs.** **Settings** (⚙ at the top right) holds what applies
  across the app: **Show all** or **Only quests I can do** (To do, Weapons, Maps and Quests), **Count friends'
  keys**, **Summary** or **Full** quests on the To do tab, the wiki's quest corrections and extra
  quests, your **Trader loyalty** (a card per trader: pick LL1 to LL4 on it, per game mode), how flea trends are read (**Split
  the day into**, **Look back**), **Hideout crafting**, the **Game logs** folder and **Your progress**. A tab these change
  says so, with a **Settings** link that opens Settings at that part.
- **Quick search and shortcuts.** **Ctrl+K** (or the magnifier at the top right) opens one search
  box for quests, keys and items: pick one with the arrow keys and Enter to open it where it lives (a
  quest's panel in Quests, a key in Keys, an item in Loot). **Ctrl+1** to **Ctrl+9** and **Ctrl+0** switch tabs, in
  the order they're shown (not while you're typing in a box); hover a tab for its shortcut.
- **Your progress is backed up.** Quests, objectives, hideout, items put aside, keys, loyalty, pins,
  favourites and settings are copied to a `backups` folder each day, week and month (the last 7 days,
  4 weeks and 6 months are kept), and just before an import, **Read all again** of the logs or a
  restore replaces them. **Backups to put back…** (Settings, **Your progress**) lists them with
  **Restore**, which backs up what's there first. If the progress or settings file is ever damaged,
  the newest good backup is put back when the app starts, the damaged file is kept beside it, and a
  message says so. **Export progress…** and
  **Import progress…** (Settings, **Your progress**) save it all to a file and load it back, to keep
  your own copy or move to another PC: importing backs up what's there first and keeps the PC's own
  game logs folder and tray settings. The tarkov-market key never leaves the PC.
- **Value per slot ranking.** Worth ÷ slots taken (width × height), sorted highest first. You can
  also sort by worth, flea price, trader price, size, name or flea access.
- **Live prices.** Flea and trader prices from [tarkov.dev](https://tarkov.dev), refreshed every
  5 minutes by default (1–60 minutes in Settings). The app reads the same data files tarkov.dev's
  website uses (`json.tarkov.dev`) and falls back to tarkov.dev's GraphQL API if they're down.
  The status bar shows where prices came from and how old they are.
- **Works offline.** The last good prices are saved locally. If a refresh fails, the app keeps
  using them and shows a banner saying why in plain words (**no internet connection**), with
  **Retry**; **×** hides it until something changes.
- **Flea access by level.** Enter your PMC level (1–62). Each item is marked **Sellable**,
  **Locked · Lv N** (the flea opens at 15, and some categories unlock later) or **Flea banned**.
  Items you can't sell on the flea are valued at the best trader price. You can hide them.
- **Only traders you've unlocked.** Jaeger, Ref, Lightkeeper and the BTR Driver are only suggested
  (in Loot, Screenshots, Items to collect, crafting and To do) once a quest that unlocks them is
  done. Until then, the Trader column's hover says who would pay more once unlocked, and which
  quest unlocks them. If you don't track your quests in the app, set each one to **Unlocked** (or
  **Locked**) on its card in Settings › Trader loyalty; **Auto** goes by your quests.
- **Game modes.** Switch between PvP, PvE and PvP Season. Each mode keeps its own PMC level,
  because each is a separate character in game.
- **Time in raid.** Next to the game modes, the two times a raid can start at right now (Tarkov's
  clock runs 7 times as fast as real time, and the two are 12 hours apart), each with a moon when
  it's dark in raid, a sun when it's light, and a half-lit disc at dawn and dusk. Factory has its own
  day and night versions.
- **Containers.** Pick what you're about to search (jacket, safe, PC block, toolbox, weapon box,
  caches, bodies and more) and see everything that can spawn in it, ranked by ₽ per slot:
  - a **Chance** column shows how likely one search is to turn up each item;
  - the container list is ranked by **average ₽ per search** at your level, so you can tell which
    containers are worth opening;
  - pick a **map** to use that map's loot tables, or leave it on "All maps";
  - each container has a picture: a thumbnail in the list and a larger one when you hover over it;
  - the header over the list says how many items are listed (and on which map), or, with a
    container picked, what one search of it is worth.
- **Flea trends.** Switch to **Flea trends** in the top bar to find flea items you could buy at one
  time of day and sell at another for a profit (see below).
- **Quests, maps and raids** from the game's own log files (see below).
- **Your settings are remembered** between sessions: view, mode, levels, container, map, filters
  and sort order.

### Flea trends

Many flea prices follow the clock: across the most-traded items, prices are usually lowest around
12:00–15:00 UTC (the European afternoon) and highest around 21:00–00:00 UTC (the American evening).
The **Flea trends** tab finds when each item is usually cheapest and dearest, so you can buy at one
time and sell at the other.

**Where the prices come from:**

- **tarkov.dev** keeps every price it checked over the last 30 days, about every 2 hours. The app
  downloads that history for the 300 most-listed items worth ₽10,000 or more, the first time you
  open the tab (it takes a few seconds), and refreshes each item every 2 hours while the tab is in
  use. So buy and sell times are there straight away, for every hour of the day.
- **The app's own recordings** add finer detail for the hours it runs: at each price refresh (at
  most every 15 minutes), it saves the lowest price and offers up of the same items, for 30 days,
  skipping a refresh when tarkov.dev hasn't checked any of their prices again. The sidebar shows
  which hours it has recorded.

**Split the day into** 2-, 3-, 4- or 6-hour parts (3 by default, in Settings). Shorter parts are more precise;
longer ones are steadier, and tarkov.dev only checks a price about every 2 hours. Each day is
compared with itself (each part's lowest price against that day's middle), so a price that rises
or falls over the week isn't mistaken for a time of day. An item gets buy and sell times once it
has prices at two or more times of day on 4 or more days. Each item shows:

- **Now:** **Buy now** or **Sell now** when it's that time (in your time zone), otherwise how long
  until the next one; tick **Only items to buy or sell now** to list just those;
- **Time of day:** a strip with one cell per part of the day, blue where the item is usually cheaper than
  the middle of its day and red where it's dearer (grey in between), with **B** and **S** on the
  buy and sell parts and the part it is now outlined; point at a cell for its usual price;
- **Buy at / Sell at:** the part of the day it's usually cheapest and dearest in, and at roughly
  what price;
- **Profit / unit:** the typical sell price minus the flea listing fee minus the typical buy price;
- **Worked on:** how many days that trade would have made money;
- charts of its lowest price by time of day (with the middle half of prices shaded) and over the
  last 60 days (click a row).

**Today (low–high)** is the cheapest and dearest hour of the last 24 hours (each hour's middle
price, so one stray listing doesn't count), once 6 hours have prices and the price has moved at
least once; before that it's tarkov.dev's own 24-hour range. Until any item has buy and sell times,
the list is ranked by this **swing**: how far the high is above the low. Ranges that include bait
or mistaken listings (under 2/3 or over 1.5× the current price) are ignored.

The default filters show items that swing 15% or more on a usual day, have at least 25 offers up,
cost ₽10,000 or more, make ₽2,000 or more per unit after the fee, worked on at least 60% of days,
and that you can trade at your level. All of these can be loosened in the sidebar, and when the
list is short it says which filter left out the most and offers to loosen it. **Look back** 7, 14 or
30 days (in Settings). Weapon presets are left out.

"High volume" means **many offers up**: sales volume isn't published anywhere, so the number of
active listings stands in for how quickly an item sells. To keep recording while the window is
closed, turn on **Keep running in the system tray when the window is closed** (in the Flea trends
sidebar or Settings); **Start with Windows** starts it straight into the tray. Past patterns are no
guarantee, and the flea listing fee is charged when you list, even if the item doesn't sell.

### To do

The **To do** tab says which map to raid next. It takes your active quests (from the game's logs,
or set by hand in the Quests tab) and the objectives you haven't ticked off yet, and ranks the maps
by how many of those quests a raid there moves on. A quest with nothing left to do in raid anywhere
else counts twice and is marked **Finish here**: finishing quests is what opens up the next ones.

- **Overview** (the default) shows a tile for each map, best first, the top one marked **Next
  raid**: how many quests and objectives are left there, how many enemies to kill (and how many for
  kills on any map, which a raid there counts for too: **5 kills · 15 on any map**) and objectives to
  locate, a bar of how many of its objectives you've done, the quests it finishes, quests held up by
  a key you don't have (or **Can't get in** without the Lab's keycard), the keys it needs (and how
  many you're missing), items to bring, quests you could pick up there, and the first few quests'
  names. Click a tile (or tab to it and press Enter) to open that map: its quests, keys and what to
  bring, with **◀ All maps** to go back and the maps before and after it in the ranking either side.
  **List** shows every map with its quests on one page instead.
- An opened map (or each one in the list) shows the quests to do there, the **Keys** they need and
  what to **Bring** (markers, items to stash or use, quest items to plant, and the gun a kill has to be made with: the first that will do, "or 3 others", with the full list on hover; an objective on any map, a kill or a stim to use, adds its gun or item to every map, marked **any map**). An objective any one of several items will do for (stash any Obdolbos cocktail injector) lists the first, "or 1 other". **Show on map** opens the map in
  the Maps tab with your quests on it; coming back to To do keeps the map open. Under its quests,
  **Also on any map** lists the objectives that can be done on any map (an "any location" kill, a stim
  to use), marked **any map**, with their counters and the gun their kills will be made with.
- **Guns to bring:** when a kill quest on the map has to be made with particular weapons, the map shows
  a large picture of each gun chosen for it in the **Weapons** tab (one or two), the quests each is for,
  and **Change in Weapons**. They're the only guns the **Bring** list has (**★ AKMS (for Supply
  Plans)**). With no gun chosen, it asks you to choose instead (**Choose guns in Weapons ▶**) and Bring
  lists no guns. Kill objectives say which of them they'll be made with (**★ Bringing AKMS**, in To do
  and the quest's details) or **No gun chosen**, and the Maps tab's **Before you raid** shows the guns
  too.
- **Summary** (the default; switch in Settings) shows each quest in a few lines: up to three objectives, each kill with
  its count (Eliminate 5 Scavs, 2/5) and the rest by kind (Mark 3 spots, 1/3), a red line for a key
  you don't have (with **I have it**), the other maps it has objectives on, and its reward (money,
  what its items are worth now, experience and reputation). **Full** lists every objective to tick off
  (or count up) right there, and the ranking updates as you do.
- **Details ▶** (or a quest's name) opens the quest's full details beside the maps, as in the Quests
  tab: status, what unlocks it and what it unlocks, every objective with its progress and **Show on
  map**, the keys and items it takes, its rewards and the wiki's guide. **✕** goes back.
- **Only quests I can do** (in Settings, for the To do, Weapons, Maps and Quests tabs) leaves out every
  quest held up by a lock none of your keys open, on any map, while still listing the keys to get,
  and maps you can't get onto, like the Lab without its access keycard. The top right says which is
  on, with a **Settings** link.
- **Filters**, kept until you change them: **Both**, **Kill** (objectives to eliminate enemies) or **Locate** (going
  to, marking, finding, stashing, extracting). A quest with both kinds shows just the ones asked for,
  and the maps are ranked by what's shown.
- **Also here, if you pick them up** names quests you haven't started yet that have objectives on
  the same map, so you can take them from their trader first. They don't count towards the
  ranking. Maps where only such quests have objectives are listed under **Other maps**.
- **Before you raid:** active quests with every objective ticked off (hand them in), hand-overs you
  already have the items for (from what you've put aside in Items to collect, or a quest item you've
  found), and hideout upgrades with every item in hand.
- **On any map:** objectives that can be done anywhere (say, kills on any map), and how many items
  your quests still want found in raid, with a link to them in Items to collect.
- **Keys:** with **Show all**, objectives behind a lock none of your keys open are marked **Needs …
  (you don't have it)**, and a quest with nothing else to do there is marked **Needs a key**; **Only
  quests I can do** leaves them out (the summary line says how many quests that hides). **Keys to
  buy** lists the keys that would open them up, with how to get each, plus any you added from the
  Keys tab.

The game's logs only say when a quest starts and finishes, not its objectives, so the ranking is as
good as your ticks (and your keys ticked in the Keys tab).

### Weapons

For kill quests that have to be made with particular weapons (Eliminate 5 Scavs with an AKM), the
**Weapons** tab chooses the guns to bring to each map: up to two per map. It opens on a tile per map,
like To do's, with a large picture of its guns, fully built: **★ Guns to bring** when you've chosen
them, or **No gun chosen** with the pair that covers the most **Suggested** (or just one gun, when one
covers them all), and how many of the map's kill quests they cover. Click a tile to open the map
(**◀ All maps** goes back, and the buttons beside it step to the map before or after): its guns, each
with what it covers and **Remove**, then a row per kill quest, marked ✓ when one of the guns covers it
and ✗ when neither does. Click a quest to unfold the guns that count for it, each saying how many of
the map's kill quests it covers, and click one to bring it to the map; click a chosen one (★) again to
take it off. With two chosen, a third replaces the first you picked (it says which). **Bring these**
takes the suggestion as it is, and **Clear all** goes back to it. When a quest has kills on other maps
too (or on any map), **Bring … to every map with** the quest adds the gun on all of them at once
(replacing the first of two chosen there, and it says which). Kills on any map count on every map.
Maps with kills of their own come first, in To do's order. **Open in To do** opens the map on the To
do tab; To do's map and the Maps tab's **Before you raid** show the guns, and **Change in Weapons**
there opens this tab on the map.

Pictures are of the gun fully built (tarkov.dev's default preset of the weapon), not the bare
receiver the quest names.

**List** (beside **Overview** at the top) shows every map's card one under another instead of the
tiles. Each game mode (PvP, PvE, the season) keeps its own guns, so a choice made in PvP isn't used in
PvE. Choosing a gun also drops ones chosen for maps that no longer have kill quests needing
particular weapons. Like To do, the tab follows **Only quests I can do** (the top says which, with a
**Settings** link).

### Items to collect

The **Items to collect** tab tracks your hideout and what your
quests need handed over, per game mode. The game's logs don't record hideout upgrades, so set each
station's level in the sidebar (the Stash starts at level 1).

- **Items needed** totals every item your stations' next levels (or every level still to build)
  and your quests' hand-ins need, how many you've put aside (use **−**/**+**, type a number, or
  **All**; an item that must be found in raid has two counters, **FIR** for found-in-raid copies
  and **Bought** for the rest, and only FIR copies count towards it) and how many are still missing, with found-in-raid items flagged (and how many, when
  some take any) and the station levels and quests each is for (click a quest to open it). Rare
  items come first; the money the upgrades cost is in the summary line. **Found in raid only**
  narrows the list to items that must be found in raid, showing how many of each.
- **One shared Have count:** what you've put aside is shared out in order: the upgrades in scope
  first (the ones you can build now before those waiting on another station or trader loyalty),
  then your active quests, then later upgrades, then the other quests, so two needs never count the
  same copies (5 put aside for two needs of 5 covers one of them, not both). Found-in-raid copies
  go to the needs that must be found in raid first. An upgrade's item that went short because
  other needs hold your copies says so: **3 more put aside for Bitcoin farm 1**. Upgrades,
  quests, To do and your favourites all use the same split. Counts from before 1.66.0 became found
  in raid, so nothing that was ticked off is unticked.
- **Hideout + quests**, **Hideout only** or **Quests only** above the list: just what the hideout
  or just what your quests need, each counted on its own against what you've put aside. When the
  other needs some of an item too, the row says how many (**+2 for quests**), in amber when what
  you have isn't enough for both; point at it for the totals.
- **Quest items:** under **Count items for**, **Quests**, choose **Active** (the default) or **Every
  quest left**, which adds quests you haven't started or unlocked yet (the Collector's items, for
  example). Quests that take any of several items are listed in the Quests tab's **Items to hand
  over** instead. Items you hand over come off what you've put aside: when you count them up on the
  quest's objective in the Quests tab, or when the game's logs say you finished the quest (only
  what you hadn't counted already, and only if you set the count before finishing it).
- **Sell:** items you've put aside that you could sell get a green **Sell** badge saying how many:
  any more than every level and quest left needs, and anything you can get back now: buy it on the
  flea or from a trader at your loyalty (however pricey or scarce), trade for it in a trader's barter
  at your loyalty (once its quest is done), or craft it at a station you've built. Copies that must be found in raid are kept, as bought ones aren't. Hover the badge for what
  selling gets (the flea after the fee, or a trader), what buying back costs and where (or which
  trader to trade with, or where to craft it), and what selling now and buying back later costs in all. Items put aside that nothing needs any more are listed too. Tick **Can sell only** to see
  just these.
- **Upgrades** shows each station's next level: its items (ticked off as you put them aside), the
  other stations, trader loyalty levels and skills it needs, and how long it takes to build.
  **Mark level N built** sets the level and takes its items off what you've put aside. Each
  card says what buying the missing items would cost now (at your level and trader loyalty, the
  cheapest place for each) plus the upgrade's own money cost, and is marked **Ready** (everything
  in hand), **Can buy the rest**, **Waiting on a requirement** (another station or a trader's
  loyalty level) or neither (something you can't buy yet). Ready ones come first, then the ones you
  can buy the rest for, cheapest first. Parts that must be found in raid aren't priced: they say
  how many to find in raid, or the craft that makes them, and keep the card from **Can buy the
  rest**.
- **Can craft the rest:** an upgrade whose found-in-raid items can all be crafted now (stations
  built far enough, quests done, and what the crafts use up on sale), along with anything else it
  needs that can't be bought, gets a red border and a red **Can craft the rest** badge. It says what
  crafting them costs and how long until it's all made: each station makes one thing at a time and
  different stations work at once, so it's the longest station's queue; hover it for each craft and
  all the crafting added up. The total adds buying the rest and the build's own cost. These come
  after the ready, buyable and waiting upgrades, cheapest first.
- **Buy or craft each part:** a part that can be bought shows the cheapest way to buy it first (the
  flea or a trader), then **or craft at …** with what crafting one costs (greyed, with what it needs,
  when you can't make it yet). The card's cost stays on buying. A part where only some copies must be
  found in raid shows both: buying the rest, and crafting or finding those.
- **Buy or craft** shows the cheapest way to get one now. Items you buy never count as found in
  raid, so for ones that must be found in raid there's no price: it says **Craft** when one of your
  hideout's stations makes it (crafted items count as found in raid), with what buying what the
  craft uses up costs per item (tools aren't used up), the station and how long it takes;
  otherwise **Find in raid**, with **or craft at Workbench 3** (say) when a craft needs a higher
  station level or a quest first. Hover it for every craft that makes it. When only some copies
  must be found in raid, the rest are priced (**for 3 of 5**). The rest of the time it's the
  cheapest way to buy one at your PMC level and trader loyalty: the flea (once it's open to you:
  level 15, or later for some items) or a trader's offer (at your loyalty level, and after the
  quest that unlocks it, if any), or **Can't buy yet** with what would open it up. Set your
  loyalty with each trader under **Trader loyalty** in Settings (per game mode; unset is LL1); the
  sidebar lists the traders who sell what the hideout needs, at the levels set. The Quests tab's **Items to hand over** has the same column.
- **Crafts** lists every hideout craft as a way to make money: what it makes, the station (and
  level) it takes, what it uses up, how long it takes, what buying what it uses up costs now (at the
  cheapest place for your level and loyalty; tools aren't used up), what what it makes sells for
  (on the flea after the fee, or to a trader), the **Fuel** it burns, the profit, and the profit per
  hour, most per hour first. Fuel is an estimate, as if the Generator ran just for that craft: about
  4.2 units an hour (a 60-unit tank lasts 14 h 26 min; half with Solar Power built) at the cheapest
  tank per unit, plus, at the Water Collector, the water filter it wears down (one lasts about 8 h 12
  min) unless the craft already lists it; hover the cell for the split. It comes off the profit.
  Click any column to sort by it, pick a station, or search. **Only crafts I can make** (on by
  default) leaves out the ones whose station isn't built far enough or whose quest isn't done; with
  it off they're greyed, saying what they need. Skills and hideout bonuses aren't counted, and the
  Bitcoin farm's time depends on how many graphics cards it has.
- **Don't sell:** in the Loot tab, items the hideout or your active quests still need carry a
  **Keep** tag saying how many each wants. Ones that are hard to replace get a red **Rare: don't
  sell** badge: no trader sells them, and on the flea they're banned, cost ₽75,000 or more, or
  have fewer than 5 offers up while being worth ₽20,000 or more. Ones you can't buy yet at your
  level and trader loyalty get an amber **Can't buy yet** badge. Hover either for why; ones a
  trader sells you get neither.
- **What to save right now:** tick **Can't buy or rare only** in the Items to collect list, or **Only
  items to save (can't buy, rare or found in raid)** in the Loot tab's filters, to see just the items you still
  need that you can't buy at your level and trader loyalty, that must be found in raid, or that
  are rare.

#### Screenshots: what to keep and sell, and counting what you have

**Screenshots** (after Items needed, Upgrades and Crafts) reads screenshots of your items. Pick what they
show at the top: **New loot** (a scav case haul or a container) or **Everything I have** (your
stash and cases).

1. In game, take a screenshot (Print Screen) with the items on screen.
2. Click **Use latest screenshot** (the newest picture in `Documents\Escape from Tarkov\Screenshots`),
   **Open picture…**, paste one (Ctrl+V) or drop one on the tab. A cropped screenshot works too.
3. The app finds the item grid, outlines each item and reads its short name and stack count.
   Items whose name it can't be sure of are compared with their pictures from tarkov.dev, so look-alikes
   with the same short name are told apart. The reading happens on your PC with Tesseract OCR: the
   screenshot isn't uploaded anywhere.

**New loot:** each item is marked **Keep** (with what for: the hideout, at the **Count items for**
setting, or your active quests, and a **Rare** or **Can't buy yet** badge when it would be hard to
replace), **Sell on the flea** or **Sell to** a trader, whichever pays more at your level (after the
flea fee, if that setting is on). Several stacks of one item are kept until the need is met, and the
rest sold. **Sell what I can buy or craft later** (on by default) keeps only what you can't get
back now (you can't buy it at your level and trader loyalty, trade for it in a barter, nor craft it
at a station you've built) and the copies that must be found in raid, marked **(found in raid)**. The rest of what's
needed is sold, marked **needed later** with what buying it back costs and where, the trader to
trade with (**trade with Mechanic LL2**), or where to craft it: needing 3 found in raid and 2 more of an item you can buy, it keeps 3 and sells 2. Untick it to
keep everything the hideout and your quests need. The totals say what selling the rest earns. **Add N kept items to Items needed** adds what
you're keeping for the hideout and your quests to the **FIR** counts, as scav case and container loot is found in raid (**Undo** takes them off
again). A haul that takes two screenshots can be read together with **Add another**. Click **Do**
to sort the list by what to do (keep, then sell on the flea, then sell to a trader, then no buyer,
the most valuable first in each), or any other column; the numbers stay the ones on the screenshot.
**Highlight: All · Flea · Traders · Drop** (remembered) picks out what to sell one way, or what
to drop in raid to make room: **Drop** numbers the stacks you don't need on the screenshot and in
the list, the least worth for the slots they take first (drop 1 first), and leaves what your
hideout and quests need alone. Otherwise it picks out what to sell one way: **Flea** keeps only
the items to sell on the flea bright on the screenshot and in the list, and **Traders** only the
ones to sell to traders, each trader in its own colour (Prapor red, Therapist pink, Skier light
blue, Peacekeeper teal, Mechanic orange, Ragman purple, Jaeger green, Ref yellow, Fence grey) on
the screenshot and on its **Sell to** badge, with a chip per trader saying how many items and what
they fetch (**Therapist · 10 items · ₽151,739**). The rest fade, kept items too (a stack partly kept
counts by where the rest is sold), and **Show all** goes back; items to check stay listed whatever
the highlight. The totals stay the whole haul's.
**Sell checklist** lists what to sell grouped for selling: **Flea market** first, then each trader
in their colour, the most valuable first, with stacks of one item added up. Tick each off as you
sell it (ticks are kept until **Start over**); each group and the whole list say how much is sold so
far. The last checklist is kept after the app closes: with no screenshot open, **Last sell checklist**
shows it, ticks and all, until a new one replaces it or you **Clear** it. Each flea item has a price to list it at: just under the lowest listing, rounded, but never so
low that it fetches less after the fee than a trader pays. Hover it for the fee and what you get,
and a **Check price** badge warns when the lowest listing is well under the 24-hour average
(perhaps a bait listing). Rows to check aren't listed until they're sorted out.

**Everything I have:** add a screenshot of each page of your stash (scroll down between them) and of
every case or container you keep hideout items in, open. **Add latest screenshot**, **Add picture…**,
paste and drop all add to the same scan; **Start over** clears it. The panel lists how each count in
Items needed would change, and **Update my counts** sets each item the hideout or a quest still needs
(for any level or quest left) to the number your screenshots show: that's the total, with copies you'd counted as **Bought** kept bought as far as they fit and the rest found in raid, so nothing is counted twice. Items on the list that aren't in
any screenshot go back to 0 (it asks first), so include every place you keep them; items nothing
needs are left out, and so is money. **Undo** puts the old counts back. When a screenshot repeats rows from the
one before (a stash page that didn't scroll far enough), those rows aren't counted twice (**Count
them anyway** if they really are different items). Items cut off by a screenshot's edge are left out:
they're read on the screenshot that shows them whole. **Count from screenshots** in the Items needed
list opens this. Whether an item was found in raid isn't read.

In either mode, click an item's name to change it (the scanner's best guesses come first, or
search), edit a count, remove a row or add an item it missed. Items it's unsure of are outlined in
amber and marked **Check this one**: **It's right** confirms the guess. An item you pick or confirm is
remembered for that label (and size), so later scans read it right, and it's set on every other
stack in the scan read the same way; those rows say **remembered**. With no screenshot open, a line
says how many it remembers, with **Forget them**. If a screenshot shows more than one window (say the stash and a
container), new loot lists the smaller one and lets you tick the others (everything you have counts
them all); **Scan part of it** lets you drag a box around the window you want. Calibrated on 1080p
screenshots; other resolutions and UI scales are scaled to match.

### Hideout

The **Hideout** tab says what to put on each station you've built, going by what **Items to
collect** counts as still needed (its **Count items for** choices, so the two always agree).
**Stations** in the sidebar sets how far each station is built (**Not built**, then its levels), the
same as in Items to collect.

**Overview** (the default) shows a tile per station, like the To do tab's maps: what to craft next
there, how many crafts your upgrades and quests need from it (and how many must be found in raid),
how long they all take, its best craft for profit, and what comes after. Stations with the most to
make come first, and the first one with something needed is marked **Craft next**. Click a tile to
open that station: **◀ All stations** goes back, and the buttons beside it step to the station
before or after. **List** shows every station's card one under another instead.

An opened station (or each one in List) has a card:

- **Craft next:** what to start now. Crafts that make an item your hideout upgrades or quests still
  need come first: items that must be found in raid (buying won't do), then the biggest saving over
  buying, then the quickest. With nothing needed, it's the craft that makes the most profit per hour.
- **For upgrades and quests:** every craft at that station that makes something still needed, with
  what it's for, how many are missing (and how many of those must be found in raid), runs, time,
  what the craft costs, what buying the item costs and the saving. Click any column's header to sort
  by it (again to reverse, a third time for the app's order); the order is used for every station.
- **For profit:** the station's three crafts that make the most per hour at today's prices. Only
  crafts that take at least **Profit crafts at least** (in **Settings › Hideout crafting**, 30
  minutes by default) are picked, so a station isn't left idle by short crafts.

When you put a craft on in the game, click its **Started** button (on a tile, on Craft next, on each
row of the list and on each craft for profit) to keep Items to collect up to date. It counts one run:
what the craft makes goes onto **Have** (found in raid, as crafted items are) when your upgrades or quests need it, and what it uses comes
off Have (bought copies first) when you're keeping it (tools aren't used up, and ingredients you don't track are left alone).
A notice at the bottom says what changed, with **Undo**. **Started** also times the craft: your
Crafting skill and hideout bonuses make crafts quicker, so set **Your crafts take** (100% down to 60%
of the listed time) in Settings › Hideout crafting. **Crafting now** at the top of the Hideout tab
counts each down, one per station, then says **Ready**, with **Collected** to clear it (or **Cancel**
before then); **−5 min** and **+5 min** move a timer to match the game's. When one's done, a Windows notification says so (click it to open the app), from the
tray too with background recording on, and crafts that finished while the app was closed are said
when it starts. Turn it off with **Notify me when crafts are done** in Settings › Hideout crafting.

Two filters at the top narrow the lists for upgrades and quests (and so what's crafted next):

- **Found in raid only:** only items that must be found in raid, where buying won't do.
- **Current quests and upgrades only:** only what your active quests and the upgrades you can build
  now need: each station's next level, when the other stations and trader loyalty it needs are met.
  Off, it counts what Items to collect counts.

They change the tiles and an opened station straight away. In List, stations with a list get a
full-width card and the rest sit side by side below them. Only crafts you can make now count
(station level and quests). Click an item to open it in Items to collect's
**Crafts** list.

### Keys

The **Keys** tab lists the keys to buy and the keys you own, per game mode. The
game's logs don't say which keys you have, so tick them yourself.

- **Keys to buy** and **Keys owned** each have two parts. **For quests** comes from the quests:
  every objective not yet done that has a lock to open, and tarkov.dev's list of each quest's keys.
  Choose whose in **Keys for**: **Active** or **Every quest left**. **Other** is every other key: under Keys to buy it's folded (click it to
  list them, to tick ones no quest needs); under Keys owned it's the keys you have that none of
  those quests need. The summary says how many keys those quests need, how many you own and how
  many are left to buy. Each key says which quests need it and their status; quests you can't start
  yet say why (**Needs level 25**, a trader's loyalty level or another quest). A lock that takes any
  of several keys is one row. Ticking a key moves it from Keys to buy to Keys owned.
- **How to get it:** the cheapest way to buy it now at your level and trader loyalty, or **Can't buy
  yet** with what's in the way (the flea's level for that key, a loyalty level, a quest); a quest
  that gives it as a reward or when you accept it; and the maps where it can spawn as loose loot
  (how many spots, and whether one only ever has keys). Keys also spawn in containers, which the
  data doesn't list, and it doesn't say how likely a key is at a spot.
- **Show on map** opens the Maps tab on the key's map with its locks and spawn spots highlighted (and
  links to the other maps it's on). **Add to To do** lists it under **Keys to buy** in the To do
  tab.
- **Map** (in the sidebar) shows only the keys used on one map: a lock there, a quest that needs it
  there, or getting you onto it (the Lab's keycard); where a key spawns doesn't count. It's
  remembered, and **Show on map** then opens that map. The **Map** column in the lists says the
  same for every key: each map it's used on, with how (**2 locks**, **entry**, **quest**).
- **Share keys** (in the sidebar) lets a squad see each other's keys. **Copy my keys code** puts a
  short code for the keys you have (in this game mode, with **Your name**) on the clipboard, to
  paste in Discord. Paste a friend's code and click **Add friend**: their keys show as tags in the
  lists (**Alex has it**), and the summary says how many of the keys you need a friend has. Your own
  keys never change. Adding a newer code from the same friend updates their keys; **Remove** takes
  them off. A friend's keys for another game mode show when you switch to it. The To do tab's **Keys
  to buy** and the locks on the maps say which friends have a key too, and **Count friends' keys**
  (in Settings, under **Quests and maps**) counts their keys as yours, for
  raiding together.
- **Screenshots** (next to **Keys** at the top) ticks your keys for you. In game, open
  your key tool, keycard holder and any case you keep keys in, and take a screenshot of each (and of
  stash pages with loose keys); add them all with **Use latest screenshot**, **Open picture…**, paste
  or drop. The app reads every item the way the Items to collect scanner does (on your PC) and lists
  just the keys, marked **New** or **Ticked**; fix any it got wrong or add one it missed. **Update my
  keys** makes the keys found your keys: ones you'd ticked that aren't in any screenshot are unticked
  (it asks first), and **Undo** puts your old list back. The screenshots are shared with Items to
  collect's scanner, so stash pages read there can tick your keys too.
- **Keys owned** stop the To do tab from leaving out what they open. The key list comes from
  tarkov.dev, so keys a patch adds or removes follow with the next data refresh.

The app reads the log files Escape from Tarkov writes as you play. They stay on your PC: nothing
is uploaded. It finds the game's `Logs` folder by itself (launcher and Steam installs); if it
can't, choose it under **Game logs** in Settings (the Raids tab says how reading is going, with a
link there, and the status bar says when the logs can't be found or read). It's in
the game's install folder, or its `build` folder. In the Raids tab, a raid's length says **not
reported** when the game didn't log it as over (it ended when you were back in the menu, or when the
game closed), and **transit** for the part of a raid before a transit to another map; point at it
for which.

- **Quests:** every quest, grouped by trader, marked **Available**, **Active**, **Locked** (with
  what unlocks it), **Completed** or **Failed** at your level. Quests you start, finish or fail in
  game are ticked off automatically, per game mode. The game only keeps logs for recent sessions,
  so to catch up on older progress, open a quest you've reached and use **Mark this and everything
  before it done**, which also completes everything that had to come before it. You can set any
  quest's status by hand; the newest of a manual change and a log entry wins. Filter by status,
  trader, map, faction, and Kappa or Lightkeeper. A quest's panel opens with the quest that comes
  before it: its status and, until it's done, its objectives left, with a link to open it (a done
  one is a single line). When **Show** leaves out every quest a trader has (the BTR Driver's are all
  **Locked** until you take Mechanic's A Helping Hand and work through his chain), a line at the top
  of the list says so, with a button to show them. With **Only quests I can do** (Settings), quests a
  key you don't have holds up leave the list, and a line above it says how many (a search still
  finds them). **Items to hand over** lists what your active
  quests still want handed over or planted, flagging found-in-raid
  items, with how many you've put aside in Items to collect (**Have**, ticked when it's enough). The
  sidebar's filters apply to it as to the quest list (**Show**, trader, map, Kappa, Lightkeeper and
  **Only quests I can do**); a line over it says what they narrow it to, with **Clear filters**.
- **Path** (Quests tab): which quests to do next for **Kappa** or **Lightkeeper**. Each quest you
  can take now (or once you level up, with what it's waiting on) shows how many of that collector's
  quests left it is or leads to, directly or further down its chain, most first (ties go to the
  lower level, then to quests already started). The line at the top says how many are done and
  left, and how many wait only on your level. The All · Story · Side switch and the sidebar's filters
  (**Show**, trader, map, Kappa, Lightkeeper, **Only quests I can do**) pick which quests are listed,
  while the counts still take every quest into account; clicking a quest opens it.
- **Objectives you tick off:** in a quest's panel, tick each objective off as you do it, or count
  the ones that take several (**−**/**+**, type a number, or **All**): say 6 of the 15 cigarettes
  for Bad Habit handed over (per game mode, kept with your progress). The quest list shows how many
  objectives are done (3/5), done objectives leave the map, and what's been handed over comes off
  **Items needed** and the Keep tags (9 more cigarettes, not 15). A completed quest shows every
  objective ticked.
- **After a raid:** when the game's logs see a PMC raid end, a popup lists what your active quests
  had left on that map, and on any map, to tick off (or count up kills) there and then; it's saved
  as you go, and **Done** or Esc closes it. The game doesn't always say a raid is over (a crash,
  quitting straight after, some PvE raids), so a raid also ends when you're back in the menu, or
  when the game's log stops; a run across maps by transits is one raid, listing every map it went
  to. A raid in another game mode than the app shows asks to switch to it first, and when there's
  nothing left to tick off a short notice says so instead. Scav raids, raids that ended over 15 minutes ago and
  reading the logs again from scratch don't ask. It follows the map's filters: quests taken off the
  map (**Quests on this map**) and of the kind not shown (All · Story · Side) are left out, and with
  **Only quests I can do** so is a quest a key you don't have holds up (friends' keys count with
  **Count friends' keys**), and on a map you can't get onto only what's for any map is listed. Turn
  it off with **Ask what I did after each raid** in Settings, under the game's logs.
- **Objectives ticked off for you:** the game's logs only say when a quest starts, finishes or
  fails, not its objectives, but some the app can tell by itself, marked **auto** (point at it to
  see why): "reach level N" from your PMC level, "reach loyalty level N with a trader" from the
  levels set in the Items to collect tab, objectives on another quest's progress, and story steps like
  "survive and extract from Customs or visit Customs 3 times", counted from your raids on that map
  in the logs since the chapter started (not as a scav). You can count further than the app did, but
  not below it.
- **Story chapters:** the main story (Tour, Falling Skies, The Ticket, and the side chapters Batya,
  The Unheard, Blue Fire, They Are Already Here, Accidental Witness, The Labyrinth and Boreas) is
  listed first. tarkov.dev doesn't carry the chapters, so their steps come from each chapter's page
  on the wiki: optional steps, sub-steps and the paths a chapter branches into (which ending, what
  you did with the armored case) are shown as the wiki lists them, with what starts the chapter.
  Chapters start and finish from the game's logs like quests; tick their steps off yourself (or let
  the app count the ones it can, see above). A step only shows on the map and the To do tab once
  the required steps before it on its path are done (the chapter's panel lists every step, the ones
  still waiting greyed), and a step that links to a key (an access keycard, a room key) needs it like
  a quest's lock: **Only quests I can do** leaves out just that step until you have the key. Items a
  chapter's hand-overs take (rechargeable batteries, toolsets…) count towards **Items needed** while
  it's active, except ones on a path you may not take. The steps are refreshed with the quest data,
  and the last ones fetched are kept when the wiki can't be reached. A quest's panel shows its trader, its
  objectives with the keys each needs (and whether you have one: **you don't have it** comes with
  an **I have it** link to tick it), the keys and items it takes, what it gives when you accept
  it, its rewards (experience, reputation, items and money, trader and craft unlocks, skills) and
  the guide from the [Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com) with its
  pictures of where to go (click one to see it full size), then its text. A quest on several maps
  has buttons above its objectives (**All maps · Customs · Woods**) that show one map's objectives
  (and any that aren't on a map, like hand-overs) and the guide's pictures of it, starting on the
  map you're looking at: the Maps tab's, the Quests tab's **Map** filter or the map opened on the To
  do tab.
  Guides are kept for a week, so ones you've opened work offline.
- **The wiki in the quest panel:** **Wiki ▶** under a quest's name (in the panel on the Maps, Quests
  and To do tabs) opens its page on the Escape from Tarkov Wiki right there: the panel widens to
  about half the window, with **◀ Quest** to go back to the quest, **‹ ›** to go back and forward
  between wiki pages, **Reload** and **Open in browser ↗**. Links within the wiki stay in the panel;
  links to other sites open in your browser. Only the wiki loads there, in a page of its own with no
  access to the app or your PC; it keeps the wiki's cookies (its cookie choice) between runs. Offline,
  it says the wiki couldn't be loaded, with **Try again**.
- **Corrected from the wiki:** tarkov.dev's quest data and the
  [wiki](https://escapefromtarkov.fandom.com) don't always agree, so each quest's wiki page is read
  with the quest data, and where they differ the wiki's is used: the level the quest needs (only
  ever raised), whether Kappa needs it, the quests before it (when the wiki names them all and they
  must all be done), an objective's count and wording where the wiki states the number (in PvE, a
  page noting PvE differences keeps tarkov.dev's PvE counts), and steps tarkov.dev leaves out, like
  Slaughterhouse's kills on Woods, Interchange and Customs (tick these off yourself). Conditions
  ("Do not harm Kaban") and hand-overs or maps only the wiki has are noted rather than added. The
  quest's panel shows **From the wiki** with a list of what changed, objectives marked **from the
  wiki** or **corrected** (point at one for tarkov.dev's version), and the quest list a **W**.
  Quests and objectives keep tarkov.dev's ids, so progress and the game's logs work as before.
  Untick **Correct quests from the wiki** in Settings (under **From the wiki**) to see tarkov.dev's data as
  it is. The last pages read are kept for when the wiki can't be reached.
- **Quests only the wiki has:** quests tarkov.dev doesn't list yet (Make Amends, To the Light, the
  BTR Driver's and Lightkeeper's later quests, New Beginning…) are added from their wiki pages by
  themselves, under their trader with a **Wiki** tag: their objectives (each with its map), the level
  and quests they need, and their rewards. The KORD BREACH season's quests (Uninvited Guests, the
  Black Division chain…) only show in **PvP Season**, and the Arena's are left out. Where the game's
  own name for a quest matches (Make Amends, for one), the game's logs tick it off like any quest;
  otherwise set its status in its panel. Untick **Add quests only the wiki has** in Settings to hide
  them.
- **Event quests:** limited-time event quests (Fog of War, Number Temporarily Unavailable…) aren't
  on tarkov.dev, so the app can't list them by itself. Under **Event quests** in the Quests tab's
  sidebar, **Add event quests…** lists the wiki's event quests (this event's first; tick **Show
  past events' quests** for older ones): tick the ones you have, or paste a wiki link or a quest's
  name. Each is read from its page on the wiki and shown under its trader with an **Event** tag:
  the loyalty level and quest it needs, its objectives (each with its map, and the items to stash or
  hand over, which count towards **Items needed**), the trader's briefing and its rewards. They
  show on the To do tab like any quest. The game's logs don't name event quests, so set their
  status in the quest's panel yourself; **Remove from my quests** takes one off. The quests an added
  one leads to are offered next (in the sidebar and the picker). Pages are refreshed twice a day and
  kept for when the wiki can't be reached. If tarkov.dev starts listing a quest, its own version is
  shown instead.
- **Maps:** your active quests as pins (or none: **Quest objectives**, in the sidebar) with the quest's name and trader, the
  trader's portrait and an icon for each thing to do there (go to, pick up, stash, mark, eliminate,
  extract, and a key when one's needed); click one to open the quest's panel on the right, the same
  as in Quests. **Double-click** a pin (or a dot, or a zone) to tick off what's there: it leaves the
  map, and **Undo** at the bottom of the map puts it back for a few seconds after. A quest item that
  can be in many places shows a dot at each spot and a pin for each group of them (marked **×7**:
  could be at any of 7 spots), so the quest stands out among them. Pins in the style of [db4tarkov](https://db4tarkov.com/map) show your side's extracts (flare, vehicle, co-op and secret
  ones marked, with what they need), transits, boss spawns, sniper scavs, place names and PMC
  spawns. Customs, Ground Zero, Woods, Shoreline, Reserve, Interchange, Lighthouse and Streets use
  the clean community 2D maps db4tarkov shows; Factory, Icebreaker, Labyrinth and Terminal use
  [Re3MR](https://reemr.se)'s, and the Lab the
  [Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com/wiki/Map:The_Lab)'s, with its
  basement, first and second floors side by side. Each marker is drawn on the floor, deck or inset
  it's on (the Ground Zero underground, the Shoreline resort's floors, Reserve's bunkers,
  Interchange's mall, the Lab's floors). **Show on map** on any objective jumps to it. Map images are downloaded the first time you
  open a map and kept, so they work offline afterwards. The Ground Zero tutorial, which tarkov.dev
  lists as a map of its own, is left out everywhere in the app.
- **3D maps:** **3D** under the map's name in the sidebar draws the map in three dimensions, with the
  same pins, layers, quests and clicks as in 2D (it's remembered). Drag to move, right-drag to turn,
  wheel to zoom; **Top-down** looks straight down, and **Walk** puts you on the ground (W A S D, Shift
  to run, Esc to stop).
  - pick a **floor** to see it alone (Reserve's bunkers, the Lab's levels), or **Float the floors
    apart** on Factory and the Lab;
  - **Containers** and **Loose loot** show where they are, and **Find an item on this map** shows an
    item's loose spots and the containers that can hold it;
  - **Plan a route** draws a way from a spot you click to the nearest extract, one you pick or another
    spot, with its length; **Keep clear of boss, sniper and PMC spawns** goes round them where it can.

  The buildings and floors come from tarkov.dev's vector maps and the ground's height from its map
  data, so heights are approximate and trees are only decoration. A route avoids buildings, fences
  and water where it can, but doesn't know about gaps in fences, locked doors or upper floors: take it
  as a direction. The Lab, Labyrinth and Icebreaker have no vector map, so they show their 2D floors
  stacked, without routes.

- **Header:** over the map, its name, how many quests have objectives there, its kill objectives
  and your side's extracts (and **Only quests I can do**, when that's on).
- **Before you raid:** opening a map (picking it, or **Show on map** from another tab) shows what a
  raid there takes, until you click **Got it** (or press Esc): the keys your active quests need there
  (with which you have, and which friends have the ones you don't), what to **Bring** (markers, items
  to plant, use or extract with and quest items, with how many you've put aside), a large picture of the
  map's **Guns** chosen in the Weapons tab (or a prompt to choose them), and found-in-raid
  items to **Look out for**. It doesn't show when there's nothing to list.
- **Extracts and transits:** click one on the map for what it needs, in a card at the bottom left
  until you close it (**✕** or Esc): who can use it, whether it's always open or once a raid, its
  cost, and the requirements and notes from the map's page on the wiki (a key, a power switch, a
  flare, Red Rebel and paracord, no armor vest…). Hovering still shows the short version.
- **Focus on some quests:** each quest under **Quests on this map** in the sidebar has an eye
  toggle that takes it off the map (its pins, areas, story steps and kill-banner lines), on every
  map, until you switch it back on, even after a restart. The section says how many are off, with
  **Show all**; the quest's panel says so too, with **Put it back**. A quest opened with **Show on
  map** shows anyway. The To do and Quests tabs still list it.
- **Overlapping areas:** where a quest's area covers a smaller one, the smaller is drawn on top and
  takes the click (or double-click), so the quests under a big area can still be opened and ticked.
- **Your squad can help:** since patch 1.1.0, progress anyone in your group makes on some objectives
  counts for you too. A small blue two-people icon marks them on map pins and their tooltips, the kill banner, the To
  do tab's quest summaries and full lists, and every quest's panel. The game marks the exact
  objectives, but neither tarkov.dev nor the wiki lists them, so the app goes by the kind of objective
  the patch's write-ups name (eliminations, picking up quest items, marking), leaving out the chains
  the patch keeps solo (The Tarkov Shooter, The Punisher).
- **Only quests I can do on the maps:** the same setting as the To do tab (in Settings). With **Show all**, a pin whose objective needs a key you don't have shows its key
  in amber on dark, like a lock you have no key for, and its tooltip says **(you don't have it)**;
  **Only quests I can do** takes the whole quest off the map (all its objectives, on every map,
  until you have the key or have done the locked part), and the sidebar says how many it hid, with
  a **Settings** link. On a map you can't get onto (the Lab without its access keycard) every objective is left
  out. A quest opened with **Show on map** is shown anyway.
- **Kill objectives on the maps:** most kill objectives have no place to pin, so a **☠** banner at
  the top right of the map, above **★ Favourites**, lists your active quests' kills left on that map, the ones naming the
  fewest maps first, then the ones for any map (marked **any map**: ones naming no map, saying "any
  location", or naming six maps or more, as tarkov.dev does for many gun and headshot kills), even on
  a map tarkov.dev's list leaves out. The heading counts them (**3 kill objectives (1 on any map)**). Each gives the quest, what to
  kill and with what (a gun, headshots, from a distance) and how many are done, such as **2 / 5**.
  Click a quest to open its panel; click the banner's heading to fold it (it's remembered).
  **Only quests I can do** leaves out quests a key you don't have holds up. With guns chosen for the
  map in the **Weapons** tab, the kills they complete come first, highlighted with the gun that does
  (**★ AKMS**), the heading counts them (**1 with your AKMS**, or **3 with your guns** for two), and
  kills that need another particular weapon say **needs another gun**.
- **Keys on the maps:** tick **Locks for keys your quests need** to see each locked door or
  container they open (green when you have the key) and the loose loot spots where the ones you
  don't have can spawn. A key opened from the Keys tab's **Show on map** is highlighted, with how many
  locks and spots it has on this map. Tick **Locks you have keys for** to see every locked door and
  container your own keys open, so you know where to loot. On the Lab, locks opened by a coloured
  keycard are drawn in the card's colour (red, green, blue, violet, yellow, black), with a green ring
  when you have the card; the legend lists the colours on the map.
- **Story steps on the maps:** nobody publishes where story steps are (tarkov.dev leaves the story
  out, and the wiki describes places in words), so the app works out which map each step is on from
  the step and its part of the wiki's guide, and lists the unfinished ones under **Story steps
  here**, below **Quests on this map**. A step that names a place the map knows (the Resort, Lexos, the Tunnel extract) gets a
  dashed **≈ roughly here** pin there. **Pin it** (or **Pin it exactly**) lets you click where a step
  really is: your pin is kept (in every game mode), and **Move** and **Remove** change it. In a
  chapter's panel, steps with no map can be pinned on any map you pick (point at the step to see
  the picker).
- **Favourites on the map:** star (☆) items in Items to collect's **Items needed**, a station's
  next level in **Upgrades**, or quests (in the Quests list or a quest's panel), and the
  **★ Favourites** panel at the top right of the map lists what they still need from raids: items
  you can't buy, trade for or craft now (**can't get yet**, all of what's missing), the copies that
  must be found in raid (**found in raid**), and for a starred quest the items it still needs
  handed over or planted plus the quest items to pick up (**quest item**). Each says how many and
  what it's for; one item wanted by several favourites is listed once. Built levels and finished
  quests drop out by themselves. Click the panel's heading to fold it away (it's remembered).
  Favourites are kept per game mode.
- **Where to find them:** under each item the panel says where it can turn up on the map you're
  looking at: how many loose loot spots it can spawn at (tarkov.dev's map data) and the containers
  likeliest to hold it, with the chance one search turns one up (**Here: 6 loose spots · Technical
  supply crate 2%, Duffle bag 0.5%**; hover for more). **Show** draws a transparent circle in the
  item's own colour over the area where it turns up most on that map (its loose spots, and the
  containers that can hold it weighted by their chance), not every spot. Show as many items as you
  like: each gets its own circle, and hovering one shows the icons of the items that turn up there,
  with how many loose spots and containers it covers. The items you show are remembered, follow you
  from map to map (each map gets its own circle), and drop off when they're no longer needed.
  **Better on Customs** (say) opens a map that gives clearly more chances to find it.
- **Raids:** each raid's map, whether you went in as a PMC or a scav, queue and loading times, and
  how long it lasted, plus every flea sale (item, buyer, money received) and expired offer.

The game only writes its logs between raids, so updates appear once you're back in the menu. How a
raid ended (survived, killed, run-through) isn't in the logs, and neither is the scav cooldown.

### How an item's worth is calculated

| Flea access at your level | Worth                                                                        |
| ------------------------- | ---------------------------------------------------------------------------- |
| Sellable                  | The higher of the flea price minus the listing fee, or the best trader price |
| Locked or flea banned     | Best trader price                                                            |

The flea price is the current lowest offer, or the 24h average if there is no current offer.
The listing fee uses the same formula as tarkov.dev (without the Intelligence Center discount).
You can turn off fee subtraction in Settings. Weapon presets and items with no known sell price
are left out.

### Things to know

- **PvP Season uses PvP prices.** tarkov.dev doesn't publish Season economy data, so Season mode
  shows PvP prices with a warning banner. Season has its own economy, so real values may differ.
- **Container loot tables are from mid-2025.** They come from the SPT (Single Player Tarkov)
  community project's server database, which recorded what turned up in each container in live
  raids. The newest items in it date from July 2025, before Tarkov 1.0, so items added since then
  never show up as container loot, and there's no data for Terminal. The app shows the date next
  to the container list.
- **Stackable items** (ammo, money) are valued per single unit, not per full stack. That makes
  containers full of money (safes, cash registers) look worse than they are.

### Optional: tarkov-market fallback

If tarkov.dev can't be reached, the app can fetch PvP and PvE prices from
[tarkov-market](https://tarkov-market.com/dev/api) instead. This needs an API key, which requires
a tarkov-market Pro account. Paste it into **Settings → tarkov-market fallback**. The key is
encrypted with Windows DPAPI and stored only on your PC. Without a key, the app falls back to its
offline cache.

### Where data is stored

Settings, the encrypted API key, the price and quest caches, the flea price recordings (`trends\`,
about 1 MB a day), your quest progress, raid history, hideout, keys and pins on story steps (`player.json`), where the app got to in the
game's logs (`logs\`), quest guides from the wiki (`cache\quest-guides\`) and downloaded map
images and item pictures (`map-cache\`) live in
`%APPDATA%\Tarkov Loot Optimiser`. Delete that folder to reset the app.

## Development

Requires Node.js 22+.

```sh
npm ci
npm run dev          # run the app with hot reload
npm test             # unit tests (Vitest)
npm run typecheck
npm run lint         # ESLint (TypeScript and React hooks rules)
npm run format       # Prettier
npm run build        # compile main, preload and renderer into out/
npm run dist         # build a Windows installer into dist/ (run on Windows)
npm run smoke:api    # check the live tarkov.dev data still matches what the app expects
npm run smoke:app    # after a build: open every tab and Settings, failing on any error (Linux: xvfb-run -a)
npm run data:containers  # regenerate the bundled container loot tables (see below)
npm run data:container-images  # re-download container pictures from the Tarkov wiki
npm run data:maps    # regenerate the bundled map projections and floors from tarkov.dev
```

### Project layout

```
src/shared/     Types, game modes, settings validation, item and container valuation,
                flea trend analysis (fleaTrends.ts), the item tracker (hideout.ts), the
                To do tab's map ranking (todo.ts), the key tracker (keys.ts), guns for
                kill quests (weapons.ts) and the Hideout tab's crafting plan (crafting.ts)
src/main/       Electron main process: settings, price fetching and caching, auto-updater,
                container loot tables, tray (background.ts)
  pricing/      json.tarkov.dev, tarkov.dev GraphQL and tarkov-market clients, fallback chain,
                refresh timer
  trends/       Flea price recorder and the trend analysis service
  logs/         Finding and reading the game's log files
  quests/       Quest and map data, and the player's progress and raid history
  maps/         The map image cache (tarkov-map:// scheme)
  scan/         OCR for the scav case scanner (Tesseract), item pictures, the latest screenshot
  data/         containerLoot.json, generated by scripts/build-container-loot.ts
src/preload/    The typed bridge exposed to the UI as window.api
src/renderer/   React UI (Zustand store, virtualized item table, Leaflet maps, three.js 3D maps in
                lib/mapScene.ts, the screenshot scanner in lib/scavScan.ts); data/mapConfigs.json
                is generated by scripts/build-map-configs.ts, data/posterMaps.json holds how the 2D
                maps (and their floors and insets) line up with game coordinates
tests/          Unit tests with API fixtures
```

All network requests happen in the main process. The UI never sees the API key.

### Container loot tables

`src/main/data/containerLoot.json` is generated, not hand-written. `npm run data:containers`
downloads SPT's per-map `staticLoot.json` files, merges container variants that share a name
(for example the several kinds of jacket), and writes a compact copy. By default it reads the
archived [sp-tarkov/server-csharp](https://github.com/sp-tarkov/server-csharp) repository
(NCSA licence). `npm run data:containers -- --source tushonka` reads its maintained successor,
[SP-Tushonka/server-csharp](https://github.com/SP-Tushonka/server-csharp) (CC BY-NC-SA 4.0),
if newer tables appear there (in October 2026 they were still the same). Each kind of container
also lists the game's template ids it's made of, which is how tarkov.dev's maps name the
containers at each spot, so the Maps tab can place them. The CI smoke test warns when too many of the bundled items no
longer exist on tarkov.dev.

### Container pictures

`src/renderer/src/assets/containers/` holds a picture of each container: the lead image of its
page on the Official Escape from Tarkov Wiki, with `credits.json` recording where each came from.
`npm run data:container-images` downloads them. The **Container images** workflow runs it in CI
and commits the result whenever the script or `scripts/container-image-titles.json` changes (or
when started by hand). That JSON file lists which wiki pages to try for a container when its page
isn't named like the container, and an empty list means "no picture". Images of maps are skipped.

### Releasing

CI (`.github/workflows/ci.yml`) runs on every push:

- format check, typecheck, tests and a build;
- an app smoke test: the built app, with an empty profile, goes through every tab, each tab's own
  tabs and Settings, and fails on any error a page shows or logs;
- a Windows installer build, attached to the run as an artifact;
- a live tarkov.dev smoke test. This one doesn't block anything if tarkov.dev is down.

To publish a release:

```sh
npm version 0.2.0        # bumps package.json and creates the v0.2.0 tag
git push --follow-tags
```

The tag triggers `.github/workflows/release.yml`. It checks that the tag matches
`package.json`, runs the tests, builds the installer and publishes it to GitHub Releases along
with the `latest.yml` file that installed copies read to find updates.

> Auto-update downloads from this repository's public releases. If the repository is private,
> installed copies can't see new releases.

## Credits

Price, item, quest and map data: [tarkov.dev](https://tarkov.dev) and
[tarkov-market](https://tarkov-market.com). Map projections: tarkov.dev's
[site](https://github.com/the-hideout/tarkov-dev) (MIT). Map images:
[tarkov.dev's SVG maps](https://github.com/the-hideout/tarkov-dev-svg-maps) by Shebuka and others
(CC BY-NC-SA 4.0), [Re3MR](https://reemr.se)'s 2D maps of Factory, Icebreaker, Labyrinth and
Terminal (CC BY-NC-SA 4.0, fetched from tarkov.dev's repository), and the 2D maps of Customs
(monkimonkimonk and Glory4Lyfe), Ground Zero (xTycho), Woods, Shoreline, Reserve, Lighthouse and
Streets (Jindouz, Shoreline from monkimonkimonk's) and Interchange (Re3MR) as shown on
[db4tarkov.com](https://db4tarkov.com/map) (CC BY-NC-SA 4.0, fetched from its CDN), and the Lab's
interactive map image by Jindouz from the
[Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com/wiki/Map:The_Lab) (CC BY-SA 3.0,
fetched from its CDN). Pin icons: [Material Design Icons](https://pictogrammers.com/library/mdi/)
(Apache-2.0). Map rendering: [Leaflet](https://leafletjs.com) (BSD-2-Clause) and [three.js](https://threejs.org) (MIT). Screenshot text
recognition: [Tesseract.js](https://github.com/naptha/tesseract.js) and its English model
(Apache-2.0). The log formats
follow what [TarkovMonitor](https://github.com/the-hideout/TarkovMonitor) documents.
Container loot tables: the [SPT](https://github.com/sp-tarkov/server-csharp) project's server
database (NCSA licence). Container pictures, and quest guides and their pictures: the
[Official Escape from Tarkov Wiki](https://escapefromtarkov.fandom.com) (CC BY-SA 3.0).
Not affiliated with or endorsed by Battlestate Games.
