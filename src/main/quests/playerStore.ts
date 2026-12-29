import { sanitizeCraftTimers, shiftedTimer, withTimer, type CraftTimer } from '../../shared/craftTimers'
import {
  EMPTY_HIDEOUT,
  haveCount,
  usedUp,
  type HaveCounts,
  type HaveKind,
  type HideoutProgress
} from '../../shared/hideout'
import { EMPTY_KEYS, MAX_KEYS, type KeyInventory } from '../../shared/keys'
import type { FleaRecord, LogHistory, RaidRecord } from '../../shared/logTypes'
import {
  applyQuestEvent,
  markUpTo,
  setObjective,
  setQuestStatus,
  withoutLogEntries,
  type ObjectiveProgress,
  type ProgressEntry,
  type QuestProgress
} from '../../shared/questProgress'
import type { Quest } from '../../shared/questTypes'
import { gameQuestId } from '../../shared/storyIds'
import type { StoryPin, StoryPins } from '../../shared/storyPlaces'
import type { GameMode } from '../../shared/types'
import { readJsonFile, writeJsonFileAtomic } from '../jsonFile'
import type { LogEvent } from '../logs/interpret'
import {
  EMPTY_FAVOURITES,
  MAX_FAVOURITES,
  sanitizeFavourites,
  type FavouriteKind,
  type Favourites
} from '../../shared/favourites'

const MODES: GameMode[] = ['pvp', 'pve', 'season']
const MAX_RAIDS = 1000
const MAX_FLEA = 2000

interface Saved {
  version: 1
  progress: Record<GameMode, QuestProgress>
  history: Record<GameMode, LogHistory>
  /** Since 1.8.0. */
  hideout: Record<GameMode, HideoutProgress>
  /** Since 1.11.0. */
  objectives: Record<GameMode, ObjectiveProgress>
  /** The player's own pins on story steps, the same in every mode. Since 1.12.0. */
  pins: StoryPins
  /** Keys the player has, and ones they want to get. Since 1.17.0. */
  keys: Record<GameMode, KeyInventory>
  /** Items, upgrades and quests the player starred, listed over the map. Since 1.27.0. */
  favourites: Record<GameMode, Favourites>
  /** Crafts put on, timed to say when they're done. Since 1.66.0. */
  crafts: Record<GameMode, CraftTimer[]>
}

/**
 * What's saved per quest, with story chapters under the game's ids: 1.74.0 and before could save them
 * under a made-up one. `merge` joins what's under both.
 */
function withGameIds<T>(byQuest: Record<string, T>, merge: (a: T, b: T) => T): Record<string, T> {
  const result: Record<string, T> = {}
  for (const [key, value] of Object.entries(byQuest)) {
    const id = gameQuestId(key)
    result[id] = id in result ? merge(result[id], value) : value
  }
  return result
}

/** Each step's furthest count. */
function furthest(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const result = { ...a }
  for (const [id, n] of Object.entries(b)) result[id] = Math.max(n, result[id] ?? 0)
  return result
}

/** Item counts are whole and at least 0; a count of 0 isn't kept. */
const MAX_HAVE = 100_000
/** Objective counts go up to this (the most a story step asks for is 500,000,000 roubles). */
const MAX_OBJECTIVE = 1_000_000_000
/** Far more pins than there are story steps. */
export const MAX_PINS = 2000

const empty = (): Saved => ({
  version: 1,
  progress: { pvp: {}, pve: {}, season: {} },
  history: {
    pvp: { raids: [], flea: [] },
    pve: { raids: [], flea: [] },
    season: { raids: [], flea: [] }
  },
  hideout: { pvp: EMPTY_HIDEOUT, pve: EMPTY_HIDEOUT, season: EMPTY_HIDEOUT },
  objectives: { pvp: {}, pve: {}, season: {} },
  pins: {},
  keys: { pvp: EMPTY_KEYS, pve: EMPTY_KEYS, season: EMPTY_KEYS },
  favourites: { pvp: EMPTY_FAVOURITES, pve: EMPTY_FAVOURITES, season: EMPTY_FAVOURITES },
  crafts: { pvp: [], pve: [], season: [] }
})

