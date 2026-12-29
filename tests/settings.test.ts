import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createSettingsStore, type SecretCodec } from '../src/main/settings'
import { DEFAULT_SETTINGS, gunsFor, mergeSettings, sanitizeSettings } from '../src/shared/settings'
import { tempDir } from './helpers'

// A reversible stand-in for safeStorage so tests can check the key isn't stored in plain text.
const codec: SecretCodec = {
  isAvailable: () => true,
  encrypt: (plain) => Buffer.from(`enc:${[...plain].reverse().join('')}`),
  decrypt: (data) => [...data.toString().slice(4)].reverse().join('')
}

describe('sanitizeSettings', () => {
  it('returns defaults for garbage', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings('nope')).toEqual(DEFAULT_SETTINGS)
  })

  it('clamps and validates every field', () => {
    const s = sanitizeSettings({
      gameMode: 'arena',
      playerLevels: { pvp: 0, pve: 99, season: '20' },
      refreshIntervalMin: 0,
      sort: { key: 'bogus', dir: 'asc' },
      pool: { category: 'keys', containerId: 42, mapId: '' },
      containerSort: 'price',
      hideLocked: 'yes'
    })
    expect(s.gameMode).toBe('pvp')
    expect(s.playerLevels).toEqual({ pvp: 1, pve: 62, season: 20 })
    expect(s.refreshIntervalMin).toBe(1)
    expect(s.sort).toEqual({ key: 'valuePerSlot', dir: 'asc' })
    expect(s.pool).toEqual({ containerId: null, mapId: null })
    expect(s.containerSort).toBe('value')
    expect(s.hideLocked).toBe(false)
  })

  it('keeps a valid container and map selection', () => {
    expect(
      sanitizeSettings({ pool: { containerId: 'jacket', mapId: 'bigmap' }, containerSort: 'name' })
    ).toMatchObject({ pool: { containerId: 'jacket', mapId: 'bigmap' }, containerSort: 'name' })
  })

  it('merges nested patches', () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, {
      playerLevels: { ...DEFAULT_SETTINGS.playerLevels, pve: 42 }
    })
    expect(merged.playerLevels).toEqual({ pvp: 15, pve: 42, season: 1 })
    expect(
      mergeSettings(DEFAULT_SETTINGS, { trends: { ...DEFAULT_SETTINGS.trends, days: 30 } }).trends
    ).toEqual({ ...DEFAULT_SETTINGS.trends, days: 30 })
  })

  it('defaults to flea trend filters that still list items', () => {
    expect(DEFAULT_SETTINGS.trends).toMatchObject({
      minOffers: 25,
      minPrice: 10_000,
      minProfit: 2_000,
      minConsistency: 0.6,
      minSwing: 0.15
    })
    expect(sanitizeSettings({ trends: { minSwing: 5 } }).trends.minSwing).toBe(2)
    expect(sanitizeSettings({ trends: { minSwing: -1 } }).trends.minSwing).toBe(0)
    expect(sanitizeSettings({ trends: { minSwing: 0 } }).trends.minSwing).toBe(0)
  })

  it('splits the day into 3-hour parts unless told otherwise, and shows every time of day', () => {
    // Settings from before 1.13.0 have neither.
    expect(sanitizeSettings({ trends: { days: 14 } }).trends).toMatchObject({
      intervalHours: 3,
      nowOnly: false
    })
    expect(sanitizeSettings({ trends: { intervalHours: 6, nowOnly: true } }).trends).toMatchObject({
      intervalHours: 6,
      nowOnly: true
    })
    expect(sanitizeSettings({ trends: { intervalHours: 5, nowOnly: 'yes' } }).trends).toMatchObject({
      intervalHours: 3,
      nowOnly: false
    })
  })

  it("moves filters left at 1.3.0's defaults to the new ones, keeping the player's own", () => {
    const saved130 = {
      days: 14,
      minOffers: 25,
      minPrice: 5_000,
      minProfit: 1_000,
      minConsistency: 0.6,
      sort: 'swing',
      tradableOnly: true
    }
    expect(sanitizeSettings({ trends: saved130 }).trends).toEqual({
      ...DEFAULT_SETTINGS.trends,
      days: 14,
      sort: 'swing'
    })
    expect(
      sanitizeSettings({ trends: { ...saved130, minOffers: 80, minConsistency: 0.5 } }).trends
    ).toMatchObject({
      minOffers: 80,
      minPrice: 10_000,
      minProfit: 2_000,
      minConsistency: 0.5,
      minSwing: 0.15
    })
    // Saved by a later version: the values are the player's, even when they match 1.3.0's.
    expect(sanitizeSettings({ trends: { ...saved130, minSwing: 0.1 } }).trends).toMatchObject({
      minOffers: 25,
      minPrice: 5_000,
      minSwing: 0.1
    })
  })

  it("moves filters left at 1.3.1's tight defaults (which emptied the list) to the new ones, once", () => {
    const saved131 = {
      days: 7,
      minOffers: 50,
      minPrice: 20_000,
      minProfit: 5_000,
      minConsistency: 0.7,
      minSwing: 0.3,
      sort: 'profit',
      tradableOnly: true
    }
    const migrated = sanitizeSettings({ trends: saved131 })
    expect(migrated.trends).toEqual(DEFAULT_SETTINGS.trends)
    expect(migrated.settingsVersion).toBe(3)
    expect(sanitizeSettings({ trends: { ...saved131, minOffers: 80 } }).trends).toMatchObject({
      minOffers: 80,
      minSwing: 0.15
    })
    // Chosen again after the update: kept.
    expect(sanitizeSettings({ settingsVersion: 2, trends: saved131 }).trends.minSwing).toBe(0.3)
    expect(mergeSettings(migrated, { trends: { ...migrated.trends, minSwing: 0.3 } }).trends.minSwing).toBe(
      0.3
    )
  })

  it('validates the quests, maps and raids settings', () => {
    expect(
      sanitizeSettings({
        view: 'maps',
        gameLogsDir: 'D:\\Games\\EFT\\Logs',
        quests: {
          statuses: ['active', 'bogus', 'completed'],
          traderId: 't',
          mapId: '',
          kappaOnly: true,
          faction: 'BEAR'
        },
        maps: {
          mapKey: 'streets-of-tarkov',
          questScope: 'available',
          showSpawns: true,
          showLabels: false,
          showSnipers: false,
          faction: 'scav'
        }
      })
    ).toMatchObject({
      view: 'maps',
      gameLogsDir: 'D:\\Games\\EFT\\Logs',
      quests: {
        statuses: ['active', 'completed'],
        traderId: 't',
        mapId: null,
        kappaOnly: true,
        lightkeeperOnly: false,
        faction: 'BEAR'
      },
      maps: {
        mapKey: 'streets-of-tarkov',
        // Active + available went in 1.40.0.
        questScope: 'active',
        showExtracts: true,
        showSpawns: true,
        showTransits: true,
        showLabels: false,
        showBosses: true,
        showSnipers: false,
        faction: 'scav',
        favouritesOpen: true,
        highlighted: [],
        killsOpen: true
      }
    })
    // Event quests from the wiki (since 1.22.0): titles, once each, trimmed.
    expect(DEFAULT_SETTINGS.quests.wikiQuests).toEqual([])
    expect(
      sanitizeSettings({
        quests: { wikiQuests: [' Fog of War', 'Fog of War', '', 3, 'x'.repeat(201), 'Duck Hunt'] }
      }).quests.wikiQuests
    ).toEqual(['Fog of War', 'Duck Hunt'])
    expect(sanitizeSettings({ quests: { wikiQuests: 'Fog of War' } }).quests.wikiQuests).toEqual([])
    // Corrections from the wiki (since 1.36.0): on unless switched off.
    expect(DEFAULT_SETTINGS.quests.wikiCorrections).toBe(true)
    expect(sanitizeSettings({ quests: {} }).quests.wikiCorrections).toBe(true)
    expect(sanitizeSettings({ quests: { wikiCorrections: false } }).quests.wikiCorrections).toBe(false)
    // So are the quests only the wiki has (since 1.37.0).
    expect(DEFAULT_SETTINGS.quests.wikiOnlyQuests).toBe(true)
    expect(sanitizeSettings({ quests: {} }).quests.wikiOnlyQuests).toBe(true)
    expect(sanitizeSettings({ quests: { wikiOnlyQuests: false } }).quests.wikiOnlyQuests).toBe(false)
    // The 2D maps are the only ones since 1.27.0: an old style setting is dropped. The favourites panel
    // over the map is open unless closed.
    expect(sanitizeSettings({ maps: { style: 'tarkov-dev' } }).maps).not.toHaveProperty('style')
    expect(sanitizeSettings({ maps: {} }).maps.favouritesOpen).toBe(true)
    expect(sanitizeSettings({ maps: { favouritesOpen: false } }).maps.favouritesOpen).toBe(false)
    // The kill banner over the map (since 1.33.0): open unless folded.
    expect(sanitizeSettings({ maps: {} }).maps.killsOpen).toBe(true)
    expect(sanitizeSettings({ maps: { killsOpen: false } }).maps.killsOpen).toBe(false)
    // The 3D maps (since 1.74.0): 2D unless switched.
    expect(sanitizeSettings({ maps: {} }).maps.view3d).toBe(false)
    expect(sanitizeSettings({ maps: { view3d: true } }).maps.view3d).toBe(true)
    // Items shown on the map: ids only, each once, at most 20.
    expect(
      sanitizeSettings({
        maps: { highlighted: ['a1', 'a1', 'bad id!', 7, ...Array.from({ length: 30 }, (_, i) => `i${i}`)] }
      }).maps.highlighted
    ).toEqual(['a1', ...Array.from({ length: 19 }, (_, i) => `i${i}`)])
    expect(sanitizeSettings({ maps: { highlighted: 'x' } }).maps.highlighted).toEqual([])
    expect(
      sanitizeSettings({
        view: 'nope',
        gameLogsDir: 5,
        quests: { faction: 'Scav' },
        maps: { mapKey: '../x', questScope: 'x', style: 'satellite', faction: 'bear', showLabels: 1 }
      })
    ).toMatchObject({
      view: 'loot',
      gameLogsDir: null,
      quests: DEFAULT_SETTINGS.quests,
      maps: { mapKey: 'customs', questScope: 'active', faction: 'pmc', showLabels: true }
    })
  })

  it('validates the hideout view and its options', () => {
    expect(DEFAULT_SETTINGS.hideout).toEqual({
      scope: 'all',
      questScope: 'active',
      source: 'all',
      hideDone: false,
      firOnly: false,
      keepOnly: false,
      sellOnly: false,
      scanSellBuyable: true,
      scanHighlight: 'all',
      tab: 'items',
      craftsReadyOnly: true
    })
    const chosen = { scope: 'next', hideDone: true, firOnly: true, keepOnly: true, tab: 'upgrades' } as const
    expect(sanitizeSettings({ view: 'hideout', hideout: chosen })).toMatchObject({
      view: 'hideout',
      hideout: chosen
    })
    expect(sanitizeSettings({ hideout: { ...chosen, tab: 'scav' } }).hideout.tab).toBe('scav')
    expect(
      sanitizeSettings({ hideout: { scope: 'some', hideDone: 'yes', firOnly: 1, keepOnly: 'on', tab: 'x' } })
        .hideout
    ).toEqual(DEFAULT_SETTINGS.hideout)
    // Settings saved by 1.8.0 have neither filter.
    expect(
      sanitizeSettings({ hideout: { scope: 'next', hideDone: true, tab: 'items' } }).hideout
    ).toMatchObject({
      firOnly: false,
      keepOnly: false
    })
    expect(
      mergeSettings(DEFAULT_SETTINGS, { hideout: { ...DEFAULT_SETTINGS.hideout, scope: 'next' } }).hideout
    ).toEqual({ ...DEFAULT_SETTINGS.hideout, scope: 'next' })
  })

  it('keeps the tracker’s quest scope and sell filter, and never both "only" filters', () => {
    const hideout = (raw: Record<string, unknown>) => sanitizeSettings({ hideout: raw }).hideout
    // Settings saved before 1.14.0: active quests, no sell filter.
    expect(hideout({ scope: 'next', keepOnly: true })).toMatchObject({
      questScope: 'active',
      sellOnly: false
    })
    expect(hideout({ questScope: 'all', sellOnly: true })).toMatchObject({
      questScope: 'all',
      sellOnly: true
    })
    expect(hideout({ questScope: 'none', sellOnly: 'yes' })).toMatchObject({
      questScope: 'active',
      sellOnly: false
    })
    expect(hideout({ keepOnly: true, sellOnly: true })).toMatchObject({ keepOnly: true, sellOnly: false })
    // The screenshot scanner's "sell what I can buy or craft later" is on by default since 1.25.0, and
    // turned on for settings saved before then; after that, switching it off sticks.
    expect(hideout({}).scanSellBuyable).toBe(true)
    expect(hideout({ scanSellBuyable: false }).scanSellBuyable).toBe(true)
    const saved = (version: number, raw: Record<string, unknown>) =>
      sanitizeSettings({ settingsVersion: version, hideout: raw }).hideout.scanSellBuyable
    expect(saved(2, { scanSellBuyable: false })).toBe(true)
    expect(saved(3, { scanSellBuyable: false })).toBe(false)
    expect(saved(3, {})).toBe(true)
  })

  it('keeps which quests the quest pages show: all, the story or side quests (since 1.61.0)', () => {
    expect(DEFAULT_SETTINGS.quests.kind).toBe('all')
    expect(sanitizeSettings({ quests: { kind: 'story' } }).quests.kind).toBe('story')
    expect(sanitizeSettings({ quests: { kind: 'side' } }).quests.kind).toBe('side')
    expect(sanitizeSettings({ quests: { kind: 'main' } }).quests.kind).toBe('all')
    expect(sanitizeSettings({}).quests.kind).toBe('all')
  })

  it('keeps how each table is sorted, and drops what isn’t a table’s sort (since 1.59.0)', () => {
    expect(DEFAULT_SETTINGS.tableSorts).toEqual({})
    expect(
      sanitizeSettings({
        tableSorts: {
          'scan-loot': { key: 'do', desc: false },
          raids: { key: 'when', desc: true },
          crafts: { key: 'perHour', desc: true },
          'Bad Id': { key: 'do', desc: true },
          keys: { key: 'no spaces allowed', desc: true },
          'hand-over': 'per-hour'
        }
      }).tableSorts
    ).toEqual({
      'scan-loot': { key: 'do', desc: false },
      raids: { key: 'when', desc: true },
      crafts: { key: 'perHour', desc: true }
    })
    // Replaced whole, so a table going back to its own order drops out.
    const current = sanitizeSettings({ tableSorts: { raids: { key: 'when', desc: true } } })
    expect(mergeSettings(current, { tableSorts: {} }).tableSorts).toEqual({})
    expect(mergeSettings(current, { view: 'raids' }).tableSorts).toEqual({
      raids: { key: 'when', desc: true }
    }) // Flea trends keep their own sort, now either way and by any column.
    expect(DEFAULT_SETTINGS.trends).toMatchObject({ sort: 'profit', sortDesc: true })
    expect(sanitizeSettings({ trends: { sort: 'name', sortDesc: false } }).trends).toMatchObject({
      sort: 'name',
      sortDesc: false
    })
    expect(sanitizeSettings({ trends: { sort: 'profit' } }).trends.sortDesc).toBe(true)
  })

  it('keeps each tab’s hidden sidebar sections and whether it’s collapsed (since 1.26.0)', () => {
    expect(DEFAULT_SETTINGS.sidebars).toEqual({})
    expect(sanitizeSettings({}).sidebars).toEqual({})
    expect(
      sanitizeSettings({
        sidebars: {
          todo: { hidden: ['Keys to get', 'Keys to get', 7, '', 'x'.repeat(61)], collapsed: 'yes' },
          maps: { collapsed: true },
          nowhere: { hidden: ['Map'] },
          keys: { hidden: [], collapsed: false },
          raids: 'hidden'
        }
      }).sidebars
    ).toEqual({
      todo: { hidden: ['Keys to buy'], collapsed: false },
      maps: { hidden: [], collapsed: true }
    })
    // One tab's change leaves the others.
    // A section hidden under its old name stays hidden under its new one.
    expect(
      sanitizeSettings({ sidebars: { todo: { hidden: ['Keys to get', 'On any map'], collapsed: false } } })
        .sidebars.todo?.hidden
    ).toEqual(['Keys to buy', 'On any map'])
    const before = sanitizeSettings({ sidebars: { maps: { hidden: ['Map layers'], collapsed: false } } })
    expect(mergeSettings(before, { sidebars: { todo: { hidden: [], collapsed: true } } }).sidebars).toEqual({
      maps: { hidden: ['Map layers'], collapsed: false },
      todo: { hidden: [], collapsed: true }
    })
  })

  it('keeps whose items the list shows, and the To do view (since 1.16.0)', () => {
    const hideout = (raw: Record<string, unknown>) => sanitizeSettings({ hideout: raw }).hideout
    // Settings saved before 1.16.0 list both.
    expect(hideout({ scope: 'next' }).source).toBe('all')
    expect(hideout({ source: 'hideout' }).source).toBe('hideout')
    expect(hideout({ source: 'quests' }).source).toBe('quests')
    expect(hideout({ source: 'stash' }).source).toBe('all')
    expect(sanitizeSettings({ view: 'todo' }).view).toBe('todo')
  })

  it('keeps the key options (since 1.17.0)', () => {
    // Settings saved before 1.17.0: every quest's keys listed, no map layer.
    const old = sanitizeSettings({ view: 'keys', maps: { mapKey: 'woods' } })
    expect(old.view).toBe('keys')
    expect(old.keys).toEqual({
      scope: 'all',
      otherOpen: false,
      tab: 'list',
      map: null,
      shareName: '',
      friends: []
    })
    expect(old.maps.showKeys).toBe(false)
    const chosen = sanitizeSettings({
      keys: { scope: 'available', otherOpen: true, tab: 'scan', map: 'customs', shareName: ' Will ' },
      maps: { showKeys: true }
    })
    expect(chosen.keys).toEqual({
      // Active + available went in 1.40.0.
      scope: 'active',
      otherOpen: true,
      tab: 'scan',
      map: 'customs',
      shareName: 'Will',
      friends: []
    })
    // Before 1.32.0 "Every key" showed the other keys: they start unfolded.
    expect(sanitizeSettings({ keys: { list: 'all' } }).keys.otherOpen).toBe(true)
    expect(sanitizeSettings({ keys: { list: 'needed' } }).keys.otherOpen).toBe(false)
    expect(chosen.maps.showKeys).toBe(true)
    expect(
      sanitizeSettings({ keys: { scope: 'some', otherOpen: 'x', tab: 'y', map: 'No Such Map!' } }).keys
    ).toEqual({
      scope: 'all',
      otherOpen: false,
      tab: 'list',
      map: null,
      shareName: '',
      friends: []
    })
    expect(
      mergeSettings(DEFAULT_SETTINGS, { keys: { ...DEFAULT_SETTINGS.keys, scope: 'active' } }).keys.scope
    ).toBe('active')
  })

  it('keeps the quests taken off the map: valid ids once each (since 1.41.0)', () => {
    expect(sanitizeSettings({}).maps.hiddenQuests).toEqual([])
    expect(
      sanitizeSettings({
        maps: {
          hiddenQuests: [
            '5936d90786f7742b1420ba5b',
            'wiki-make-amends',
            'story:ch1',
            5,
            '<b>',
            'wiki-make-amends'
          ]
        }
      }).maps.hiddenQuests
    ).toEqual(['5936d90786f7742b1420ba5b', 'wiki-make-amends', 'story:ch1'])
    expect(sanitizeSettings({ maps: { hiddenQuests: 'all' } }).maps.hiddenQuests).toEqual([])
  })

  it('keeps the Hideout tab’s minimum profit time, list order, filters and layout (since 1.49.0)', () => {
    expect(sanitizeSettings({}).crafting).toEqual({
      minProfitMinutes: 30,
      sort: { key: 'priority', desc: false },
      firOnly: false,
      currentOnly: false,
      layout: 'tiles',
      notifyDone: true,
      timePercent: 100
    })
    expect(sanitizeSettings({ crafting: { notifyDone: false } }).crafting.notifyDone).toBe(false)
    expect(sanitizeSettings({ crafting: { timePercent: 80 } }).crafting.timePercent).toBe(80)
    expect(sanitizeSettings({ crafting: { timePercent: 82 } }).crafting.timePercent).toBe(100)
    expect(
      sanitizeSettings({
        view: 'crafting',
        crafting: {
          minProfitMinutes: 120,
          sort: { key: 'time', desc: true },
          firOnly: true,
          currentOnly: true,
          layout: 'list'
        }
      })
    ).toMatchObject({
      view: 'crafting',
      crafting: {
        minProfitMinutes: 120,
        sort: { key: 'time', desc: true },
        firOnly: true,
        currentOnly: true,
        layout: 'list'
      }
    })
    expect(
      sanitizeSettings({
        crafting: { minProfitMinutes: 7, sort: { key: 'colour' }, firOnly: 'yes', layout: 'grid' }
      }).crafting
    ).toEqual({
      minProfitMinutes: 30,
      sort: { key: 'priority', desc: false },
      firOnly: false,
      currentOnly: false,
      layout: 'tiles',
      notifyDone: true,
      timePercent: 100
    })
  })

  it('keeps the Crafts view and its filter (since 1.47.0)', () => {
    expect(sanitizeSettings({}).hideout).toMatchObject({ tab: 'items', craftsReadyOnly: true })
    expect(sanitizeSettings({ hideout: { tab: 'crafts', craftsReadyOnly: false } }).hideout).toMatchObject({
      tab: 'crafts',
      craftsReadyOnly: false
    })
    expect(sanitizeSettings({ hideout: { tab: 'barters' } }).hideout.tab).toBe('items')
  })

  it('keeps whether the map shows the locks your keys open (since 1.44.0)', () => {
    expect(sanitizeSettings({}).maps.showOwnedLocks).toBe(false)
    expect(sanitizeSettings({ maps: { showOwnedLocks: true } }).maps.showOwnedLocks).toBe(true)
    expect(sanitizeSettings({ maps: { showOwnedLocks: 'yes' } }).maps.showOwnedLocks).toBe(false)
  })

  it('drops the Lab map choice the Map Genie option kept (1.45.0, removed in 1.46.0)', () => {
    expect(sanitizeSettings({ maps: { labMap: 'mapgenie' } }).maps).not.toHaveProperty('labMap')
  })

  it('turns Active + available into Active, and keeps the global settings moved to Settings (1.40.0)', () => {
    const old = sanitizeSettings({
      maps: { questScope: 'available' },
      keys: { scope: 'available' },
      todo: { show: 'doable', squadKeys: false, view: 'full' },
      trends: { intervalHours: 3, days: 30 },
      quests: { wikiCorrections: false, wikiOnlyQuests: false }
    })
    expect(old.maps.questScope).toBe('active')
    expect(old.keys.scope).toBe('active')
    expect(old.todo).toMatchObject({ show: 'doable', squadKeys: false, view: 'full' })
    expect(old.trends).toMatchObject({ intervalHours: 3, days: 30 })
    expect(old.quests).toMatchObject({ wikiCorrections: false, wikiOnlyQuests: false })
    expect(sanitizeSettings({ maps: { questScope: 'none' } }).maps.questScope).toBe('none')
    expect(sanitizeSettings({ keys: { scope: 'all' } }).keys.scope).toBe('all')
  })

  it('keeps friends’ keys: named, valid ids once each, each name once, at most 12 (since 1.34.0)', () => {
    const a = 'a'.repeat(24)
    const b = 'b'.repeat(24)
    const friends = sanitizeSettings({
      keys: {
        friends: [
          { name: ' Alex ', gameMode: 'pvp', keyIds: [a, a, 'nope', 3, b], importedAt: 5 },
          { name: '', gameMode: 'pvp', keyIds: [a] },
          { name: 'Sam', gameMode: 'arena', keyIds: [a] },
          { name: 'Sam', gameMode: 'pve', keyIds: 'x' },
          { name: 'Jo', gameMode: 'pve', keyIds: [b], importedAt: 'x' },
          { name: 'alex', gameMode: 'pve', keyIds: [b], importedAt: 7 },
          'Bob'
        ]
      }
    }).keys.friends
    expect(friends).toEqual([
      { name: 'Jo', gameMode: 'pve', keyIds: [b], importedAt: 0 },
      { name: 'alex', gameMode: 'pve', keyIds: [b], importedAt: 7 }
    ])
    const many = Array.from({ length: 15 }, (_, i) => ({ name: `F${i}`, gameMode: 'pvp', keyIds: [] }))
    const kept = sanitizeSettings({ keys: { friends: many } }).keys.friends
    expect(kept.map((f) => f.name)).toEqual(many.slice(3).map((f) => f.name))
    expect(sanitizeSettings({ keys: { shareName: 'x'.repeat(50) } }).keys.shareName).toHaveLength(32)
  })

  it('keeps the To do filters and view (since 1.19.0), and the map overview or list (since 1.20.0)', () => {
    expect(DEFAULT_SETTINGS.todo).toEqual({
      show: 'all',
      kinds: 'all',
      view: 'summary',
      layout: 'maps',
      squadKeys: false
    })
    // 1.17–1.18's key switch gives way to the filters' defaults.
    expect(sanitizeSettings({ todo: { keys: true } }).todo).toEqual(DEFAULT_SETTINGS.todo)
    const chosen = {
      show: 'doable',
      kinds: 'kill',
      view: 'full',
      layout: 'list',
      squadKeys: true
    } as const
    expect(sanitizeSettings({ todo: chosen }).todo).toEqual(chosen)
    expect(sanitizeSettings({ todo: { kinds: 'locate' } }).todo.kinds).toBe('locate')
    // Friends' keys count only when switched on (since 1.35.0).
    expect(sanitizeSettings({ todo: { squadKeys: 'yes' } }).todo.squadKeys).toBe(false)
    // 1.19 had no overview: it opens on it.
    expect(sanitizeSettings({ todo: { show: 'doable', kinds: 'kill', view: 'full' } }).todo.layout).toBe(
      'maps'
    )
    expect(sanitizeSettings({ todo: { show: 'some', kinds: 'loot', view: 1, layout: 'grid' } }).todo).toEqual(
      DEFAULT_SETTINGS.todo
    )
    expect(
      mergeSettings(DEFAULT_SETTINGS, { todo: { ...DEFAULT_SETTINGS.todo, show: 'doable' } }).todo.show
    ).toBe('doable')
  })

  it('keeps the gun chosen for each map in the Weapons tab, per game mode (since 1.54.0)', () => {
    const none = { pvp: {}, pve: {}, season: {} }
    expect(DEFAULT_SETTINGS.weapons).toEqual({ byMode: none, layout: 'tiles' })
    const byMode = { pvp: { customs: ['akms', 'm4a1'] }, pve: { woods: ['sv98'] }, season: {} }
    expect(sanitizeSettings({ view: 'weapons', weapons: { byMode, layout: 'list' } })).toMatchObject({
      view: 'weapons',
      weapons: { byMode, layout: 'list' }
    })
    // 1.54–1.57's one set for every mode (since 1.58.0, per mode): each mode starts from it.
    expect(sanitizeSettings({ weapons: { byMap: { customs: 'akms' } } }).weapons.byMode).toEqual({
      pvp: { customs: ['akms'] },
      pve: { customs: ['akms'] },
      season: { customs: ['akms'] }
    })
    // Map keys and ids that aren't, and 1.53's guns per quest, are dropped.
    expect(
      sanitizeSettings({
        weapons: {
          byMode: { pvp: { 'Bad Key': 'akm', lab: '', reserve: 5, shoreline: 'x'.repeat(65) } },
          layout: 'grid'
        },
        todo: { guns: { 'q:o': { itemId: 'akm', favourite: true } } }
      })
    ).toMatchObject({ weapons: { byMode: none, layout: 'tiles' }, todo: DEFAULT_SETTINGS.todo })
    expect(gunsFor({ gameMode: 'pve', weapons: { byMode, layout: 'tiles' } })).toEqual({ woods: ['sv98'] })
  })

  it('keeps up to two guns per map (since 1.62.0), and 1.54–1.61’s one gun as the first', () => {
    const guns = (raw: unknown): unknown =>
      sanitizeSettings({ weapons: { byMode: { pvp: raw } } }).weapons.byMode.pvp
    // One gun, saved as a string before 1.62.0.
    expect(guns({ customs: 'akms' })).toEqual({ customs: ['akms'] })
    // In the order chosen; repeats, a third and ones that aren't ids dropped; a map left with none too.
    expect(guns({ customs: ['m4a1', 'akms'] })).toEqual({ customs: ['m4a1', 'akms'] })
    expect(guns({ customs: ['akms', 'akms', 'm4a1'] })).toEqual({ customs: ['akms', 'm4a1'] })
    expect(guns({ customs: ['akms', 'm4a1', 'svd'] })).toEqual({ customs: ['akms', 'm4a1'] })
    expect(guns({ customs: [5, '', 'svd'], woods: [], lab: [null] })).toEqual({ customs: ['svd'] })
  })

  it('keeps what the Screenshots page highlights (since 1.64.0)', () => {
    expect(DEFAULT_SETTINGS.hideout.scanHighlight).toBe('all')
    const highlight = (scanHighlight: unknown): unknown =>
      sanitizeSettings({ hideout: { scanHighlight } }).hideout.scanHighlight
    expect(highlight('flea')).toBe('flea')
    expect(highlight('traders')).toBe('traders')
    expect(highlight('drop')).toBe('drop')
    expect(highlight('prapor')).toBe('all')
    expect(highlight(undefined)).toBe('all')
  })

  it('keeps the Loot tab’s "only items to save" filter', () => {
    expect(DEFAULT_SETTINGS.keepOnly).toBe(false)
    expect(sanitizeSettings({ keepOnly: true }).keepOnly).toBe(true)
    expect(sanitizeSettings({ keepOnly: 'yes' }).keepOnly).toBe(false)
    expect(mergeSettings(DEFAULT_SETTINGS, { keepOnly: true }).keepOnly).toBe(true)
  })

  it('validates the flea trends view and background options', () => {
    expect(
      sanitizeSettings({
        view: 'trends',
        backgroundRecording: true,
        startWithWindows: true,
        trends: {
          days: 14,
          minOffers: 50.4,
          minPrice: -5,
          minProfit: -2_000,
          minConsistency: 1.5,
          sort: 'swing',
          tradableOnly: false
        }
      })
    ).toMatchObject({
      view: 'trends',
      backgroundRecording: true,
      startWithWindows: true,
      trends: {
        days: 14,
        minOffers: 50,
        minPrice: 0,
        minProfit: -2_000,
        minConsistency: 1,
        sort: 'swing',
        tradableOnly: false
      }
    })
    expect(
      sanitizeSettings({
        view: 'charts',
        backgroundRecording: 'yes',
        trends: { days: 10, sort: 'random', minConsistency: 'most' }
      })
    ).toMatchObject({ view: 'loot', backgroundRecording: false, trends: DEFAULT_SETTINGS.trends })
  })
})

