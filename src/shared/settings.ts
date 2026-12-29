import {
  DEFAULT_REFRESH_INTERVAL_MIN,
  MAX_PLAYER_LEVEL,
  MAX_REFRESH_INTERVAL_MIN,
  MIN_PLAYER_LEVEL,
  MIN_REFRESH_INTERVAL_MIN
} from './constants'
import { isGameMode } from './gameModes'
import { gameQuestId } from './storyIds'
import type { ColumnSort } from './tableSort'
import { MAX_MAP_GUNS } from './weapons'
import type { TrendSortKey } from './fleaTrends'
import type {
  AppView,
  CraftingSettings,
  CraftSortKey,
  WeaponsSettings,
  GameMode,
  HideoutSettings,
  KeyFriend,
  KeysSettings,
  TodoSettings,
  MapSettings,
  QuestSettings,
  QuestStatusFilter,
  Settings,
  SidebarSettings,
  SortKey,
  TrendInterval,
  TrendSettings
} from './types'

const SORT_KEYS: SortKey[] = ['valuePerSlot', 'worth', 'flea', 'trader', 'slots', 'name', 'chance', 'access']

/** 2: 1.5.0's looser flea trends defaults. 3: 1.25.0's screenshot scanner selling what can be got back. */
const SETTINGS_VERSION = 3

export const DEFAULT_SETTINGS: Settings = {
  settingsVersion: SETTINGS_VERSION,
  gameMode: 'pvp',
  playerLevels: { pvp: 15, pve: 15, season: 1 },
  hideLocked: false,
  keepOnly: false,
  refreshIntervalMin: DEFAULT_REFRESH_INTERVAL_MIN,
  subtractFleaFee: true,
  minValuePerSlot: 0,
  sort: { key: 'valuePerSlot', dir: 'desc' },
  pool: { containerId: null, mapId: null },
  containerSort: 'value',
  view: 'loot',
  trends: {
    days: 7,
    minOffers: 25,
    minPrice: 10_000,
    minProfit: 2_000,
    minConsistency: 0.6,
    minSwing: 0.15,
    sort: 'profit',
    sortDesc: true,
    tradableOnly: true,
    intervalHours: 3,
    nowOnly: false
  },
  backgroundRecording: false,
  startWithWindows: false,
  gameLogsDir: null,
  quests: {
    statuses: ['available', 'active'],
    traderId: null,
    mapId: null,
    kappaOnly: false,
    lightkeeperOnly: false,
    faction: null,
    wikiQuests: [],
    wikiCorrections: true,
    wikiOnlyQuests: true,
    askAfterRaid: true,
    kind: 'all'
  },
  maps: {
    mapKey: 'customs',
    questScope: 'active',
    showExtracts: true,
    showSpawns: false,
    showTransits: true,
    showLabels: true,
    showBosses: true,
    showSnipers: true,
    showKeys: false,
    showOwnedLocks: false,
    faction: 'pmc',
    favouritesOpen: true,
    highlighted: [],
    hiddenQuests: [],
    killsOpen: true,
    view3d: false
  },
  hideout: {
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
  },
  todo: { show: 'all', kinds: 'all', view: 'summary', layout: 'maps', squadKeys: false },
  weapons: { byMode: { pvp: {}, pve: {}, season: {} }, layout: 'tiles' },
  keys: { scope: 'all', otherOpen: false, tab: 'list', map: null, shareName: '', friends: [] },
  crafting: {
    minProfitMinutes: 30,
    sort: { key: 'priority', desc: false },
    firOnly: false,
    currentOnly: false,
    layout: 'tiles',
    notifyDone: true,
    timePercent: 100
  },
  sidebars: {},
  tableSorts: {}
}

const VIEWS: AppView[] = [
  'loot',
  'trends',
  'todo',
  'weapons',
  'quests',
  'hideout',
  'crafting',
  'keys',
  'maps',
  'raids'
]
const QUEST_STATUSES: QuestStatusFilter[] = ['available', 'active', 'locked', 'completed', 'failed']

