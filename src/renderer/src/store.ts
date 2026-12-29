import { create } from 'zustand'
import { dataModeFor } from '../../shared/gameModes'
import { mergeSettings } from '../../shared/settings'
import { haveCount, type HaveCounts, type HaveKind, type HideoutProgress } from '../../shared/hideout'
import type { CraftStart, CraftTimer } from '../../shared/craftTimers'
import type { KeyInventory } from '../../shared/keys'
import type { LogHistory, LogWatcherStatus, RaidEnded } from '../../shared/logTypes'
import type { ObjectiveProgress, ProgressEntry, QuestProgress } from '../../shared/questProgress'
import type { QuestDataState, WikiQuest } from '../../shared/questTypes'
import type { StoryPin, StoryPins } from '../../shared/storyPlaces'
import type {
  ContainerCatalog,
  ContainerLoot,
  DataMode,
  GameMode,
  PriceDataset,
  PriceState,
  PublicSettings,
  SettingsPatch,
  TrendAnalysis,
  TrendSeries,
  UpdaterStatus
} from '../../shared/types'
import type { FavouriteKind, Favourites } from '../../shared/favourites'
import type { ProgressInfo } from '../../shared/ipc'

interface AppStore {
  settings: PublicSettings | null
  initError: string | null
  prices: Partial<Record<DataMode, PriceState>>
  containerCatalog: ContainerCatalog | null
  /** Container loot keyed by map id ('' = all maps combined). */
  containerLoot: Record<string, ContainerLoot[]>
  search: string
  /** The Keys tab's search (in the store so Quick search can set it). Since 1.47.0. */
  keysSearch: string
  setKeysSearch(search: string): void
  /** Items to collect's Crafts search (so the Hideout tab can open it on an item). Since 1.49.0. */
  craftsSearch: string
  setCraftsSearch(search: string): void
  trendAnalysis: Partial<Record<DataMode, TrendAnalysis>>
  trendsLoading: boolean
  trendsError: string | null
  /** Keyed by `${dataMode}:${itemId}`. */
  trendSeries: Record<string, TrendSeries>
  selectedTrendItem: string | null
  questData: Partial<Record<DataMode, QuestDataState>>
  questProgress: Partial<Record<GameMode, QuestProgress>>
  objectiveProgress: Partial<Record<GameMode, ObjectiveProgress>>
  hideoutProgress: Partial<Record<GameMode, HideoutProgress>>
  /** Keys the player has and wants to get, per game mode. */
  keys: Partial<Record<GameMode, KeyInventory>>
  /** Items, upgrades and quests starred, per game mode (listed over the map). */
  favourites: Partial<Record<GameMode, Favourites>>
  /** Crafts put on, timed (since 1.66.0). */
  craftTimers: Partial<Record<GameMode, CraftTimer[]>>
  /** A key to show the locks and spawns of on the Maps tab. */
  keyFocus: string | null
  /** The map opened from the To do tab's overview (a map group's key), or null for the overview. */
  todoMap: string | null
  /** The station opened from the Hideout tab's overview, or null for the overview (since 1.51.0). */
  craftingStation: string | null
  /** The map opened from the Weapons tab's overview, or null for the overview (since 1.56.0). */
  weaponsMap: string | null
  /** Event quests added from the wiki, as read from it (for the titles and data mode in `key`). */
  wikiQuests: { key: string; quests: WikiQuest[]; errors: Record<string, string>; loading: boolean } | null
  logHistory: Partial<Record<GameMode, LogHistory>>
  logStatus: LogWatcherStatus | null
  /** A PMC raid that just ended, to ask what got done in it (since 1.66.0). */
  raidEnded: RaidEnded | null
  selectedQuest: string | null
  /** A quest objective to centre the map on. */
  mapFocus: { questId: string; objectiveId: string | null } | null
  /** The player's own pins on story steps (the same in every game mode). */
  storyPins: StoryPins
  /** A story step waiting for the player to click where it is on the map. */
  placing: { questId: string; objectiveId: string } | null
  updater: UpdaterStatus
  appVersion: string
  /** Backups of the progress, and damaged files put back at startup (since 1.47.0). */
  progressInfo: ProgressInfo | null
  loadProgressInfo(): Promise<void>
  settingsOpen: boolean
  /** The Settings section to show when it opens (a page's "Settings" link). */
  settingsSection: string | null

