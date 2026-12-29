import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  blockedByKeys,
  EMPTY_KEYS,
  KEYCARD_COLOURS,
  keycardColour,
  keycardName,
  keysNeeded,
  missingKeys,
  opens
} from '../../../shared/keys'
import { objectiveTarget, objectiveValue, tickAll, type TickChange } from '../../../shared/questProgress'
import type { GameMap, MapLabel, Quest, QuestObjective, Vec3 } from '../../../shared/questTypes'
import { ofKind, questKind } from '../../../shared/questKind'
import { reachableSteps, STORY_TRADER } from '../../../shared/storyQuests'
import { gunsFor } from '../../../shared/settings'
import { anyMapTake, killObjectives, takeToMap } from '../../../shared/todo'
import { mapGun, mapKills } from '../../../shared/weapons'
import { densestArea, findRadius } from '../../../shared/whereToFind'
import type { MapSettings, PriceState, PublicSettings } from '../../../shared/types'
import { posterProjection } from '../lib/mapProjection'
import { BOSS_ICON, highlightColors, LOCK_ICON, pinIcons, SNIPER_ICON, type PinKind } from '../lib/mapMarkers'
import { posterFor } from '../lib/posterMap'
import {
  doableMarkers,
  KEY_ICON,
  MINE_ICON,
  OBJECTIVE_ICONS,
  ROUGH_ICON,
  SQUAD_ICON,
  type ObjectiveMarker
} from '../lib/questPins'
import { mapGroups } from '../lib/mapGroups'
import { configFor, MAP_CONFIGS, STATUS_LABEL } from '../lib/questUi'
import { useItemLookup } from '../lib/useItemLookup'
import { useWhereToFind } from '../lib/useFavourites'
import { useFriendKeys } from '../lib/useFriendKeys'
import { useHaveTotals } from '../lib/useHaveShare'
import { useQuestRows } from '../lib/useQuestRows'
import { useKillPlan, useTodoPlan } from '../lib/useTodoPlan'
import { useStore } from '../store'
import LoadError from './LoadError'
import FavouritesPanel from './FavouritesPanel'
import KillBanner from './KillBanner'
import MapReminder, { hasReminder, type RaidReminder } from './MapReminder'
import MapCanvas, {
  MARKER_COLORS,
  type FindAreaMark,
  type KeyMarks,
  type MapContents,
  type MapLayers
} from './MapCanvas'
import QuestDetail from './QuestDetail'
import QuestKindSwitch from './QuestKindSwitch'
import SettingsLink from './SettingsLink'
import Sidebar, { SidebarSection } from './Sidebar'

// three.js only loads for those who look at a map in 3D.
const MapCanvas3D = lazy(() => import('./MapCanvas3D'))

const SCOPES: { id: MapSettings['questScope']; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'none', label: 'None' }
]

const EYE =
  'M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'
const EYE_OFF =
  'M3.3 2 2 3.3l3.2 3.2C3.6 7.8 2.5 9.6 2 12c1 2.5 5 7 10 7 1.9 0 3.6-.6 5.1-1.5l3.6 3.5 1.3-1.3L3.3 2ZM12 16a4 4 0 0 1-3.9-4.9l1.6 1.6a2 2 0 0 0 1.6 1.6l1.6 1.6c-.3.1-.6.1-.9.1Zm0-11c5 0 9 4.5 10 7-.5 1.3-1.6 2.9-3.1 4.3l-3-3a4 4 0 0 0-5.2-5.2L8.4 5.8C9.5 5.3 10.7 5 12 5Z'

/** Whether a quest is on the map: off takes it off (until shown again) to focus on the others. */
function EyeToggle({
  on,
  name,
  onChange
}: {
  on: boolean
  name: string
  onChange: (on: boolean) => void
}): React.JSX.Element {
  return (
    <button
      className="eye-toggle"
      aria-pressed={on}
      aria-label={`${name} on the map`}
      title={on ? 'Take it off the map, to focus on the others' : 'Put it back on the map'}
      onClick={() => onChange(!on)}
    >
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d={on ? EYE : EYE_OFF} />
      </svg>
    </button>
  )
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

const Icon = ({ path }: { path: string }): React.JSX.Element => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d={path} />
  </svg>
)

function Legend({ color, children }: { color: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <li>
      <span className="legend-dot" style={{ background: color }} aria-hidden />
      {children}
    </li>
  )
}

/** A legend row with a pin's icon tiles in its colours. */
function PinLegend({ kind, children }: { kind: PinKind; children: React.ReactNode }): React.JSX.Element {
  return (
    <li>
      <span className={`legend-pin map-pin ${kind}`} aria-hidden>
        <span className="map-pin-icons">
          {pinIcons(kind).map((path) => (
            <span key={path} className="map-pin-icon">
              <Icon path={path} />
            </span>
          ))}
        </span>
      </span>
      {children}
    </li>
  )
}

const BADGE_ICON = { boss: BOSS_ICON, sniper: SNIPER_ICON, lock: LOCK_ICON, key: KEY_ICON }

function BadgeLegend({
  kind,
  extra = '',
  children
}: {
  kind: keyof typeof BADGE_ICON
  /** More classes for the badge (a keycard's colour). */
  extra?: string
  children: React.ReactNode
}) {
  return (
    <li>
      <span className={`legend-badge map-badge ${kind} ${extra}`.trim()} aria-hidden>
        <Icon path={BADGE_ICON[kind]} />
      </span>
      {children}
    </li>
  )
}