function sanitizeQuests(raw: unknown): QuestSettings {
  const d = DEFAULT_SETTINGS.quests
  const r = isRecord(raw) ? raw : {}
  const statuses = Array.isArray(r.statuses)
    ? QUEST_STATUSES.filter((s) => (r.statuses as unknown[]).includes(s))
    : d.statuses
  return {
    statuses,
    traderId: optionalId(r.traderId),
    mapId: optionalId(r.mapId),
    kappaOnly: r.kappaOnly === true,
    lightkeeperOnly: r.lightkeeperOnly === true,
    faction: r.faction === 'USEC' || r.faction === 'BEAR' ? r.faction : null,
    wikiQuests: Array.isArray(r.wikiQuests)
      ? [
          ...new Set(
            r.wikiQuests
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim())
              .filter((t) => t && t.length <= MAX_WIKI_TITLE)
          )
        ].slice(0, MAX_WIKI_QUESTS)
      : [],
    wikiCorrections: r.wikiCorrections !== false,
    wikiOnlyQuests: r.wikiOnlyQuests !== false,
    askAfterRaid: r.askAfterRaid !== false,
    kind: r.kind === 'story' || r.kind === 'side' ? r.kind : 'all'
  }
}

/** Event quests kept from the wiki: titles are short, and nobody adds hundreds. */
const MAX_WIKI_TITLE = 200
export const MAX_WIKI_QUESTS = 200

/** More items than anyone would show on the map at once. */
const MAX_HIGHLIGHTED = 20
/** Quests taken off the map: more than any player has active at once. */
const MAX_HIDDEN_QUESTS = 500

function sanitizeMaps(raw: unknown): MapSettings {
  const d = DEFAULT_SETTINGS.maps
  const r = isRecord(raw) ? raw : {}
  return {
    mapKey: typeof r.mapKey === 'string' && /^[a-z0-9-]{1,40}$/.test(r.mapKey) ? r.mapKey : d.mapKey,
    // 'available' (Active + available) went in 1.40.0: it's Active now.
    questScope: r.questScope === 'none' ? 'none' : 'active',
    showExtracts: typeof r.showExtracts === 'boolean' ? r.showExtracts : d.showExtracts,
    showSpawns: typeof r.showSpawns === 'boolean' ? r.showSpawns : d.showSpawns,
    showTransits: typeof r.showTransits === 'boolean' ? r.showTransits : d.showTransits,
    showLabels: typeof r.showLabels === 'boolean' ? r.showLabels : d.showLabels,
    showBosses: typeof r.showBosses === 'boolean' ? r.showBosses : d.showBosses,
    showSnipers: typeof r.showSnipers === 'boolean' ? r.showSnipers : d.showSnipers,
    showKeys: r.showKeys === true,
    showOwnedLocks: r.showOwnedLocks === true,
    faction: r.faction === 'scav' ? 'scav' : 'pmc',
    favouritesOpen: r.favouritesOpen !== false,
    killsOpen: r.killsOpen !== false,
    view3d: r.view3d === true,
    highlighted: Array.isArray(r.highlighted)
      ? [
          ...new Set(
            r.highlighted.filter((id): id is string => typeof id === 'string' && /^[\w-]{1,40}$/.test(id))
          )
        ].slice(0, MAX_HIGHLIGHTED)
      : [],
    hiddenQuests: Array.isArray(r.hiddenQuests)
      ? [
          ...new Set(
            r.hiddenQuests
              .filter((id): id is string => typeof id === 'string' && /^[\w:.-]{1,80}$/.test(id))
              .map(gameQuestId)
          )
        ].slice(0, MAX_HIDDEN_QUESTS)
      : []
  }
}