  init(): Promise<void>
  updateSettings(patch: SettingsPatch): Promise<void>
  setGameMode(mode: GameMode): Promise<void>
  setPlayerLevel(level: number): Promise<void>
  refreshPrices(): Promise<void>
  setContainerMap(mapId: string | null): Promise<void>
  applyPriceState(state: PriceState): void
  loadTrends(): Promise<void>
  loadTrendSeries(itemId: string): Promise<void>
  selectTrendItem(itemId: string | null): void
  loadQuestData(force?: boolean): Promise<void>
  /** Read the event quests added from the wiki (cached by the main process). */
  loadWikiQuests(titles: readonly string[], dataMode: DataMode): Promise<void>
  /** Add event quests from the wiki, by page title. */
  addWikiQuests(titles: readonly string[]): Promise<void>
  removeWikiQuest(title: string): Promise<void>
  loadPlayerData(): Promise<void>
  setObjectiveProgress(questId: string, objectiveId: string, value: number): Promise<void>
  setQuestStatus(questId: string, status: ProgressEntry['status'] | null): Promise<void>
  markQuestsUpTo(questId: string): Promise<void>
  setStationLevel(stationId: string, level: number): Promise<void>
  /** One count put aside: found-in-raid copies or bought ones (since 1.66.0). */
  setHideoutHave(itemId: string, count: number, kind?: HaveKind): Promise<void>
  setKey(keyId: string, list: keyof KeyInventory, on: boolean): Promise<void>
  /** Replace the keys the player has (read from screenshots). */
  setOwnedKeys(keyIds: string[]): Promise<void>
  /** Star an item, an upgrade ("stationId:level") or a quest, or take the star off. */
  setFavourite(kind: FavouriteKind, id: string, on: boolean): Promise<void>
  /** Open the Maps tab on a map with a key's locks and spawns on it (null: stop showing them). */
  showKeyOnMap(keyId: string | null, mapKey?: string): Promise<void>
  openTodoMap(mapKey: string | null): void
  closeRaidEnded(): void
  startCraftTimer(start: CraftStart): Promise<void>
  clearCraftTimer(stationId: string): Promise<void>
  shiftCraftTimer(stationId: string, deltaMs: number): Promise<void>
  openCraftingStation(stationId: string | null): void
  openWeaponsMap(mapKey: string | null): void
  setHideoutHaveMany(counts: HaveCounts): Promise<void>
  buildStationLevel(stationId: string, level: number): Promise<void>
  setTraderLevel(traderId: string, level: number): Promise<void>
  setTraderUnlock(traderId: string, value: boolean | null): Promise<void>
  rescanLogs(): Promise<void>
  chooseLogsFolder(): Promise<void>
  selectQuest(questId: string | null): void
  showOnMap(questId: string, objectiveId: string | null, mapKey: string): Promise<void>
  /** Open the map to put a pin on a story step (`mapKey` null: the map shown now). */
  pinOnMap(questId: string, objectiveId: string, mapKey: string | null): Promise<void>
  setPlacing(placing: AppStore['placing']): void
  setStoryPin(questId: string, objectiveId: string, pin: StoryPin | null): Promise<void>
  setSearch(search: string): void
  setSettingsOpen(open: boolean, section?: string): void
}

let unsubscribers: (() => void)[] = []
let settingsRequest = 0
/** When each trend series was fetched, so a long-running app picks up new daily prices. */
const seriesFetchedAt = new Map<string, number>()
const SERIES_MAX_AGE_MS = 60 * 60_000

export function trendSeriesKey(dataMode: DataMode, itemId: string): string {
  return `${dataMode}:${itemId}`
}

function sameFetch(a: PriceDataset, b: PriceDataset): boolean {
  return a.fetchedAt === b.fetchedAt && a.source === b.source && a.items.length === b.items.length
}

export function containerLootKey(mapId: string | null): string {
  return mapId ?? ''
}