/** A legend row with a quest pin: a coloured name box over an icon tile. */
function QuestPinLegend({ icon, children }: { icon: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <li>
      <span className={'legend-pin map-pin quest'} aria-hidden>
        <span className="map-pin-icons">
          <span className="map-pin-icon">
            <Icon path={icon} />
          </span>
        </span>
      </span>
      {children}
    </li>
  )
}

/** A legend row with an objective's icon. */
function KindLegend({ icon, children }: { icon: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <li className="legend-kind">
      <Icon path={icon} />
      {children}
    </li>
  )
}

/** A story step on this map, and where it is (if anywhere yet). */
interface StepHere {
  quest: Quest
  objective: QuestObjective
  pin: 'mine' | 'rough' | null
}

/** Story chapters' unfinished steps on this map, with a way to pin each. */
function StorySteps({
  steps,
  mapKey,
  placing
}: {
  steps: StepHere[]
  mapKey: string
  placing: { questId: string; objectiveId: string } | null
}): React.JSX.Element | null {
  const pinOnMap = useStore((s) => s.pinOnMap)
  const setStoryPin = useStore((s) => s.setStoryPin)
  const showOnMap = useStore((s) => s.showOnMap)
  const selectQuest = useStore((s) => s.selectQuest)
  if (!steps.length) return null
  const chapters = [...new Set(steps.map((s) => s.quest))]
  return (
    <SidebarSection title="Story steps here">
      {chapters.map((quest) => (
        <div key={quest.id} className="story-steps">
          <button className="link story-chapter" onClick={() => selectQuest(quest.id)}>
            {quest.name}
          </button>
          <ul>
            {steps
              .filter((s) => s.quest === quest)
              .map(({ objective, pin }) => {
                const active = placing?.questId === quest.id && placing.objectiveId === objective.id
                return (
                  <li key={objective.id} className={active ? 'placing' : ''}>
                    <span>{objective.description}</span>
                    <span className="story-step-actions">
                      {pin && (
                        <button
                          className="link small"
                          onClick={() => void showOnMap(quest.id, objective.id, mapKey)}
                        >
                          {pin === 'rough' ? 'Roughly here' : 'Your pin'}
                        </button>
                      )}
                      <button
                        className="link small"
                        onClick={() => void pinOnMap(quest.id, objective.id, mapKey)}
                      >
                        {pin === 'mine' ? 'Move' : pin === 'rough' ? 'Pin it exactly' : 'Pin it'}
                      </button>
                      {pin === 'mine' && (
                        <button
                          className="link small"
                          onClick={() => void setStoryPin(quest.id, objective.id, null)}
                        >
                          Remove
                        </button>
                      )}
                    </span>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
      <p className="hint">
        The wiki doesn&rsquo;t say exactly where story steps are: &asymp; pins sit on the place a step names.
        Pin a step yourself to mark the spot.
      </p>
    </SidebarSection>
  )
}

const NO_LABELS: MapLabel[] = []
const NO_MAPS: GameMap[] = []

const LAYERS: { key: keyof MapSettings & `show${string}`; label: string }[] = [
  { key: 'showLabels', label: 'Place names' },
  { key: 'showExtracts', label: 'Extracts' },
  { key: 'showTransits', label: 'Transits' },
  { key: 'showBosses', label: 'Boss spawns' },
  { key: 'showSnipers', label: 'Sniper scavs' },
  { key: 'showSpawns', label: 'PMC spawns' }
]

export default function MapsView({
  settings,
  priceState
}: {
  settings: PublicSettings
  priceState: PriceState | null
}): React.JSX.Element {
  const {
    questState,
    rows: everyRow,
    ctx,
    questsById,
    mapsById,
    objectives: done,
    detected
  } = useQuestRows(settings)
  // All, the story or the side quests (since 1.61.0); the quest shown or being pinned shows anyway.
  const kind = settings.quests.kind
  const rows = useMemo(() => ofKind(everyRow, kind), [everyRow, kind])
  const ofKindShown = useCallback((q: Quest) => kind === 'all' || questKind(q) === kind, [kind])
  const progress = useStore((s) => s.questProgress[settings.gameMode])
  const updateSettings = useStore((s) => s.updateSettings)
  const selectQuest = useStore((s) => s.selectQuest)
  const selectedQuest = useStore((s) => s.selectedQuest)
  const focus = useStore((s) => s.mapFocus)
  const placing = useStore((s) => s.placing)
  const setPlacing = useStore((s) => s.setPlacing)
  const setStoryPin = useStore((s) => s.setStoryPin)
  const keyFocus = useStore((s) => s.keyFocus)
  const showKeyOnMap = useStore((s) => s.showKeyOnMap)
  const m = settings.maps
  const set = (patch: Partial<MapSettings>): void => void updateSettings({ maps: { ...m, ...patch } })
  const dataset = questState?.dataset ?? null

  // Maps with an interactive projection, one entry per image (Night Factory joins Factory).
  const choices = useMemo(() => {
    const list: { key: string; name: string }[] = []
    for (const config of MAP_CONFIGS) {
      const map = dataset?.maps.find((gm) => gm.normalizedName === config.key)
      if (map) list.push({ key: config.key, name: map.name })
    }
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }, [dataset])
  const config = MAP_CONFIGS.find((c) => c.key === m.mapKey) ?? null
  const poster = config ? posterFor(config.key) : null
  const projection = useMemo(
    () => (poster ? posterProjection(poster, config?.bounds ?? null) : null),
    [config, poster]
  )
  const layers = useMemo<MapLayers>(
    () => ({
      extracts: m.showExtracts,
      transits: m.showTransits,
      spawns: m.showSpawns,
      labels: m.showLabels,
      bosses: m.showBosses,
      snipers: m.showSnipers
    }),
    [m.showExtracts, m.showTransits, m.showSpawns, m.showLabels, m.showBosses, m.showSnipers]
  )
  const items = useItemLookup(priceState)
  const itemName = useCallback((id: string) => items.get(id)?.name, [items])
  const maps = useMemo<GameMap[]>(
    () => (dataset?.maps ?? []).filter((gm) => config && configFor(gm) === config),
    [dataset, config]
  )
  const mapIds = useMemo(() => new Set(maps.map((gm) => gm.id)), [maps])
  // Your keys, plus friends' with "Count friends' keys" on.
  const friendKeys = useFriendKeys(settings)
  const { owned, friendsWith } = friendKeys
  // What it takes to get onto the map, as the To do tab has it (the main version's): the Lab's keycard.
  // Favourite items shown on the map: a circle where each turns up most on this map.
  const mainMap = useMemo(
    () => maps.find((gm) => gm.normalizedName === config?.key) ?? maps[0] ?? null,
    [maps, config]
  )
  const findInfo = useWhereToFind(mainMap, dataset?.maps ?? NO_MAPS)
  const highlighted = m.highlighted
  const colors = useMemo(() => highlightColors(highlighted), [highlighted])
  const findAreas = useMemo<FindAreaMark[]>(() => {
    const radius = findRadius(config?.bounds ?? null)
    return highlighted.flatMap((itemId) => {
      const where = findInfo(itemId)?.here
      const area = where ? densestArea(where, radius) : null
      if (!area) return []
      const item = items.get(itemId)
      return [
        {
          itemId,
          name: item?.name ?? 'Unknown item',
          icon: item?.iconLink ?? null,
          color: colors.get(itemId)!,
          area
        }
      ]
    })
  }, [highlighted, colors, findInfo, items, config])
  const setHighlighted = useCallback(
    (ids: string[]) => {
      const maps = useStore.getState().settings?.maps
      if (maps) void updateSettings({ maps: { ...maps, highlighted: ids } })
    },
    [updateSettings]
  )
  const accessKeys = useMemo(
    () => (maps.find((gm) => gm.normalizedName === config?.key) ?? maps[0])?.access?.keyIds ?? [],
    [maps, config]
  )
  const shut = accessKeys.length > 0 && !opens(accessKeys, owned)
  const doable = settings.todo.show === 'doable'

  // Quests taken off the map (Quests on this map) to focus on the others; one asked for still shows.
  const hiddenQuests = useMemo(() => new Set(m.hiddenQuests), [m.hiddenQuests])
  const shownAnyway = useCallback(
    (questId: string) => focus?.questId === questId || selectedQuest === questId,
    [focus, selectedQuest]
  )
  const setHidden = (questId: string, hide: boolean): void =>
    set({
      hiddenQuests: hide ? [...m.hiddenQuests, questId] : m.hiddenQuests.filter((id) => id !== questId)
    })

  const inScope = useMemo<ObjectiveMarker[]>(() => {
    if (m.questScope === 'none') return []
    const traders = new Map((dataset?.traders ?? []).map((t) => [t.id, t]))
    const result: ObjectiveMarker[] = []
    for (const { quest, status } of everyRow) {
      const focused = focus?.questId === quest.id || selectedQuest === quest.id
      if ((status !== 'active' || !ofKindShown(quest)) && !focused) continue
      const trader = quest.story ? STORY_TRADER : traders.get(quest.traderId)
      // A story chapter's later steps wait for the ones before them.
      const reachable = reachableSteps(quest, done)
      for (const objective of quest.objectives) {
        // Done ones (ticked off in the quest's details) leave the map, unless it's the one asked for.
        const shownAnyway = focus?.questId === quest.id && focus.objectiveId === objective.id
        if (!shownAnyway && objectiveValue(objective, quest.id, done) >= objectiveTarget(objective)) continue
        if (!shownAnyway && !reachable.has(objective.id)) continue
        const zones = objective.zones.filter((z) => mapIds.has(z.map))
        const spots = objective.locations.filter((l) => mapIds.has(l.map)).flatMap((l) => l.positions)
        if (zones.length || spots.length) result.push({ quest, status, trader, objective, zones, spots })
      }
    }
    return result
  }, [everyRow, ofKindShown, m.questScope, mapIds, focus, selectedQuest, dataset, done])
  // "Only quests I can do" leaves out every quest a key the player doesn't have holds up, on any map
  // (not the quest shown from "Show on map").
  const blocked = useCallback((q: Quest) => blockedByKeys(q, owned, done).length > 0, [owned, done])
  const shown = useMemo(
    () =>
      doable
        ? doableMarkers(inScope, owned, shut, (marker) => focus?.questId === marker.quest.id, blocked)
        : { markers: inScope, hidden: 0, quests: 0 },
    [doable, inScope, owned, shut, focus, blocked]
  )
  // Every quest the filters leave in (for the sidebar's list), and the ones not taken off the map.
  const objectives = useMemo(
    () => shown.markers.filter((mk) => !hiddenQuests.has(mk.quest.id) || shownAnyway(mk.quest.id)),
    [shown, hiddenQuests, shownAnyway]
  )
  const groupOf = useMemo(() => mapGroups(dataset?.maps ?? []), [dataset])

  // What to take into a raid here, as the To do tab has it: shown each time a map is opened, until
  // closed (Got it), when there's anything to take or look out for.
  const have = useHaveTotals(settings)
  const groupFor = useCallback((id: string) => groupOf.get(id), [groupOf])
  const todo = useTodoPlan(settings, rows, done, groupFor, owned, have)
  // The gun from kills only, as the Weapons tab has it, so To do's Locate filter doesn't hide it.
  const killPlan = useKillPlan(settings, rows, done, groupFor, owned, have)
  const mainKey = mainMap ? groupOf.get(mainMap.id)?.key : undefined
  const chosenGun = mainKey ? gunsFor(settings)[mainKey] : undefined
  const gun = useMemo(() => {
    if (!mainKey) return null
    const here = killPlan.maps.find((p) => p.group.key === mainKey)
    return mapGun(mapKills(here?.steps ?? [], killPlan.anyMap), chosenGun)
  }, [mainKey, killPlan, chosenGun])
  const reminder = useMemo<RaidReminder | null>(() => {
    if (!mainMap) return null
    const key = mainKey
    const here = todo.maps.find((p) => p.group.key === key)
    const { bring } = takeToMap(here ?? { bring: [] }, anyMapTake(todo))
    const r: RaidReminder = {
      keys: here?.keys ?? [],
      noAccess: here?.noAccess ?? null,
      gun,
      mapKey: key ?? '',
      bring,
      questItems: here?.questItems ?? [],
      finds: todo.finds
    }
    return hasReminder(r) ? r : null
  }, [mainMap, mainKey, todo, gun])
  const [remindFor, setRemindFor] = useState<string | null>(m.mapKey)
  useEffect(() => setRemindFor(m.mapKey), [m.mapKey])
  const reminderOpen = remindFor === m.mapKey
  const closeReminder = useCallback(() => setRemindFor(null), [])
  // Kill objectives left here and on any map, in the banner over the map (most have nowhere to pin).
  // "Only quests I can do" on a map the player can't get onto keeps just the ones for any map.
  const kills = useMemo(() => {
    const all = killObjectives(rows, done, mapIds, {
      blocked: doable ? blocked : undefined,
      groupOf: (id) => groupOf.get(id)?.key
    })
    const left = all.filter((k) => !hiddenQuests.has(k.quest.id) || shownAnyway(k.quest.id))
    return doable && shut ? left.filter((k) => k.anyMap) : left
  }, [rows, done, mapIds, doable, blocked, shut, groupOf, hiddenQuests, shownAnyway])
  const anyMapKills = kills.filter((k) => k.anyMap).length
  const mapNames = useMemo(() => maps.map((gm) => gm.name), [maps])
  // The header over the map: the quests with objectives here and the extracts for the side played.
  const activeHere = useMemo(
    () => new Set([...objectives.map((mk) => mk.quest.id), ...kills.map((k) => k.quest.id)]).size,
    [objectives, kills]
  )
  const extractCount = useMemo(
    () =>
      new Set(
        (mainMap?.extracts ?? [])
          .filter((e) => e.faction === 'shared' || e.faction === m.faction)
          .map((e) => e.name)
      ).size,
    [mainMap, m.faction]
  )
  // What the wiki says about this map's extracts and transits (its versions share a page).
  const exits = useMemo(
    () => maps.map((gm) => dataset?.wikiExtracts?.[gm.id]).find(Boolean) ?? null,
    [maps, dataset]
  )

  // Story chapters' steps here (in scope, or the one being pinned), pinned or not.
  const storySteps = useMemo<StepHere[]>(() => {
    const result: StepHere[] = []
    for (const { quest, status } of everyRow) {
      if (!quest.story) continue
      const chosen = placing?.questId === quest.id || selectedQuest === quest.id
      if (
        !chosen &&
        (m.questScope === 'none' || status !== 'active' || hiddenQuests.has(quest.id) || !ofKindShown(quest))
      )
        continue
      const reachable = reachableSteps(quest, done)
      for (const objective of quest.objectives) {
        const pinning = placing?.questId === quest.id && placing.objectiveId === objective.id
        if (!pinning && !objective.maps.some((id) => mapIds.has(id))) continue
        if (!pinning && objectiveValue(objective, quest.id, done) >= objectiveTarget(objective)) continue
        if (!pinning && !reachable.has(objective.id)) continue
        if (!pinning && doable && (shut || blocked(quest) || missingKeys(objective, owned).length)) continue
        const zone = objective.zones.find((z) => mapIds.has(z.map))
        result.push({ quest, objective, pin: zone?.source ?? null })
      }
    }
    return result
  }, [
    everyRow,
    ofKindShown,
    m.questScope,
    mapIds,
    placing,
    selectedQuest,
    done,
    doable,
    shut,
    blocked,
    hiddenQuests,
    owned
  ])
  const placingStep = placing
    ? (everyRow
        .find((r) => r.quest.id === placing.questId)
        ?.quest.objectives.find((o) => o.id === placing.objectiveId) ?? null)
    : null
  const cancelPlace = useCallback(() => setPlacing(null), [setPlacing])
  const onPlace = useCallback(
    (position: Vec3) => {
      if (!placing) return
      const step = everyRow
        .find((r) => r.quest.id === placing.questId)
        ?.quest.objectives.find((o) => o.id === placing.objectiveId)
      // On the map the step names, when it's one of this image's versions (Factory, not Night Factory).
      const map = step?.maps.find((id) => mapIds.has(id)) ?? maps[0]?.id
      setPlacing(null)
      if (map) void setStoryPin(placing.questId, placing.objectiveId, { map, position })
    },
    [placing, everyRow, mapIds, maps, setPlacing, setStoryPin]
  )

  // Locks and key spawns: the key looked at from the Keys tab, and (when asked) the keys quests need.
  const neededKeys = useMemo(
    () =>
      m.showKeys
        ? new Set(keysNeeded(rows, done, new Set(['active'])).flatMap((n) => n.keyIds))
        : new Set<string>(),
    [m.showKeys, rows, done]
  )
  // The player's own keys (not friends'): what they can open to loot behind.
  const inventory = useStore((s) => s.keys[settings.gameMode]) ?? EMPTY_KEYS
  const myKeys = useMemo(() => new Set(inventory.owned), [inventory.owned])
  const myLocks = useMemo(() => {
    const seen = new Set<string>()
    let doors = 0
    let containers = 0
    for (const map of maps)
      for (const l of map.locks ?? []) {
        const id = `${l.keyId}@${Math.round(l.position.x)},${Math.round(l.position.y)},${Math.round(l.position.z)}`
        if (!myKeys.has(l.keyId) || seen.has(id)) continue
        seen.add(id)
        if (l.kind === 'door') doors++
        else containers++
      }
    return { doors, containers }
  }, [maps, myKeys])
  const keyMarks = useMemo<KeyMarks | null>(() => {
    if (!keyFocus && !m.showKeys && !m.showOwnedLocks) return null
    const locks: KeyMarks['locks'] = []
    const spawns: KeyMarks['spawns'] = []
    // Alternate versions of a map repeat its locks and spots.
    const seen = new Set<string>()
    const once = (kind: string, p: Vec3): boolean => {
      const id = `${kind}@${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`
      if (seen.has(id)) return false
      seen.add(id)
      return true
    }
    for (const map of maps) {
      for (const l of map.locks ?? []) {
        const focused = l.keyId === keyFocus
        const needed = m.showKeys && neededKeys.has(l.keyId)
        const yours = m.showOwnedLocks && myKeys.has(l.keyId)
        if ((focused || needed || yours) && once(l.keyId, l.position))
          locks.push({
            position: l.position,
            kind: l.kind,
            name: itemName(l.keyId) ?? 'key',
            focused,
            have: owned.has(l.keyId),
            yours,
            keycard: keycardColour(itemName(l.keyId)),
            friends: friendsWith([l.keyId])
          })
      }
      for (const spot of map.keySpawns ?? []) {
        const focused = keyFocus !== null && spot.keyIds.includes(keyFocus)
        const wanted = spot.keyIds.filter((id) => neededKeys.has(id) && !owned.has(id))
        if ((focused || wanted.length) && once('spawn', spot.position))
          spawns.push({
            position: spot.position,
            names: (focused ? [keyFocus] : wanted).map((id) => itemName(id) ?? 'A key'),
            items: spot.items,
            focused
          })
      }
    }
    return { locks, spawns, focusKey: keyFocus }
  }, [keyFocus, m.showKeys, m.showOwnedLocks, myKeys, maps, neededKeys, owned, itemName, friendsWith])
  // The colours of the keycards that open locks here (the Lab's), for the legend.
  const keycards = useMemo(() => {
    const here = new Set(
      maps.flatMap((map) => (map.locks ?? []).map((l) => keycardColour(itemName(l.keyId))))
    )
    return KEYCARD_COLOURS.filter((c) => here.has(c))
  }, [maps, itemName])
  // Where else the key looked at has locks or spawns, to switch to.
  const focusElsewhere = useMemo(() => {
    if (!keyFocus) return []
    const result: { key: string; name: string }[] = []
    for (const map of dataset?.maps ?? []) {
      const config = configFor(map)
      if (!config || config.key === m.mapKey || result.some((r) => r.key === config.key)) continue
      const here =
        (map.locks ?? []).some((l) => l.keyId === keyFocus) ||
        (map.keySpawns ?? []).some((sp) => sp.keyIds.includes(keyFocus))
      if (here)
        result.push({ key: config.key, name: choices.find((c) => c.key === config.key)?.name ?? map.name })
    }
    return result
  }, [keyFocus, dataset, m.mapKey, choices])
  const focusHere = keyMarks
    ? {
        locks: keyMarks.locks.filter((l) => l.focused).length,
        spawns: keyMarks.spawns.filter((sp) => sp.focused).length
      }
    : null

  const accessName = accessKeys.map((id) => itemName(id) ?? 'its access item').join(' or ')
  const hiddenCount =
    shown.hidden > 1
      ? `${plural(shown.hidden, 'objective')} of ${plural(shown.quests, 'quest')}`
      : '1 objective'
  const hiddenNote = !doable
    ? null
    : shut
      ? `You have no ${accessName}, so this map’s objectives are hidden.`
      : shown.hidden
        ? `${hiddenCount} hidden: ${shown.quests > 1 ? 'their quests need' : 'its quest needs'} a key you don’t have.`
        : 'No quest here needs a key you don’t have.'

  const onSelectQuest = useCallback((id: string) => selectQuest(id), [selectQuest])
  // Double-clicking a pin ticks off its objectives (they leave the map), with a few seconds to undo it.
  const ticked = useStore((s) => s.objectiveProgress[settings.gameMode])
  const setObjectiveProgress = useStore((s) => s.setObjectiveProgress)
  const [lastTick, setLastTick] = useState<{ quest: Quest; changes: TickChange[] } | null>(null)
  const apply = useCallback(
    async (questId: string, values: { objectiveId: string; value: number }[]) => {
      for (const { objectiveId, value } of values) await setObjectiveProgress(questId, objectiveId, value)
    },
    [setObjectiveProgress]
  )
  const onTick = useCallback(
    (questId: string, objectiveIds: string[]) => {
      if (placing) return
      const quest = everyRow.find((r) => r.quest.id === questId)?.quest
      if (!quest) return
      const changes = tickAll(
        quest.objectives.filter((o) => objectiveIds.includes(o.id)),
        questId,
        ticked,
        done
      )
      if (!changes.length) return
      setLastTick({ quest, changes })
      void apply(questId, changes)
    },
    [placing, everyRow, ticked, done, apply]
  )
  const undoTick = (): void => {
    if (!lastTick) return
    void apply(
      lastTick.quest.id,
      lastTick.changes.map((c) => ({ objectiveId: c.objectiveId, value: c.previous }))
    )
    setLastTick(null)
  }
  useEffect(() => {
    if (!lastTick) return
    const timer = setTimeout(() => setLastTick(null), 8000)
    return () => clearTimeout(timer)
  }, [lastTick])
  const tickedText = lastTick
    ? lastTick.changes.length === 1
      ? (lastTick.quest.objectives.find((o) => o.id === lastTick.changes[0].objectiveId)?.description ??
        'an objective')
      : `${lastTick.changes.length} objectives`
    : ''
  const selected = everyRow.find((r) => r.quest.id === selectedQuest) ?? null
  // The sidebar lists each quest once, with how many of its objectives are here.
  const questsHere = useMemo(() => {
    const list: { marker: ObjectiveMarker; count: number }[] = []
    for (const marker of shown.markers) {
      const entry = list.find((e) => e.marker.quest.id === marker.quest.id)
      if (entry) entry.count++
      else list.push({ marker, count: 1 })
    }
    return list
  }, [shown])
  const hiddenHere = questsHere.filter((q) => hiddenQuests.has(q.marker.quest.id)).length

  const contents: MapContents = {
    maps,
    labels: config?.labels ?? NO_LABELS,
    objectives,
    owned,
    layers,
    faction: m.faction,
    itemName,
    focus,
    selectedQuest,
    onSelectQuest,
    onTick,
    keyMarks,
    findAreas,
    placing: placing !== null,
    onPlace,
    onCancelPlace: cancelPlace,
    exits
  }

  return (
    <div className={`maps ${selected && dataset ? 'with-detail' : ''}`}>
      <Sidebar view="maps">
        <SidebarSection title="Map">
          <select value={m.mapKey} onChange={(e) => set({ mapKey: e.target.value })} aria-label="Map">
            {choices.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
            {!choices.length && <option value={m.mapKey}>Loading maps…</option>}
          </select>
          <div className="mini-toggle wide map-mode" role="radiogroup" aria-label="Map view">
            {[false, true].map((view3d) => (
              <button
                key={String(view3d)}
                role="radio"
                aria-checked={m.view3d === view3d}
                className={m.view3d === view3d ? 'active' : ''}
                onClick={() => set({ view3d })}
              >
                {view3d ? '3D' : '2D'}
              </button>
            ))}
          </div>
        </SidebarSection>
        <SidebarSection title="Quest objectives">
          <div className="mini-toggle wide" role="radiogroup" aria-label="Quest objectives">
            {SCOPES.map((s) => (
              <button
                key={s.id}
                role="radio"
                aria-checked={m.questScope === s.id}
                className={m.questScope === s.id ? 'active' : ''}
                onClick={() => set({ questScope: s.id })}
              >
                {s.label}
              </button>
            ))}
          </div>
          {m.questScope !== 'none' && (
            <p className="hint">
              {hiddenNote ?? 'Showing all quests, with keys you don’t have marked.'}
              {settings.todo.squadKeys && friendKeys.friends.length > 0
                ? ' Counting friends’ keys.'
                : ''}{' '}
              <SettingsLink section="quests" />
            </p>
          )}
          <ul className="legend">
            <QuestPinLegend icon={OBJECTIVE_ICONS.visit}>Active quest</QuestPinLegend>
          </ul>
          <ul className="legend legend-kinds">
            <KindLegend icon={ROUGH_ICON}>Story step, roughly here</KindLegend>
            <KindLegend icon={MINE_ICON}>Your pin</KindLegend>
          </ul>
          <ul className="legend legend-kinds">
            <KindLegend icon={OBJECTIVE_ICONS.visit}>Go to</KindLegend>
            <KindLegend icon={OBJECTIVE_ICONS.pickup}>Pick up</KindLegend>
            <KindLegend icon={OBJECTIVE_ICONS.stash}>Stash or plant</KindLegend>
            <KindLegend icon={OBJECTIVE_ICONS.mark}>Mark</KindLegend>
            <KindLegend icon={OBJECTIVE_ICONS.kill}>Eliminate</KindLegend>
            <KindLegend icon={OBJECTIVE_ICONS.extract}>Extract</KindLegend>
            <KindLegend icon={KEY_ICON}>Needs a key</KindLegend>
            <KindLegend icon={SQUAD_ICON}>Your squad can help</KindLegend>
            <li className="legend-kind">
              <span className="legend-key-missing" aria-hidden>
                <Icon path={KEY_ICON} />
              </span>
              Needs a key you don&rsquo;t have
            </li>
            <li className="legend-kind">
              <span className="legend-dot" style={{ background: MARKER_COLORS.quest }} aria-hidden />
              One of several spots
            </li>
          </ul>
        </SidebarSection>
        <SidebarSection title="Map layers">
          <div className="mini-toggle wide" role="radiogroup" aria-label="Extracts for">
            {(
              [
                ['pmc', 'PMC extracts'],
                ['scav', 'Scav extracts']
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                role="radio"
                aria-checked={m.faction === id}
                className={m.faction === id ? 'active' : ''}
                onClick={() => set({ faction: id })}
              >
                {text}
              </button>
            ))}
          </div>
          {LAYERS.map(({ key, label }) => (
            <label key={key} className="check">
              <input type="checkbox" checked={m[key]} onChange={(e) => set({ [key]: e.target.checked })} />
              {label}
            </label>
          ))}
          <ul className="legend">
            <PinLegend kind="extract">Extract</PinLegend>
            <PinLegend kind="flare">Needs a flare</PinLegend>
            <PinLegend kind="vehicle">Vehicle (costs roubles)</PinLegend>
            <PinLegend kind="coop">Co-op (PMC and scav)</PinLegend>
            <PinLegend kind="secret">Secret (needs an item)</PinLegend>
            <PinLegend kind="transit">Transit</PinLegend>
            <BadgeLegend kind="boss">Boss spawn</BadgeLegend>
            <BadgeLegend kind="sniper">Sniper scav</BadgeLegend>
            <Legend color={MARKER_COLORS.spawn}>PMC spawn</Legend>
          </ul>
        </SidebarSection>
        <SidebarSection title="Keys">
          {keyFocus && focusHere && (
            <div className="key-focus">
              <strong>{itemName(keyFocus) ?? 'Key'}</strong>
              <span className="muted">
                {focusHere.locks || focusHere.spawns
                  ? [
                      focusHere.locks
                        ? `${focusHere.locks} lock${focusHere.locks === 1 ? '' : 's'} it opens`
                        : null,
                      focusHere.spawns
                        ? `${focusHere.spawns} spot${focusHere.spawns === 1 ? '' : 's'} it can spawn at`
                        : null
                    ]
                      .filter(Boolean)
                      .join(' and ') + ' on this map'
                  : 'Nothing for it on this map'}
              </span>
              {focusElsewhere.length > 0 && (
                <span className="muted">
                  Also on{' '}
                  {focusElsewhere.map((c, i) => (
                    <span key={c.key}>
                      {i > 0 && ', '}
                      <button className="link" onClick={() => set({ mapKey: c.key })}>
                        {c.name}
                      </button>
                    </span>
                  ))}
                </span>
              )}
              <button className="link small" onClick={() => void showKeyOnMap(null)}>
                Stop showing it
              </button>
            </div>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={m.showKeys}
              onChange={(e) => set({ showKeys: e.target.checked })}
            />
            Locks for keys your quests need
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={m.showOwnedLocks}
              onChange={(e) => set({ showOwnedLocks: e.target.checked })}
            />
            Locks you have keys for
          </label>
          {m.showOwnedLocks && (
            <p className="hint">
              {myKeys.size === 0
                ? 'Tick the keys you have in the Keys tab to see the locks they open.'
                : myLocks.doors + myLocks.containers === 0
                  ? `None of your keys open a lock on ${mainMap?.name ?? 'this map'}.`
                  : `${plural(myLocks.doors + myLocks.containers, 'lock')} on ${mainMap?.name ?? 'this map'}: ${[
                      myLocks.doors ? plural(myLocks.doors, 'door') : null,
                      myLocks.containers ? plural(myLocks.containers, 'container') : null
                    ]
                      .filter(Boolean)
                      .join(', ')}. Loot behind them.`}
            </p>
          )}
          <ul className="legend">
            <BadgeLegend kind="lock">Locked door or container (green: you have the key)</BadgeLegend>
            {keycards.map((c) => (
              <BadgeLegend key={c} kind="lock" extra={`keycard keycard-${c}`}>
                Opens with the {keycardName(c)}
              </BadgeLegend>
            ))}
            {keycards.length > 0 && (
              <li className="muted">Keycard locks have a green ring when you have the card.</li>
            )}
            <BadgeLegend kind="key">Where a key you don&rsquo;t have can spawn</BadgeLegend>
          </ul>
          <p className="hint">
            Spawn spots are loose loot: tarkov.dev doesn&rsquo;t say how likely a key is there, and keys also
            turn up in containers. Tick the keys you have in the Keys tab.
          </p>
        </SidebarSection>
        <SidebarSection title="Quests on this map">
          {questsHere.length === 0 ? (
            <p className="hint">
              {m.questScope === 'none'
                ? 'Quest objectives are hidden.'
                : shown.hidden
                  ? shut
                    ? `Getting onto this map takes a ${accessName}: Show all (in Settings) lists its objectives.`
                    : 'What your quests have here is behind keys you don’t have: Show all (in Settings) lists it.'
                  : 'None of your active quests have marked spots here.'}
            </p>
          ) : (
            <ul className="map-objectives">
              {questsHere.map(({ marker: { quest, trader, status }, count }) => (
                <li key={quest.id} className={hiddenQuests.has(quest.id) ? 'off-map' : ''}>
                  <button
                    className={`link ${selectedQuest === quest.id ? 'active' : ''}`}
                    onClick={() => void useStore.getState().showOnMap(quest.id, null, m.mapKey)}
                  >
                    {trader?.imageLink && <img src={trader.imageLink} alt="" />}
                    <span>
                      <strong>{quest.name}</strong>
                      <span>
                        {[
                          trader?.name,
                          status === 'active' ? null : STATUS_LABEL[status].toLowerCase(),
                          `${count} objective${count === 1 ? '' : 's'} here`
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  </button>
                  <EyeToggle
                    on={!hiddenQuests.has(quest.id)}
                    name={quest.name}
                    onChange={(on) => setHidden(quest.id, !on)}
                  />
                </li>
              ))}
            </ul>
          )}
          {hiddenHere > 0 && (
            <p className="hint">
              {hiddenHere === 1 ? '1 quest' : `${hiddenHere} quests`} taken off the map.{' '}
              <button className="link small" onClick={() => set({ hiddenQuests: [] })}>
                Show all
              </button>
            </p>
          )}
        </SidebarSection>
        <StorySteps steps={storySteps} mapKey={m.mapKey} placing={placing} />
        {m.view3d && config?.svgPath ? (
          <p className="hint credit">
            3D map drawn from the vector map by{' '}
            <a href={config.authorLink} target="_blank" rel="noreferrer">
              {config.author}
            </a>{' '}
            for tarkov.dev, CC BY-NC-SA 4.0. The ground&rsquo;s shape and the buildings&rsquo; heights are
            worked out from where tarkov.dev places loot and spawns, so they&rsquo;re approximate.
          </p>
        ) : (
          poster && (
            <p className="hint credit">
              Map by{' '}
              <a href={poster.authorLink} target="_blank" rel="noreferrer">
                {poster.author}
              </a>{' '}
              ({poster.version})
              {poster.provider === 'db4tarkov' ? (
                <>
                  , as shown on{' '}
                  <a href="https://db4tarkov.com/map" target="_blank" rel="noreferrer">
                    db4tarkov.com
                  </a>
                </>
              ) : poster.provider === 'wiki' ? (
                ', from the Escape from Tarkov Wiki'
              ) : null}
              , {poster.license ?? 'CC BY-NC-SA 4.0'}. Place names, extracts and spawns from tarkov.dev;
              markers are placed on the floor they&rsquo;re on.
            </p>
          )
        )}
      </Sidebar>
      <div className="map-column">
        {mainMap && (
          <div className="summary map-summary">
            <div className="summary-title">
              <strong>{choices.find((c) => c.key === m.mapKey)?.name ?? mainMap.name}</strong>
              <span className="muted">
                {plural(activeHere, 'quest')} with objectives here · {plural(kills.length, 'kill objective')}
                {anyMapKills > 0 && ` (${anyMapKills} on any map)`} ·{' '}
                {plural(extractCount, m.faction === 'scav' ? 'Scav extract' : 'PMC extract')}
              </span>
              {doable && (
                <span className="muted small settings-note">
                  Only quests I can do · <SettingsLink section="quests" />
                </span>
              )}
              <QuestKindSwitch settings={settings} />
            </div>
          </div>
        )}
        <main className="content map-content">
          {placing && (
            <div className="placing-banner" role="status">
              <span>Click where &ldquo;{placingStep?.description ?? 'the step'}&rdquo; is on the map.</span>
              <button className="button small" onClick={cancelPlace}>
                Cancel
              </button>
            </div>
          )}
          {projection && maps.length ? (
            m.view3d && config ? (
              <Suspense fallback={<div className="empty">Loading the 3D view…</div>}>
                <MapCanvas3D
                  {...contents}
                  config={config}
                  poster={poster}
                  items={items}
                  findInfo={findInfo}
                />
              </Suspense>
            ) : (
              <MapCanvas {...contents} projection={projection} />
            )
          ) : (
            <div className="empty">
              <p>
                {questState?.error ? (
                  <LoadError what="map data" error={questState.error} />
                ) : (
                  'Loading map data…'
                )}
              </p>
            </div>
          )}
          {reminder && reminderOpen && !placing && mainMap && (
            <MapReminder
              mapName={choices.find((c) => c.key === m.mapKey)?.name ?? mainMap.name}
              reminder={reminder}
              items={items}
              owned={owned}
              friendsWith={friendsWith}
              have={have}
              onClose={closeReminder}
            />
          )}
          {lastTick && (
            <div className="map-toast" role="status">
              <span>
                Ticked off: {tickedText} <span className="muted">— {lastTick.quest.name}</span>
              </span>
              <button className="link" onClick={undoTick}>
                Undo
              </button>
            </div>
          )}
          <div className="map-side">
            {!placing && (
              <KillBanner
                kills={kills}
                mapNames={mapNames}
                open={m.killsOpen}
                onToggle={() => set({ killsOpen: !m.killsOpen })}
                onSelectQuest={onSelectQuest}
                guns={gun?.chosen ? gun.itemIds : null}
                items={items}
              />
            )}
            <FavouritesPanel
              settings={settings}
              priceState={priceState}
              findInfo={findInfo}
              highlighted={highlighted}
              colors={colors}
              onHighlight={setHighlighted}
              onOpenMap={(mapKey) => set({ mapKey })}
            />
          </div>
        </main>
      </div>
      {selected && dataset && (
        <QuestDetail
          row={selected}
          progress={progress ?? {}}
          objectives={done}
          detected={detected}
          ctx={ctx}
          questsById={questsById}
          mapsById={mapsById}
          traders={dataset.traders}
          priceState={priceState}
          onOpenInQuests={() => void updateSettings({ view: 'quests' })}
          mapIds={[...mapIds]}
        />
      )}
    </div>
  )
}