function sanitizeHideout(raw: unknown, version: number): HideoutSettings {
  const r = isRecord(raw) ? raw : {}
  return {
    scope: r.scope === 'next' ? 'next' : 'all',
    questScope: r.questScope === 'all' ? 'all' : 'active',
    source: r.source === 'hideout' || r.source === 'quests' ? r.source : 'all',
    hideDone: r.hideDone === true,
    firOnly: r.firOnly === true,
    // The two "only" filters contradict each other; keep the older one if both were saved.
    keepOnly: r.keepOnly === true,
    sellOnly: r.sellOnly === true && r.keepOnly !== true,
    // On by default since 1.25.0, so turned on for settings saved before then.
    scanSellBuyable: version < 3 || r.scanSellBuyable !== false,
    scanHighlight:
      r.scanHighlight === 'flea' || r.scanHighlight === 'traders' || r.scanHighlight === 'drop'
        ? r.scanHighlight
        : 'all',
    tab: r.tab === 'upgrades' || r.tab === 'crafts' || r.tab === 'scav' ? r.tab : 'items',
    craftsReadyOnly: r.craftsReadyOnly !== false
  }
}

const TREND_SORTS: TrendSortKey[] = [
  'profit',
  'spread',
  'volatility',
  'consistency',
  'offers',
  'swing',
  'name',
  'now',
  'price',
  'buyHour',
  'buyPrice'
]
const TREND_DAYS = [7, 14, 30] as const
export const TREND_INTERVALS: TrendInterval[] = [2, 3, 4, 6]

/** 1.3.0's filter defaults. It saved them in full, so a block without `minSwing` came from it. */
const TRENDS_1_3_0_DEFAULTS: Record<string, number> = {
  minOffers: 25,
  minPrice: 5_000,
  minProfit: 1_000,
  minConsistency: 0.6
}

/** 1.3.1's tighter defaults, which left the list empty; saved before settings had a version. */
const TRENDS_1_3_1_DEFAULTS: Record<string, number> = {
  minOffers: 50,
  minPrice: 20_000,
  minProfit: 5_000,
  minConsistency: 0.7,
  minSwing: 0.3
}