export async function loadContainerLoot(mapId: string | null): Promise<void> {
  const key = containerLootKey(mapId)
  if (useStore.getState().containerLoot[key]) return
  const loot = await window.api.getContainerLoot(mapId)
  useStore.setState((s) => ({ containerLoot: { ...s.containerLoot, [key]: loot } }))
}

export const useStore = create<AppStore>((set, get) => ({
  settings: null,
  initError: null,
  prices: {},
  containerCatalog: null,
  containerLoot: {},
  search: '',
  keysSearch: '',
  craftsSearch: '',
  trendAnalysis: {},
  trendsLoading: false,
  trendsError: null,
  trendSeries: {},
  selectedTrendItem: null,
  questData: {},
  questProgress: {},
  objectiveProgress: {},
  hideoutProgress: {},
  keys: {},
  favourites: {},
  craftTimers: {},
  keyFocus: null,
  todoMap: null,
  craftingStation: null,
  weaponsMap: null,
  wikiQuests: null,
  logHistory: {},
  logStatus: null,
  raidEnded: null,
  selectedQuest: null,
  mapFocus: null,
  storyPins: {},
  placing: null,
  updater: { state: 'idle' },
  appVersion: '',
  progressInfo: null,
  async loadProgressInfo() {
    set({ progressInfo: await window.api.getProgressInfo() })
  },
  settingsOpen: false,
  settingsSection: null,

  async init() {
    const { api } = window
    unsubscribers.forEach((off) => off())
    unsubscribers = [
      api.onPriceState((state) => get().applyPriceState(state)),
      api.onUpdaterStatus((updater) => set({ updater })),
      api.onQuestProgress(({ gameMode, progress }) =>
        set((s) => ({ questProgress: { ...s.questProgress, [gameMode]: progress } }))
      ),
      api.onLogHistory(({ gameMode, history }) =>
        set((s) => ({ logHistory: { ...s.logHistory, [gameMode]: history } }))
      ),
      api.onHideoutProgress(({ gameMode, hideout }) =>
        set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
      ),
      api.onLogStatus((logStatus) => set({ logStatus })),
      api.onRaidEnded((raidEnded) => set({ raidEnded })),
      api.onCraftTimers(({ gameMode, crafts }) =>
        set((s) => ({ craftTimers: { ...s.craftTimers, [gameMode]: crafts } }))
      )
    ]
    void api.getLogStatus().then((logStatus) => set((s) => (s.logStatus ? s : { logStatus })))
    void get().loadProgressInfo()
    try {
      const [settings, updater, appVersion, containerCatalog] = await Promise.all([
        api.getSettings(),
        api.getUpdaterStatus(),
        api.getAppVersion(),
        api.getContainerCatalog()
      ])
      set({ settings, updater, appVersion, containerCatalog })
      await loadContainerLoot(settings.pool.mapId)
      get().applyPriceState(await api.getPrices(dataModeFor(settings.gameMode)))
    } catch (err) {
      set({ initError: err instanceof Error ? err.message : String(err) })
    }
  },

  async updateSettings(patch) {
    const current = get().settings
    if (!current) return
    const { tarkovMarketApiKey, ...rest } = patch
    // Leaving the maps drops a pin waiting to be placed.
    if (patch.view && patch.view !== 'maps') set({ placing: null })
    // Optimistic so inputs stay responsive; the main process returns the sanitized result.
    set({
      settings: {
        ...mergeSettings(current, rest),
        hasTarkovMarketKey:
          tarkovMarketApiKey === undefined ? current.hasTarkovMarketKey : Boolean(tarkovMarketApiKey)
      }
    })
    const request = ++settingsRequest
    try {
      const saved = await window.api.updateSettings(patch)
      if (request === settingsRequest) set({ settings: saved })
    } catch (err) {
      // Not saved: show what is (since 1.65.0 the change doesn't stay on screen as if it were).
      console.error('Saving settings failed', err)
      if (request === settingsRequest) set({ settings: await window.api.getSettings() })
    }
  },

  async setGameMode(gameMode) {
    await get().updateSettings({ gameMode })
    const dataMode = dataModeFor(gameMode)
    get().applyPriceState(await window.api.getPrices(dataMode))
  },

  async setPlayerLevel(level) {
    const settings = get().settings
    if (!settings) return
    await get().updateSettings({
      playerLevels: { ...settings.playerLevels, [settings.gameMode]: level }
    })
  },

  async refreshPrices() {
    const settings = get().settings
    if (!settings) return
    get().applyPriceState(await window.api.refreshPrices(dataModeFor(settings.gameMode)))
  },

  async setContainerMap(mapId) {
    const settings = get().settings
    if (!settings) return
    await Promise.all([get().updateSettings({ pool: { ...settings.pool, mapId } }), loadContainerLoot(mapId)])
  },

  applyPriceState(state) {
    set((s) => {
      const current = s.prices[state.dataMode]
      // IPC replies and broadcasts can arrive out of order; keep the newest.
      if (current && current.revision > state.revision) return s
      // Every broadcast (e.g. "refreshing…") carries a fresh copy of the whole dataset. Keep the
      // copy already held when it's the same fetch, so rankings built on it aren't recomputed.
      const dataset =
        current?.dataset && state.dataset && sameFetch(current.dataset, state.dataset)
          ? current.dataset
          : state.dataset
      return { prices: { ...s.prices, [state.dataMode]: { ...state, dataset } } }
    })
  },

  async loadTrends() {
    const settings = get().settings
    if (!settings) return
    const dataMode = dataModeFor(settings.gameMode)
    set({ trendsLoading: true })
    try {
      const analysis = await window.api.analyzeTrends(
        dataMode,
        settings.trends.days,
        settings.trends.intervalHours
      )
      set((s) => ({ trendAnalysis: { ...s.trendAnalysis, [dataMode]: analysis }, trendsError: null }))
    } catch (err) {
      set({ trendsError: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ trendsLoading: false })
    }
  },

  async loadTrendSeries(itemId) {
    const settings = get().settings
    if (!settings) return
    const dataMode = dataModeFor(settings.gameMode)
    const key = trendSeriesKey(dataMode, itemId)
    const cached = get().trendSeries[key]
    if (cached && !cached.dailyError && Date.now() - (seriesFetchedAt.get(key) ?? 0) < SERIES_MAX_AGE_MS)
      return
    let series: TrendSeries
    try {
      series = await window.api.getTrendSeries(dataMode, itemId)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      series = { itemId, daily: [], dailyError: message }
    }
    seriesFetchedAt.set(key, Date.now())
    set((s) => ({ trendSeries: { ...s.trendSeries, [key]: series } }))
  },

  selectTrendItem: (selectedTrendItem) => set({ selectedTrendItem }),

  async loadWikiQuests(titles, dataMode) {
    const key = `${dataMode}|${titles.join('\n')}`
    if (get().wikiQuests?.key === key) return
    if (!titles.length) {
      set({ wikiQuests: { key, quests: [], errors: {}, loading: false } })
      return
    }
    set((s) => ({
      wikiQuests: { key, quests: s.wikiQuests?.quests ?? [], errors: {}, loading: true }
    }))
    try {
      const { quests, errors } = await window.api.getWikiQuests([...titles], dataMode)
      if (get().wikiQuests?.key === key) set({ wikiQuests: { key, quests, errors, loading: false } })
    } catch (err) {
      if (get().wikiQuests?.key === key)
        set((s) => ({
          wikiQuests: {
            key,
            quests: s.wikiQuests?.quests ?? [],
            errors: { '': err instanceof Error ? err.message : String(err) },
            loading: false
          }
        }))
    }
  },

  async addWikiQuests(titles) {
    const settings = get().settings
    if (!settings) return
    const wikiQuests = [...new Set([...settings.quests.wikiQuests, ...titles])]
    await get().updateSettings({ quests: { ...settings.quests, wikiQuests } })
  },

  async removeWikiQuest(title) {
    const settings = get().settings
    if (!settings) return
    const wikiQuests = settings.quests.wikiQuests.filter((t) => t !== title)
    await get().updateSettings({ quests: { ...settings.quests, wikiQuests } })
  },

  async loadQuestData(force = false) {
    const settings = get().settings
    if (!settings) return
    const dataMode = dataModeFor(settings.gameMode)
    const current = get().questData[dataMode]
    if (current?.loading) return
    set((s) => ({
      questData: {
        ...s.questData,
        [dataMode]: { dataset: current?.dataset ?? null, fromCache: false, error: null, loading: true }
      }
    }))
    try {
      const state = await window.api.getQuestData(dataMode, force)
      // Each reply is a fresh copy: keep the one held when it's the same fetch, so what's built on it
      // (every tab's lists, the 3D map) isn't built again.
      const held = current?.dataset
      const dataset = held && held.fetchedAt === state.dataset?.fetchedAt ? held : state.dataset
      set((s) => ({ questData: { ...s.questData, [dataMode]: { ...state, dataset } } }))
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err)
      set((s) => ({
        questData: {
          ...s.questData,
          [dataMode]: { dataset: current?.dataset ?? null, fromCache: true, error, loading: false }
        }
      }))
    }
  },

  async loadPlayerData() {
    const settings = get().settings
    if (!settings) return
    const gameMode = settings.gameMode
    const [progress, history, hideout, objectives, storyPins, keys, favourites, crafts] = await Promise.all([
      window.api.getQuestProgress(gameMode),
      window.api.getLogHistory(gameMode),
      window.api.getHideoutProgress(gameMode),
      window.api.getObjectiveProgress(gameMode),
      window.api.getStoryPins(),
      window.api.getKeys(gameMode),
      window.api.getFavourites(gameMode),
      window.api.getCraftTimers(gameMode)
    ])
    set((s) => ({
      storyPins,
      craftTimers: { ...s.craftTimers, [gameMode]: crafts },
      keys: { ...s.keys, [gameMode]: keys },
      favourites: { ...s.favourites, [gameMode]: favourites },
      questProgress: { ...s.questProgress, [gameMode]: progress },
      objectiveProgress: { ...s.objectiveProgress, [gameMode]: objectives },
      logHistory: { ...s.logHistory, [gameMode]: history },
      hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout }
    }))
  },

  async setObjectiveProgress(questId, objectiveId, value) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const objectives = await window.api.setObjectiveProgress(gameMode, questId, objectiveId, value)
    // A hand-over takes the items off what's put aside.
    const hideout = await window.api.getHideoutProgress(gameMode)
    set((s) => ({
      objectiveProgress: { ...s.objectiveProgress, [gameMode]: objectives },
      hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout }
    }))
  },

  async setQuestStatus(questId, status) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const progress = await window.api.setQuestStatus(gameMode, questId, status)
    set((s) => ({ questProgress: { ...s.questProgress, [gameMode]: progress } }))
  },

  async markQuestsUpTo(questId) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const progress = await window.api.markQuestsUpTo(gameMode, questId)
    set((s) => ({ questProgress: { ...s.questProgress, [gameMode]: progress } }))
  },

  async setStationLevel(stationId, level) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const hideout = await window.api.setStationLevel(gameMode, stationId, level)
    set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
  },

  async setKey(keyId, list, on) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const keys = await window.api.setKey(gameMode, keyId, list, on)
    set((s) => ({ keys: { ...s.keys, [gameMode]: keys } }))
  },

  async setOwnedKeys(keyIds) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const keys = await window.api.setOwnedKeys(gameMode, keyIds)
    set((s) => ({ keys: { ...s.keys, [gameMode]: keys } }))
  },

  async setFavourite(kind, id, on) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const favourites = await window.api.setFavourite(gameMode, kind, id, on)
    set((s) => ({ favourites: { ...s.favourites, [gameMode]: favourites } }))
  },

  async showKeyOnMap(keyId, mapKey) {
    const settings = get().settings
    if (!settings) return
    set({ keyFocus: keyId })
    if (keyId && mapKey) await get().updateSettings({ view: 'maps', maps: { ...settings.maps, mapKey } })
  },

  openTodoMap: (todoMap) => set({ todoMap }),
  closeRaidEnded: () => set({ raidEnded: null }),
  async startCraftTimer(start) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const crafts = await window.api.startCraftTimer(gameMode, start)
    set((s) => ({ craftTimers: { ...s.craftTimers, [gameMode]: crafts } }))
  },
  async clearCraftTimer(stationId) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const crafts = await window.api.clearCraftTimer(gameMode, stationId)
    set((s) => ({ craftTimers: { ...s.craftTimers, [gameMode]: crafts } }))
  },
  async shiftCraftTimer(stationId, deltaMs) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const crafts = await window.api.shiftCraftTimer(gameMode, stationId, deltaMs)
    set((s) => ({ craftTimers: { ...s.craftTimers, [gameMode]: crafts } }))
  },
  openCraftingStation: (craftingStation) => set({ craftingStation }),
  openWeaponsMap: (weaponsMap) => set({ weaponsMap }),

  async setHideoutHave(itemId, count, kind = 'any') {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const hideout = await window.api.setHideoutHave(gameMode, itemId, count, kind)
    set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
  },

  async setHideoutHaveMany(counts) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    // Counted at once (a quick second click counts on top of the first); the saved counts replace them,
    // and a failed save puts these back.
    const before = get().hideoutProgress[gameMode]
    const withCounts = (
      progress: HideoutProgress,
      from: HaveCounts,
      back?: HideoutProgress
    ): HideoutProgress => {
      const next = { ...progress, have: { ...progress.have }, haveFir: { ...progress.haveFir } }
      for (const kind of ['fir', 'any'] as const) {
        const target = kind === 'fir' ? next.haveFir : next.have
        for (const [itemId, count] of Object.entries(from[kind] ?? {})) {
          // Putting back: the count it had before (none, if it had none).
          const n = back ? haveCount(back, itemId, kind) : count
          if (n > 0) target[itemId] = n
          else delete target[itemId]
        }
      }
      return next
    }
    if (before)
      set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: withCounts(before, counts) } }))
    try {
      const hideout = await window.api.setHideoutHaveMany(gameMode, counts)
      set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
    } catch (err) {
      const now = get().hideoutProgress[gameMode]
      if (before && now)
        set((s) => ({
          hideoutProgress: { ...s.hideoutProgress, [gameMode]: withCounts(now, counts, before) }
        }))
      throw err
    }
  },

  async setTraderLevel(traderId, level) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const hideout = await window.api.setTraderLevel(gameMode, traderId, level)
    set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
  },

  async setTraderUnlock(traderId, value) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const hideout = await window.api.setTraderUnlock(gameMode, traderId, value)
    set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
  },

  async buildStationLevel(stationId, level) {
    const gameMode = get().settings?.gameMode
    if (!gameMode) return
    const hideout = await window.api.buildStationLevel(gameMode, stationId, level)
    set((s) => ({ hideoutProgress: { ...s.hideoutProgress, [gameMode]: hideout } }))
  },

  async rescanLogs() {
    set({ logStatus: await window.api.rescanLogs() })
  },

  async chooseLogsFolder() {
    const settings = await window.api.chooseLogsFolder()
    if (settings) set({ settings })
  },

  selectQuest: (selectedQuest) => set({ selectedQuest }),

  async showOnMap(questId, objectiveId, mapKey) {
    const settings = get().settings
    if (!settings) return
    set({ mapFocus: { questId, objectiveId }, selectedQuest: questId })
    await get().updateSettings({ view: 'maps', maps: { ...settings.maps, mapKey } })
  },

  async pinOnMap(questId, objectiveId, mapKey) {
    const settings = get().settings
    if (!settings) return
    set({ placing: { questId, objectiveId }, selectedQuest: questId })
    await get().updateSettings({
      view: 'maps',
      maps: { ...settings.maps, mapKey: mapKey ?? settings.maps.mapKey }
    })
  },

  setPlacing: (placing) => set({ placing }),

  async setStoryPin(questId, objectiveId, pin) {
    set({ storyPins: await window.api.setStoryPin(questId, objectiveId, pin) })
  },
  setSearch: (search) => set({ search }),
  setKeysSearch: (keysSearch) => set({ keysSearch }),
  setCraftsSearch: (craftsSearch) => set({ craftsSearch }),
  setSettingsOpen: (settingsOpen, section) => set({ settingsOpen, settingsSection: section ?? null })
}))