/** A saved key list: ids only, each once (files from before 1.17.0 have none). */
const keyList = (raw: unknown): string[] =>
  Array.isArray(raw)
    ? [...new Set(raw.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_KEYS)
    : []

/**
 * `progress` with one item's count put aside (of one kind: found in raid, or bought) set (0 or less
 * clears it), noting when.
 */
function withHave(
  progress: HideoutProgress,
  itemId: string,
  count: number,
  at: number,
  kind: HaveKind = 'any'
): HideoutProgress {
  const have = { ...progress.have }
  const haveFir = { ...progress.haveFir }
  const haveAt = { ...progress.haveAt }
  const counts = kind === 'fir' ? haveFir : have
  const n = Math.min(MAX_HAVE, Math.max(0, Math.round(count)))
  if (n > 0) counts[itemId] = n
  else delete counts[itemId]
  if ((have[itemId] ?? 0) + (haveFir[itemId] ?? 0) > 0) haveAt[itemId] = Math.max(at, haveAt[itemId] ?? 0)
  else delete haveAt[itemId]
  return { ...progress, have, haveFir, haveAt }
}

/** `progress` with an item used up (or put back, when negative) as `usedUp` says. */
function withUsedUp(
  progress: HideoutProgress,
  itemId: string,
  count: number,
  foundInRaid: boolean,
  at: number
): HideoutProgress {
  const left = usedUp(progress, itemId, count, foundInRaid)
  return withHave(withHave(progress, itemId, left.any, at, 'any'), itemId, left.fir, at, 'fir')
}

const STATUS: Record<'started' | 'failed' | 'completed', ProgressEntry['status']> = {
  started: 'active',
  failed: 'failed',
  completed: 'completed'
}

/**
 * The player's quest progress, raid/flea history and hideout per game mode, kept in one JSON file.
 * Log events and manual changes both go through here.
 */
export function createPlayerStore(opts: { file: string; now?: () => number }) {
  const now = opts.now ?? Date.now
  let data: Saved | null = null
  // The first read, shared: the log watcher and the window both load at startup, and two reads would
  // each make their own copy, one of them losing the other's changes (since 1.65.0).
  let loading: Promise<Saved> | null = null

  /** Saved data as read from a file (or an imported one), cleaned up; anything else starts empty. */
  function fromRaw(input: unknown): Saved {
    const raw = input as Partial<Saved> | undefined
    const base = empty()
    return raw?.version === 1
      ? {
          version: 1,
          progress: Object.fromEntries(
            MODES.map((mode) => [
              mode,
              withGameIds(raw.progress?.[mode] ?? {}, (a, b) => (b.at > a.at ? b : a))
            ])
          ) as Saved['progress'],
          history: { ...base.history, ...raw.history },
          hideout: Object.fromEntries(
            MODES.map((mode) => {
              // 1.8.0 saved no trader levels.
              const hideout: HideoutProgress = { ...EMPTY_HIDEOUT, ...raw.hideout?.[mode] }
              // Before 1.14.0 counts had no times: treat them as set now, so quests the logs
              // completed before this version never come off them.
              if (!hideout.haveAt && Object.keys(hideout.have).length)
                hideout.haveAt = Object.fromEntries(Object.keys(hideout.have).map((id) => [id, now()]))
              // Before 1.66.0 one count held every copy: they're taken to be found in raid, so
              // nothing ticked before shows as missing after (bought copies can be moved by hand).
              // (Read off the saved file: the defaults say split.)
              if (!raw.hideout?.[mode]?.haveSplit) {
                const haveFir = { ...hideout.haveFir }
                for (const [id, n] of Object.entries(hideout.have)) haveFir[id] = (haveFir[id] ?? 0) + n
                hideout.haveFir = haveFir
                hideout.have = {}
                hideout.haveSplit = true
              }
              hideout.haveFir ??= {}
              return [mode, hideout]
            })
          ) as Saved['hideout'],
          objectives: Object.fromEntries(
            MODES.map((mode) => [mode, withGameIds(raw.objectives?.[mode] ?? {}, furthest)])
          ) as Saved['objectives'],
          pins: withGameIds(raw.pins ?? {}, (a, b) => ({ ...a, ...b })),
          keys: Object.fromEntries(
            MODES.map((mode) => [
              mode,
              { owned: keyList(raw.keys?.[mode]?.owned), toDo: keyList(raw.keys?.[mode]?.toDo) }
            ])
          ) as Saved['keys'],
          favourites: Object.fromEntries(
            MODES.map((mode) => {
              const favourites = sanitizeFavourites(raw.favourites?.[mode])
              return [mode, { ...favourites, quests: [...new Set(favourites.quests.map(gameQuestId))] }]
            })
          ) as Saved['favourites'],
          crafts: Object.fromEntries(
            MODES.map((mode) => [mode, sanitizeCraftTimers(raw.crafts?.[mode])])
          ) as Saved['crafts']
        }
      : base
  }

  async function load(): Promise<Saved> {
    if (data) return data
    loading ??= readJsonFile(opts.file).then((raw) => {
      // An import while it was read wins.
      data ??= fromRaw(raw)
      return data
    })
    return loading
  }

  const save = (): Promise<void> => writeJsonFileAtomic(opts.file, data)

  return {
    /** Everything saved, as written to the file (for exporting it). */
    async saved(): Promise<unknown> {
      return structuredClone(await load())
    },

    /** Replace everything with an imported file's data (cleaned up as when loading), and save it. */
    async replace(raw: unknown): Promise<void> {
      if ((raw as { version?: unknown } | null)?.version !== 1) throw new Error('Not saved progress')
      data = fromRaw(raw)
      await save()
    },

    async progress(mode: GameMode): Promise<QuestProgress> {
      return (await load()).progress[mode]
    },

    async history(mode: GameMode): Promise<LogHistory> {
      return (await load()).history[mode]
    },

    async hideout(mode: GameMode): Promise<HideoutProgress> {
      return (await load()).hideout[mode]
    },

    async objectives(mode: GameMode): Promise<ObjectiveProgress> {
      return (await load()).objectives[mode]
    },

    /**
     * How far along one of a quest's objectives is, set by hand (0 clears it). For a hand-over, the
     * items handed over come off the count put aside (and go back on when the count goes down).
     */
    async setObjective(
      mode: GameMode,
      questId: string,
      objectiveId: string,
      value: number,
      handOverItem: string | null = null,
      handOverFir = false
    ): Promise<ObjectiveProgress> {
      const d = await load()
      const before = d.objectives[mode][questId]?.[objectiveId] ?? 0
      d.objectives[mode] = setObjective(
        d.objectives[mode],
        questId,
        objectiveId,
        Math.min(MAX_OBJECTIVE, value)
      )
      const handed = (d.objectives[mode][questId]?.[objectiveId] ?? 0) - before
      if (handOverItem && handed !== 0)
        d.hideout[mode] = withUsedUp(d.hideout[mode], handOverItem, handed, handOverFir, now())
      await save()
      return d.objectives[mode]
    },

    async keys(mode: GameMode): Promise<KeyInventory> {
      return (await load()).keys[mode]
    },

    /** Mark a key as owned (or wanted, for the To do tab), or not. */
    async setKey(
      mode: GameMode,
      keyId: string,
      list: keyof KeyInventory,
      on: boolean
    ): Promise<KeyInventory> {
      const d = await load()
      const current = d.keys[mode]
      const without = current[list].filter((id) => id !== keyId)
      if (on && without.length >= MAX_KEYS) throw new Error('Too many keys')
      const next = { ...current, [list]: on ? [...without, keyId] : without }
      // A key the player has is no longer one to get.
      if (list === 'owned' && on) next.toDo = next.toDo.filter((id) => id !== keyId)
      d.keys[mode] = next
      await save()
      return next
    },

    /** Replace the keys the player has (read from screenshots); ones to get that they now have go. */
    async setOwnedKeys(mode: GameMode, keyIds: readonly string[]): Promise<KeyInventory> {
      const d = await load()
      const owned = [...new Set(keyIds)]
      if (owned.length > MAX_KEYS) throw new Error('Too many keys')
      const have = new Set(owned)
      d.keys[mode] = { owned, toDo: d.keys[mode].toDo.filter((id) => !have.has(id)) }
      await save()
      return d.keys[mode]
    },

    async favourites(mode: GameMode): Promise<Favourites> {
      return (await load()).favourites[mode]
    },

    /** Star an item, an upgrade ("stationId:level") or a quest, or take the star off. */
    async setFavourite(mode: GameMode, kind: FavouriteKind, id: string, on: boolean): Promise<Favourites> {
      const d = await load()
      const current = d.favourites[mode]
      const without = current[kind].filter((x) => x !== id)
      if (on && without.length >= MAX_FAVOURITES) throw new Error('Too many favourites')
      d.favourites[mode] = { ...current, [kind]: on ? [...without, id] : without }
      await save()
      return d.favourites[mode]
    },

    async crafts(mode: GameMode): Promise<CraftTimer[]> {
      return (await load()).crafts[mode]
    },

    /** Time a craft put on, in place of the station's last one (since 1.66.0). */
    async startCraft(mode: GameMode, timer: CraftTimer): Promise<CraftTimer[]> {
      const d = await load()
      d.crafts[mode] = withTimer(d.crafts[mode], timer)
      await save()
      return d.crafts[mode]
    },

    /** A station's timer moved on or back, to match the game's (since 1.71.0). */
    async shiftCraft(mode: GameMode, stationId: string, deltaMs: number): Promise<CraftTimer[]> {
      const d = await load()
      d.crafts[mode] = sanitizeCraftTimers(shiftedTimer(d.crafts[mode], stationId, deltaMs, now()))
      await save()
      return d.crafts[mode]
    },

    /** A station's craft collected (or no longer timed). */
    async clearCraft(mode: GameMode, stationId: string): Promise<CraftTimer[]> {
      const d = await load()
      d.crafts[mode] = d.crafts[mode].filter((t) => t.stationId !== stationId)
      await save()
      return d.crafts[mode]
    },

    /** Crafts whose "done" has been said. */
    async markCraftsNotified(mode: GameMode, stationIds: string[]): Promise<CraftTimer[]> {
      const d = await load()
      const said = new Set(stationIds)
      d.crafts[mode] = d.crafts[mode].map((t) => (said.has(t.stationId) ? { ...t, notified: true } : t))
      await save()
      return d.crafts[mode]
    },

    async pins(): Promise<StoryPins> {
      return (await load()).pins
    },

    /** Put the player's pin on a story step, or take it off (null). */
    async setPin(questId: string, objectiveId: string, pin: StoryPin | null): Promise<StoryPins> {
      const d = await load()
      const quest = { ...d.pins[questId] }
      if (pin) {
        const count = Object.values(d.pins).reduce((n, q) => n + Object.keys(q).length, 0)
        if (!quest[objectiveId] && count >= MAX_PINS) throw new Error('Too many pins')
        quest[objectiveId] = pin
      } else delete quest[objectiveId]
      const pins = { ...d.pins }
      if (Object.keys(quest).length) pins[questId] = quest
      else delete pins[questId]
      d.pins = pins
      await save()
      return d.pins
    },

    /** Set a station's built level by hand (catching up), leaving the items put aside alone. */
    async setStationLevel(mode: GameMode, stationId: string, level: number): Promise<HideoutProgress> {
      const d = await load()
      const current = d.hideout[mode]
      d.hideout[mode] = {
        ...current,
        levels: { ...current.levels, [stationId]: Math.max(0, Math.round(level)) }
      }
      await save()
      return d.hideout[mode]
    },

    /** How many of an item (found in raid, or bought) the player has put aside for the hideout and quests. */
    async setHave(
      mode: GameMode,
      itemId: string,
      count: number,
      kind: HaveKind = 'any'
    ): Promise<HideoutProgress> {
      const d = await load()
      d.hideout[mode] = withHave(d.hideout[mode], itemId, count, now(), kind)
      await save()
      return d.hideout[mode]
    },

    /** Several of those counts at once (0 clears one), e.g. from screenshots, of either kind. */
    async setHaveMany(mode: GameMode, counts: HaveCounts): Promise<HideoutProgress> {
      const d = await load()
      const t = now()
      for (const kind of ['fir', 'any'] as const)
        for (const [itemId, count] of Object.entries(counts[kind] ?? {}))
          d.hideout[mode] = withHave(d.hideout[mode], itemId, count, t, kind)
      await save()
      return d.hideout[mode]
    },

    /**
     * Items handed over for a quest the logs say was completed at `at`: they come off the counts put
     * aside, except counts set since then (which already leave them out). Returns whether any changed.
     */
    async handOver(
      mode: GameMode,
      items: readonly { itemId: string; count: number; foundInRaid?: boolean }[],
      at: number
    ): Promise<boolean> {
      const d = await load()
      let changed = false
      // Added up per item first: a quest handing one item over twice (once found in raid) takes both.
      const byItem = new Map<string, { itemId: string; count: number; foundInRaid: boolean }[]>()
      for (const item of items)
        byItem.set(item.itemId, [
          ...(byItem.get(item.itemId) ?? []),
          { ...item, foundInRaid: !!item.foundInRaid }
        ])
      for (const [itemId, parts] of byItem) {
        const current = d.hideout[mode]
        if (haveCount(current, itemId) <= 0 || (current.haveAt?.[itemId] ?? 0) >= at) continue
        let next = current
        // Found-in-raid ones first, so a bought copy isn't taken for them.
        for (const { count, foundInRaid } of [...parts].sort(
          (a, b) => Number(b.foundInRaid) - Number(a.foundInRaid)
        ))
          if (count > 0) next = withUsedUp(next, itemId, count, foundInRaid, at)
        d.hideout[mode] = next
        changed = true
      }
      if (changed) await save()
      return changed
    },

    /** The player's loyalty level with a trader (1–4), for what the trader will sell them. */
    async setTraderLevel(mode: GameMode, traderId: string, level: number): Promise<HideoutProgress> {
      const d = await load()
      const current = d.hideout[mode]
      d.hideout[mode] = {
        ...current,
        traders: { ...current.traders, [traderId]: Math.min(4, Math.max(1, Math.round(level))) }
      }
      await save()
      return d.hideout[mode]
    },

    /** Say a trader is unlocked (`true`) or not (`false`) whatever the quests say; `null` goes by them. */
    async setTraderUnlock(mode: GameMode, traderId: string, value: boolean | null): Promise<HideoutProgress> {
      const d = await load()
      const current = d.hideout[mode]
      const traderUnlocks = { ...current.traderUnlocks }
      if (value === null) delete traderUnlocks[traderId]
      else traderUnlocks[traderId] = value
      d.hideout[mode] = { ...current, traderUnlocks }
      await save()
      return d.hideout[mode]
    },

    /** Build a station level: set the level and use up the items put aside for it. */
    async build(
      mode: GameMode,
      stationId: string,
      level: number,
      items: readonly { itemId: string; count: number; foundInRaid?: boolean }[]
    ): Promise<HideoutProgress> {
      const d = await load()
      const t = now()
      let current = d.hideout[mode]
      for (const { itemId, count, foundInRaid } of [...items].sort(
        (a, b) => Number(!!b.foundInRaid) - Number(!!a.foundInRaid)
      ))
        current = withUsedUp(current, itemId, count, !!foundInRaid, t)
      d.hideout[mode] = { ...current, levels: { ...current.levels, [stationId]: level } }
      await save()
      return d.hideout[mode]
    },

    /**
     * Apply log events; `reset` first drops everything that came from the logs. Returns the modes that
     * changed, and the quests that are completed now but weren't before (re-reading old events
     * completes nothing new).
     */
    async applyEvents(
      events: readonly LogEvent[],
      reset: boolean
    ): Promise<{ changed: Set<GameMode>; completed: { mode: GameMode; questId: string; at: number }[] }> {
      const d = await load()
      const changed = new Set<GameMode>()
      const doneBefore = new Map(
        MODES.map((mode) => [
          mode,
          new Set(
            Object.entries(d.progress[mode])
              .filter(([, entry]) => entry.status === 'completed')
              .map(([id]) => id)
          )
        ])
      )
      if (reset) {
        for (const mode of MODES) {
          d.progress[mode] = withoutLogEntries(d.progress[mode])
          d.history[mode] = { raids: [], flea: [] }
          changed.add(mode)
        }
      }
      for (const e of events) {
        if (e.kind === 'quest') {
          const next = applyQuestEvent(d.progress[e.mode], e.questId, STATUS[e.status], e.t)
          if (next !== d.progress[e.mode]) {
            d.progress[e.mode] = next
            changed.add(e.mode)
          }
        } else if (e.kind === 'raid') {
          // A raid read twice (logs re-read after a restart mid-scan) is kept once.
          const seen = d.history[e.mode].raids.some(
            (r) => r.raidId === e.raid.raidId && r.foundAt === e.raid.foundAt
          )
          if (seen) continue
          const raids: RaidRecord[] = [e.raid, ...d.history[e.mode].raids]
          // Newest first whatever order they're read in (an older Logs folder, read after a newer one).
          raids.sort((a, b) => b.foundAt - a.foundAt)
          d.history[e.mode] = { ...d.history[e.mode], raids: raids.slice(0, MAX_RAIDS) }
          changed.add(e.mode)
        } else {
          const record: FleaRecord =
            e.kind === 'fleaSold'
              ? { kind: 'sold', t: e.t, itemId: e.itemId, count: e.count, buyer: e.buyer, payment: e.payment }
              : { kind: 'expired', t: e.t, itemId: e.itemId, count: e.count, buyer: null, payment: null }
          const seen = d.history[e.mode].flea.some(
            (f) => f.t === record.t && f.itemId === record.itemId && f.kind === record.kind
          )
          if (seen) continue
          d.history[e.mode] = {
            ...d.history[e.mode],
            flea: [record, ...d.history[e.mode].flea].sort((a, b) => b.t - a.t).slice(0, MAX_FLEA)
          }
          changed.add(e.mode)
        }
      }
      if (changed.size) await save()
      const completed: { mode: GameMode; questId: string; at: number }[] = []
      for (const mode of changed)
        for (const [questId, entry] of Object.entries(d.progress[mode]))
          if (entry.status === 'completed' && !doneBefore.get(mode)!.has(questId))
            completed.push({ mode, questId, at: entry.at })
      return { changed, completed }
    },

    async setStatus(
      mode: GameMode,
      questId: string,
      status: ProgressEntry['status'] | null
    ): Promise<QuestProgress> {
      const d = await load()
      d.progress[mode] = setQuestStatus(d.progress[mode], questId, status, now())
      await save()
      return d.progress[mode]
    },

    async markUpTo(mode: GameMode, questId: string, quests: readonly Quest[]): Promise<QuestProgress> {
      const d = await load()
      d.progress[mode] = markUpTo(d.progress[mode], questId, new Map(quests.map((q) => [q.id, q])), now())
      await save()
      return d.progress[mode]
    }
  }
}

export type PlayerStore = ReturnType<typeof createPlayerStore>