describe('settings store', () => {
  it('persists settings between sessions', async () => {
    const dir = await tempDir()
    const store = createSettingsStore({ dir, codec })
    await store.load()
    const { previous, current } = await store.update({
      gameMode: 'pve',
      playerLevels: { pvp: 15, pve: 33, season: 1 },
      hideLocked: true
    })
    expect(previous.gameMode).toBe('pvp')
    expect(current).toMatchObject({ gameMode: 'pve', hideLocked: true, hasTarkovMarketKey: false })

    const reopened = createSettingsStore({ dir, codec })
    expect(await reopened.load()).toMatchObject({
      gameMode: 'pve',
      playerLevels: { pve: 33 },
      hideLocked: true
    })
  })

  it('stores the tarkov-market key encrypted and can clear it', async () => {
    const dir = await tempDir()
    const store = createSettingsStore({ dir, codec })
    await store.load()
    const { current } = await store.update({ tarkovMarketApiKey: '  my-secret-key  ' })
    expect(current.hasTarkovMarketKey).toBe(true)
    expect(JSON.stringify(current)).not.toContain('my-secret-key')
    expect(await readFile(join(dir, 'secrets.json'), 'utf8')).not.toContain('my-secret-key')

    const reopened = createSettingsStore({ dir, codec })
    await reopened.load()
    expect(reopened.getTarkovMarketKey()).toBe('my-secret-key')

    await reopened.update({ tarkovMarketApiKey: null })
    const cleared = createSettingsStore({ dir, codec })
    expect((await cleared.load()).hasTarkovMarketKey).toBe(false)
  })

  it('recovers from a corrupt settings file', async () => {
    const dir = await tempDir()
    await writeFile(join(dir, 'settings.json'), '{"gameMode": "pve", ')
    const store = createSettingsStore({ dir })
    expect(await store.load()).toMatchObject({ ...DEFAULT_SETTINGS, hasTarkovMarketKey: false })
  })
})