function sanitizeTrends(raw: unknown, version: number): TrendSettings {
  const d = DEFAULT_SETTINGS.trends
  const r = isRecord(raw) ? { ...raw } : {}
  // Filters still at an older version's defaults move to the current ones; ones the player changed stay.
  const drop = (defaults: Record<string, number>): void => {
    for (const [key, old] of Object.entries(defaults)) if (r[key] === old) delete r[key]
  }
  if (!('minSwing' in r)) drop(TRENDS_1_3_0_DEFAULTS)
  else if (version < 2) drop(TRENDS_1_3_1_DEFAULTS)
  const share = Number(r.minConsistency)
  const swing = Number(r.minSwing)
  return {
    days: TREND_DAYS.find((n) => n === r.days) ?? d.days,
    minOffers: clampInt(r.minOffers, 0, 100_000, d.minOffers),
    minPrice: clampInt(r.minPrice, 0, 100_000_000, d.minPrice),
    minProfit: clampInt(r.minProfit, -100_000_000, 100_000_000, d.minProfit),
    minConsistency: Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : d.minConsistency,
    minSwing: Number.isFinite(swing) ? Math.min(2, Math.max(0, swing)) : d.minSwing,
    sort: TREND_SORTS.includes(r.sort as TrendSortKey) ? (r.sort as TrendSortKey) : d.sort,
    sortDesc: r.sortDesc !== false,
    tradableOnly: typeof r.tradableOnly === 'boolean' ? r.tradableOnly : d.tradableOnly,
    intervalHours: TREND_INTERVALS.find((n) => n === r.intervalHours) ?? d.intervalHours,
    nowOnly: r.nowOnly === true
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

export function clampPlayerLevel(value: unknown, fallback: number = MIN_PLAYER_LEVEL): number {
  return clampInt(value, MIN_PLAYER_LEVEL, MAX_PLAYER_LEVEL, fallback)
}

function optionalId(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Coerce anything (e.g. a hand-edited or outdated settings file) into valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS
  const r = isRecord(raw) ? raw : {}
  const levels = isRecord(r.playerLevels) ? r.playerLevels : {}
  const sort = isRecord(r.sort) ? r.sort : {}
  const pool = isRecord(r.pool) ? r.pool : {}

  const playerLevels = {} as Record<GameMode, number>
  for (const mode of Object.keys(d.playerLevels) as GameMode[]) {
    playerLevels[mode] = clampPlayerLevel(levels[mode], d.playerLevels[mode])
  }

  const version = typeof r.settingsVersion === 'number' ? r.settingsVersion : 1

  return {
    settingsVersion: SETTINGS_VERSION,
    gameMode: isGameMode(r.gameMode) ? r.gameMode : d.gameMode,
    playerLevels,
    hideLocked: typeof r.hideLocked === 'boolean' ? r.hideLocked : d.hideLocked,
    keepOnly: r.keepOnly === true,
    refreshIntervalMin: clampInt(
      r.refreshIntervalMin,
      MIN_REFRESH_INTERVAL_MIN,
      MAX_REFRESH_INTERVAL_MIN,
      d.refreshIntervalMin
    ),
    subtractFleaFee: typeof r.subtractFleaFee === 'boolean' ? r.subtractFleaFee : d.subtractFleaFee,
    minValuePerSlot: clampInt(r.minValuePerSlot, 0, 100_000_000, d.minValuePerSlot),
    sort: {
      key: SORT_KEYS.includes(sort.key as SortKey) ? (sort.key as SortKey) : d.sort.key,
      dir: sort.dir === 'asc' || sort.dir === 'desc' ? sort.dir : d.sort.dir
    },
    pool: {
      containerId: optionalId(pool.containerId),
      mapId: optionalId(pool.mapId)
    },
    containerSort: r.containerSort === 'name' ? 'name' : 'value',
    view: VIEWS.includes(r.view as AppView) ? (r.view as AppView) : 'loot',
    trends: sanitizeTrends(r.trends, version),
    backgroundRecording: r.backgroundRecording === true,
    startWithWindows: r.startWithWindows === true,
    gameLogsDir:
      typeof r.gameLogsDir === 'string' && r.gameLogsDir.length <= 1024 ? r.gameLogsDir || null : null,
    quests: sanitizeQuests(r.quests),
    maps: sanitizeMaps(r.maps),
    hideout: sanitizeHideout(r.hideout, version),
    todo: sanitizeTodo(r.todo),
    keys: sanitizeKeys(r.keys),
    crafting: sanitizeCrafting(r.crafting),
    weapons: sanitizeWeapons(r.weapons),
    sidebars: sanitizeSidebars(r.sidebars),
    tableSorts: sanitizeTableSorts(r.tableSorts)
  }
}

const TABLE_SORT_ID = /^[a-z0-9-]{1,40}$/
const TABLE_SORT_KEY = /^[a-zA-Z0-9-]{1,40}$/
const MAX_TABLE_SORTS = 40

function sanitizeTableSorts(raw: unknown): Record<string, ColumnSort> {
  if (!isRecord(raw)) return {}
  const result: Record<string, ColumnSort> = {}
  for (const [id, v] of Object.entries(raw).slice(0, MAX_TABLE_SORTS)) {
    if (!TABLE_SORT_ID.test(id) || !isRecord(v)) continue
    if (typeof v.key !== 'string' || !TABLE_SORT_KEY.test(v.key)) continue
    result[id] = { key: v.key, desc: v.desc === true }
  }
  return result
}

/** The minimum times the Hideout tab's profit crafts can be set to (minutes). */
export const MIN_PROFIT_MINUTES = [0, 15, 30, 45, 60, 120, 180, 240, 360] as const
/** How long crafts take, as a share of the listed time (since 1.71.0). */
export const CRAFT_TIME_PERCENTS = [100, 95, 90, 85, 80, 75, 70, 65, 60] as const
const CRAFT_SORT_KEYS: CraftSortKey[] = [
  'priority',
  'item',
  'for',
  'missing',
  'runs',
  'time',
  'cost',
  'buy',
  'saving'
]

function sanitizeCrafting(raw: unknown): CraftingSettings {
  const r = isRecord(raw) ? raw : {}
  const sort = isRecord(r.sort) ? r.sort : {}
  return {
    minProfitMinutes: (MIN_PROFIT_MINUTES as readonly unknown[]).includes(r.minProfitMinutes)
      ? (r.minProfitMinutes as number)
      : 30,
    sort: {
      key: CRAFT_SORT_KEYS.includes(sort.key as CraftSortKey) ? (sort.key as CraftSortKey) : 'priority',
      desc: sort.desc === true
    },
    firOnly: r.firOnly === true,
    currentOnly: r.currentOnly === true,
    layout: r.layout === 'list' ? 'list' : 'tiles',
    notifyDone: r.notifyDone !== false,
    timePercent: (CRAFT_TIME_PERCENTS as readonly unknown[]).includes(r.timePercent)
      ? (r.timePercent as number)
      : 100
  }
}

// 1.17–1.18 kept a `keys` switch here; the filters replace it, starting from their defaults.
function sanitizeTodo(raw: unknown): TodoSettings {
  const r = isRecord(raw) ? raw : {}
  return {
    show: r.show === 'doable' ? 'doable' : 'all',
    kinds: r.kinds === 'kill' || r.kinds === 'locate' ? r.kinds : 'all',
    view: r.view === 'full' ? 'full' : 'summary',
    layout: r.layout === 'list' ? 'list' : 'maps',
    squadKeys: r.squadKeys === true
  }
}

/** At most this many maps with a gun chosen. */
const MAX_WEAPON_MAPS = 100

/**
 * Map keys to up to two gun ids, keeping only well-formed ones (before 1.62.0 a map had one gun, a string:
 * it's that gun alone now).
 */
function sanitizeGuns(raw: unknown): Record<string, string[]> {
  const guns: Record<string, string[]> = {}
  if (isRecord(raw))
    for (const [map, value] of Object.entries(raw).slice(0, MAX_WEAPON_MAPS)) {
      if (!/^[a-z0-9-]{1,40}$/.test(map)) continue
      const ids = (Array.isArray(value) ? value : [value]).filter(
        (id): id is string => typeof id === 'string' && !!id && id.length <= 64
      )
      const kept = [...new Set(ids)].slice(0, MAX_MAP_GUNS)
      if (kept.length) guns[map] = kept
    }
  return guns
}

function sanitizeWeapons(raw: unknown): WeaponsSettings {
  const r = isRecord(raw) ? raw : {}
  const byMode = isRecord(r.byMode) ? r.byMode : {}
  // 1.54–1.57 kept one set of guns for every mode: each mode starts from it.
  const shared = sanitizeGuns(r.byMap)
  const modes = Object.keys(DEFAULT_SETTINGS.weapons.byMode) as GameMode[]
  return {
    byMode: Object.fromEntries(
      modes.map((mode) => [mode, mode in byMode ? sanitizeGuns(byMode[mode]) : { ...shared }])
    ) as Record<GameMode, Record<string, string[]>>,
    layout: r.layout === 'list' ? 'list' : 'tiles'
  }
}

/** The guns chosen in the Weapons tab for the game mode played (since 1.58.0), one or two per map. */
export const gunsFor = (settings: Pick<Settings, 'gameMode' | 'weapons'>): Record<string, string[]> =>
  settings.weapons.byMode[settings.gameMode] ?? {}

function sanitizeKeys(raw: unknown): KeysSettings {
  const r = isRecord(raw) ? raw : {}
  return {
    // 'available' (Active + available) went in 1.40.0: it's Active now.
    scope: r.scope === 'active' || r.scope === 'available' ? 'active' : 'all',
    // Before 1.32.0 "Every key" (`list: 'all'`) showed the other keys; they're now a folded section.
    otherOpen: typeof r.otherOpen === 'boolean' ? r.otherOpen : r.list === 'all',
    tab: r.tab === 'scan' ? 'scan' : 'list',
    map: typeof r.map === 'string' && /^[a-z0-9-]{1,40}$/.test(r.map) ? r.map : null,
    shareName: typeof r.shareName === 'string' ? r.shareName.trim().slice(0, MAX_FRIEND_NAME) : '',
    friends: sanitizeFriends(r.friends)
  }
}

export const MAX_FRIENDS = 12
export const MAX_FRIEND_NAME = 32
const KEY_ID = /^[0-9a-f]{24}$/

/** Friends' keys: named, at most `MAX_FRIENDS`, each name once (the last kept), valid key ids once each. */
function sanitizeFriends(raw: unknown): KeyFriend[] {
  if (!Array.isArray(raw)) return []
  const byName = new Map<string, KeyFriend>()
  for (const f of raw) {
    if (!isRecord(f) || typeof f.name !== 'string' || !Array.isArray(f.keyIds)) continue
    const name = f.name.trim().slice(0, MAX_FRIEND_NAME)
    if (!name || !isGameMode(f.gameMode)) continue
    const keyIds = [
      ...new Set(f.keyIds.filter((id): id is string => typeof id === 'string' && KEY_ID.test(id)))
    ]
    const importedAt = typeof f.importedAt === 'number' && Number.isFinite(f.importedAt) ? f.importedAt : 0
    byName.delete(name.toLowerCase())
    byName.set(name.toLowerCase(), { name, gameMode: f.gameMode, keyIds, importedAt })
  }
  return [...byName.values()].slice(-MAX_FRIENDS)
}

/** Far more sections than any sidebar has, and longer than any heading. */
const MAX_HIDDEN_SECTIONS = 40
const MAX_SECTION_TITLE = 60

/** Sidebar sections renamed since they could be hidden (old heading → new), per tab. */
const RENAMED_SECTIONS: Partial<Record<AppView, Record<string, string>>> = {
  todo: { 'Keys to get': 'Keys to buy' } // 1.32.0
}

function sanitizeSidebars(raw: unknown): Partial<Record<AppView, SidebarSettings>> {
  const r = isRecord(raw) ? raw : {}
  const result: Partial<Record<AppView, SidebarSettings>> = {}
  for (const view of VIEWS) {
    const v = r[view]
    if (!isRecord(v)) continue
    const hidden = Array.isArray(v.hidden)
      ? [
          ...new Set(
            v.hidden.filter(
              (t): t is string => typeof t === 'string' && t.length > 0 && t.length <= MAX_SECTION_TITLE
            )
          )
        ].slice(0, MAX_HIDDEN_SECTIONS)
      : []
    const collapsed = v.collapsed === true
    // Sections are remembered by heading: renamed ones keep their place.
    const renamed = hidden.map((t) => RENAMED_SECTIONS[view]?.[t] ?? t)
    if (renamed.length || collapsed) result[view] = { hidden: [...new Set(renamed)], collapsed }
  }
  return result
}

export function mergeSettings(current: Settings, patch: Partial<Settings>): Settings {
  return sanitizeSettings({
    ...current,
    ...patch,
    playerLevels: { ...current.playerLevels, ...patch.playerLevels },
    sort: { ...current.sort, ...patch.sort },
    pool: { ...current.pool, ...patch.pool },
    trends: { ...current.trends, ...patch.trends },
    quests: { ...current.quests, ...patch.quests },
    maps: { ...current.maps, ...patch.maps },
    hideout: { ...current.hideout, ...patch.hideout },
    todo: { ...current.todo, ...patch.todo },
    keys: { ...current.keys, ...patch.keys },
    crafting: { ...current.crafting, ...patch.crafting },
    weapons: { ...current.weapons, ...patch.weapons },
    sidebars: { ...current.sidebars, ...patch.sidebars },
    // Replaced whole, so a table going back to its own order can drop out.
    tableSorts: patch.tableSorts ?? current.tableSorts
  })
}
