import { useEffect, useMemo, useRef, useState } from 'react'
import { matchExit } from '../../../shared/extracts'
import type { MapConfig, Spot, Vec3 } from '../../../shared/questTypes'
import type { LootItem } from '../../../shared/types'
import { formatChance, type WhereToFind } from '../../../shared/whereToFind'
import {
  bossLines,
  extractDetail,
  extractKind,
  extractsFor,
  labelAnchor,
  mergeBossSpawns
} from '../lib/mapMarkers'
import { badgeElement, pinElement, placeElement, questPinElement } from '../lib/mapPins'
import { MapScene, type SceneArea, type SceneDots, type SceneMark } from '../lib/mapScene'
import type { PosterMap } from '../lib/posterMap'
import { questPins } from '../lib/questPins'
import { useStore } from '../store'
import {
  ExitCard,
  keySpawnTooltip,
  label,
  lockElement,
  lockTooltip,
  MARKER_COLORS,
  pinTooltip,
  SELECT_DELAY_MS,
  type MapContents,
  type OpenExit
} from './MapCanvas'

interface Props extends MapContents {
  config: MapConfig
  poster: PosterMap | null
  items: ReadonlyMap<string, LootItem>
  /** Where an item can be found on this map. */
  findInfo: (itemId: string) => { here: WhereToFind } | null
}

const LOOSE = '#f2c14e'
const CONTAINER = '#7bd88f'
/** Item matches listed at once. */
const MAX_MATCHES = 8
/** How far a safer route keeps from where bosses, sniper scavs and players spawn, in metres. */
const KEEP_CLEAR = { boss: 60, sniper: 60, spawn: 35 }

const vec = ([x, y, z]: Spot): Vec3 => ({ x, y, z })
/** A 2D map's tooltip as plain lines, for the browser's own. */
const lines = (tip: HTMLElement): string => [...tip.children].map((el) => el.textContent).join('\n')

/** A map in 3D with what the 2D one shows, and its floors, loot, a search for items, and routes. */
export default function MapCanvas3D({
  config,
  poster,
  items,
  findInfo,
  maps,
  labels,
  objectives,
  owned = null,
  layers,
  faction,
  itemName,
  focus,
  selectedQuest,
  onSelectQuest,
  onTick,
  keyMarks = null,
  findAreas = [],
  placing = false,
  onPlace,
  onCancelPlace,
  exits = null
}: Props): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<MapScene | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [level, setLevel] = useState<number | null>(null)
  const [spread, setSpread] = useState(false)
  const [walking, setWalking] = useState(false)
  const [showContainers, setShowContainers] = useState(false)
  const [showLoose, setShowLoose] = useState(false)
  const [search, setSearch] = useState('')
  const [found, setFound] = useState<string | null>(null)
  const [openExit, setOpenExit] = useState<OpenExit | null>(null)
  // The route: from a click on the map to the nearest extract, one of them, or a second click.
  const [routeTo, setRouteTo] = useState<string | null>(null)
  const [routeFrom, setRouteFrom] = useState<Vec3 | null>(null)
  const [routeEnd, setRouteEnd] = useState<Vec3 | null>(null)
  const [safer, setSafer] = useState(false)
  const catalog = useStore((s) => s.containerCatalog)
  const handled = useRef<unknown>(null)
  const selectTimer = useRef<number | undefined>(undefined)

  // tarkov.dev lists the odd position from another map; a little past the edge is still this one.
  const here = useMemo(() => {
    const [[ax, az], [bx, bz]] = config.bounds
    const margin = 0.05 * Math.max(Math.abs(ax - bx), Math.abs(az - bz))
    const within = (v: number, a: number, b: number): boolean =>
      v > Math.min(a, b) - margin && v < Math.max(a, b) + margin
    return (p: Vec3): boolean => within(p.x, ax, bx) && within(p.z, az, bz)
  }, [config])
  const mainMap = maps.find((m) => m.normalizedName === config.key) ?? maps[0]
  const extracts = useMemo(
    () =>
      extractsFor(
        maps.flatMap((m) => m.extracts),
        faction
      ).filter((e) => here(e.position)),
    [maps, faction, here]
  )

  // The scene; built again when switching maps.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    setError(null)
    setLevel(null)
    setSpread(false)
    setOpenExit(null)
    setFound(null)
    setRouteTo(null)
    handled.current = null
    let made: MapScene
    try {
      made = new MapScene(host)
    } catch {
      setError('This PC can’t show 3D maps (no WebGL). Switch back to 2D.')
      return
    }
    made.onWalkEnd = () => setWalking(false)
    const points = [
      ...mainMap.spawns.map((s) => s.position),
      ...mainMap.extracts.map((e) => e.position),
      ...mainMap.transits.map((t) => t.position),
      ...mainMap.looseLoot.spots.map(vec),
      ...Object.values(mainMap.containers).flat().map(vec)
    ].filter(here)
    let current = true
    made.load(config, poster, points).then(
      () => current && setScene(made),
      () => current && setError('The 3D map couldn’t be loaded (offline?). Try again later.')
    )
    return () => {
      current = false
      setScene(null)
      setWalking(false)
      made.dispose()
    }
  }, [config, poster, mainMap, here])

  useEffect(() => scene?.showLevel(level), [scene, level])
  useEffect(() => scene?.spread(spread), [scene, spread])

  // Everything on the map; drawn again when it or the layers change.
  useEffect(() => {
    if (!scene) return
    const marks: SceneMark[] = []
    const dots: SceneDots[] = []
    const areas: SceneArea[] = []
    const add = (position: Vec3, element: HTMLElement, tip?: HTMLElement, everyFloor = false): void => {
      if (!here(position)) return
      if (tip) element.title = lines(tip)
      marks.push({ position, element, everyFloor })
    }
    if (layers.labels)
      for (const l of labels) {
        const { y } = labelAnchor(l)
        const [x, z] = l.position
        add(
          { x, y: y ?? scene.groundAt(x, z), z },
          placeElement({ ...l, rotation: 0 }),
          undefined,
          y === null
        )
      }
    if (layers.spawns)
      dots.push({
        positions: mainMap.spawns.map((s) => s.position).filter(here),
        color: MARKER_COLORS.spawn,
        size: 9,
        label: () => 'PMC spawn'
      })
    if (layers.snipers) for (const p of mainMap.snipers) add(p, badgeElement('sniper'), label('Sniper scav'))
    if (layers.bosses)
      for (const b of mergeBossSpawns(maps.map((m) => m.bossSpawns)))
        add(b.position, badgeElement('boss'), label('Boss spawn', bossLines(b)))
    if (layers.transits)
      for (const t of mainMap.transits) {
        const el = pinElement('transit', t.name)
        el.onclick = () =>
          setOpenExit({
            name: t.name,
            summary: 'Transit to another map',
            wiki: matchExit(t.name, exits?.transits ?? [])
          })
        add(t.position, el, label(t.name, ['Transit to another map', 'Click for what it needs']), true)
      }
    if (layers.extracts)
      for (const e of extracts) {
        const el = pinElement(extractKind(e), e.name)
        const summary = extractDetail(e, itemName)
        el.onclick = () =>
          setOpenExit({ name: e.name, summary, wiki: matchExit(e.name, exits?.extracts ?? []) })
        add(e.position, el, label(e.name, [summary, 'Click for what it needs']), true)
      }
    for (const l of keyMarks?.locks ?? []) add(l.position, lockElement(l), lockTooltip(l))
    for (const sp of keyMarks?.spawns ?? [])
      add(sp.position, badgeElement('key', sp.focused ? 'focused' : ''), keySpawnTooltip(sp))
    for (const { area, color } of findAreas)
      areas.push({
        outline: Array.from({ length: 40 }, (_, i) => ({
          x: area.centre.x + area.radius * Math.cos((i * Math.PI) / 20),
          y: area.centre.y,
          z: area.centre.z + area.radius * Math.sin((i * Math.PI) / 20)
        })),
        color,
        opacity: 0.3
      })
    if (showContainers) {
      const names = new Map(catalog?.containers.flatMap((c) => c.templates.map((t) => [t, c.name])))
      const all = Object.entries(mainMap.containers)
        .flatMap(([id, spots]) => spots.map((s) => ({ name: names.get(id) ?? 'Container', at: vec(s) })))
        .filter((c) => here(c.at))
      dots.push({ positions: all.map((c) => c.at), color: CONTAINER, size: 8, label: (i) => all[i].name })
    }
    if (showLoose)
      dots.push({
        positions: mainMap.looseLoot.spots.map(vec).filter(here),
        color: LOOSE,
        size: 8,
        label: () => 'Loose loot'
      })
    const where = found ? findInfo(found)?.here : null
    if (where) {
      const name = itemName(found!) ?? 'It'
      const held = where.containers
        .flatMap((c) => c.spots.map((s) => ({ c, at: vec(s) })))
        .filter((h) => here(h.at))
      dots.push(
        {
          positions: held.map((h) => h.at),
          color: CONTAINER,
          size: 11,
          label: (i) => `${held[i].c.name}: ${formatChance(held[i].c.chance)} chance of ${name}`
        },
        {
          positions: where.loose.map(vec).filter(here),
          color: LOOSE,
          size: 14,
          label: () => `${name} can spawn here`
        }
      )
    }
    const color = (status: string): string =>
      status === 'active' ? MARKER_COLORS.quest : MARKER_COLORS.questOther
    const fade = (questId: string): boolean => selectedQuest !== null && questId !== selectedQuest
    for (const { quest, status, zones } of objectives)
      for (const z of zones)
        if (z.outline.length > 2)
          areas.push({
            outline: z.outline.map((p) => ({ ...p, y: z.position.y })),
            color: color(status),
            opacity: fade(quest.id) ? 0.08 : 0.25
          })
    const quests = questPins(objectives, owned)
    if (quests.dots.length)
      dots.push({
        positions: quests.dots.map((d) => d.position),
        color: MARKER_COLORS.quest,
        size: 10,
        label: (i) => `${quests.dots[i].quest.name}\nCould be here: ${quests.dots[i].objective.description}`
      })
    for (const pin of quests.pins) {
      const id = pin.quest.id
      const el = questPinElement(pin, id === selectedQuest ? 'selected' : fade(id) ? 'dimmed' : null)
      // A double-click ticks it off instead of opening it.
      el.onclick = () => {
        window.clearTimeout(selectTimer.current)
        selectTimer.current = window.setTimeout(() => onSelectQuest(id), SELECT_DELAY_MS)
      }
      el.ondblclick = () => {
        window.clearTimeout(selectTimer.current)
        onTick?.(
          id,
          pin.objectives.map((o) => o.id)
        )
      }
      add(pin.position, el, pinTooltip(pin, itemName, owned))
    }
    scene.setMarks(marks, dots, areas)
  }, [
    scene,
    here,
    maps,
    mainMap,
    labels,
    layers,
    extracts,
    exits,
    keyMarks,
    findAreas,
    objectives,
    owned,
    selectedQuest,
    onSelectQuest,
    onTick,
    itemName,
    showContainers,
    showLoose,
    found,
    findInfo,
    catalog
  ])
  useEffect(() => () => window.clearTimeout(selectTimer.current), [])

  // Go to what "Show on map" asked for, or a key or favourite items just picked.
  const focusKey = keyMarks?.focusKey ?? null
  const areaIds = findAreas.map((a) => a.itemId).join()
  useEffect(() => {
    if (!scene) return
    const asked = JSON.stringify([focus, focusKey, areaIds])
    if (handled.current === asked) return
    const before = handled.current ? (JSON.parse(handled.current as string) as unknown[]) : [null, null, '']
    const changed = (i: number, now: unknown): boolean =>
      Boolean(now) && JSON.stringify(before[i]) !== JSON.stringify(now)
    const spots = changed(0, focus)
      ? objectives
          .filter((o) => o.quest.id === focus!.questId)
          .filter((o) => !focus!.objectiveId || o.objective.id === focus!.objectiveId)
          .flatMap((o) => [...o.zones.map((z) => z.position), ...o.spots])
      : changed(1, focusKey)
        ? [...(keyMarks?.locks ?? []), ...(keyMarks?.spawns ?? [])]
            .filter((k) => k.focused)
            .map((k) => k.position)
        : changed(2, areaIds)
          ? findAreas.map((a) => a.area.centre)
          : null
    // Asked for, but its pins aren't here yet.
    if (spots && !spots.length) return
    handled.current = asked
    if (!spots) return
    setLevel(null)
    scene.goTo(spots)
  }, [scene, focus, focusKey, areaIds, objectives, keyMarks, findAreas])

  // The route, once it has both ends.
  const route = useMemo(() => {
    if (!scene || !routeTo || !routeFrom) return null
    const ends =
      routeTo === 'spot'
        ? routeEnd
          ? [{ name: 'your spot', position: routeEnd }]
          : []
        : extracts.filter((e) => routeTo === 'nearest' || e.name === routeTo)
    const avoid = safer
      ? [
          ...mainMap.bossSpawns.map((b) => ({ position: b.position, radius: KEEP_CLEAR.boss })),
          ...mainMap.snipers.map((position) => ({ position, radius: KEEP_CLEAR.sniper })),
          ...mainMap.spawns.map((s) => ({ position: s.position, radius: KEEP_CLEAR.spawn }))
        ]
      : []
    const way = scene.findRoute(
      routeFrom,
      ends.map((e) => e.position),
      avoid
    )
    return way && { ...way, name: ends[way.goal].name }
  }, [scene, routeTo, routeFrom, routeEnd, safer, extracts, mainMap])
  useEffect(() => scene?.showRoute(route?.path ?? null), [scene, route])
  const startRoute = (to: string | null): void => {
    setRouteTo(to)
    setRouteEnd(null)
    if (to === null) setRouteFrom(null)
  }

  // Esc: stop placing a pin, close the card, or drop the route.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || walking) return
      if (placing) onCancelPlace?.()
      else if (openExit) setOpenExit(null)
      else if (routeTo) startRoute(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [placing, onCancelPlace, openExit, routeTo, walking])

  const down = useRef<[number, number]>([0, 0])
  const onClick = (e: React.MouseEvent): void => {
    // The end of a drag, or a click on a pin.
    if (Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 4) return
    if ((e.target as HTMLElement).closest('.map3d-mark')) return
    if (!scene || (!placing && !routeTo)) return
    const at = scene.pick(e.nativeEvent)
    if (!at) return
    if (placing) onPlace?.(at)
    else if (routeTo === 'spot' && routeFrom && !routeEnd) setRouteEnd(at)
    else {
      setRouteFrom(at)
      setRouteEnd(null)
    }
  }
  const onMove = (e: React.MouseEvent): void => {
    if (!hostRef.current || e.buttons) return
    hostRef.current.title = scene?.dotAt(e.nativeEvent) ?? ''
  }

  // Items found here whose name has what's typed.
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (q.length < 2) return []
    const result: LootItem[] = []
    for (const item of items.values()) {
      if (!`${item.name} ${item.shortName}`.toLowerCase().includes(q)) continue
      const where = findInfo(item.id)?.here
      if (where && (where.loose.length || where.containers.some((c) => c.spots.length))) result.push(item)
      if (result.length === MAX_MATCHES) break
    }
    return result
  }, [search, items, findInfo])
  const foundHere = found ? findInfo(found)?.here : null

  const toggle = (on: boolean, text: string, title: string, onClick: () => void): React.JSX.Element => (
    <button className={on ? 'active' : ''} aria-pressed={on} title={title} onClick={onClick}>
      {text}
    </button>
  )
  const floorNames = scene?.levelNames ?? []

  return (
    <div className={`map-canvas map3d ${placing || routeTo ? 'placing' : ''}`}>
      <div
        ref={hostRef}
        className="map3d-host"
        tabIndex={-1}
        onPointerDown={(e) => (down.current = [e.clientX, e.clientY])}
        onClick={onClick}
        onMouseMove={onMove}
      />
      {error ? (
        <div className="map-error">{error}</div>
      ) : !scene ? (
        <div className="map3d-loading">Building the 3D map…</div>
      ) : (
        <div className="map3d-tools">
          <div className="mini-toggle wide" role="group" aria-label="View">
            <button onClick={() => scene.resetView()} title="The whole map again, at a slant">
              3D view
            </button>
            <button onClick={() => scene.resetView(true)} title="Straight down, like the 2D map">
              Top-down
            </button>
            {toggle(walking, 'Walk', 'Walk about on the ground from the middle of the view', () => {
              if (walking) scene.goTo([scene.whereabouts()])
              else {
                scene.startWalk()
                setWalking(true)
              }
            })}
          </div>
          {floorNames.length > 0 && (
            <select
              value={level ?? ''}
              aria-label="Floor"
              onChange={(e) => setLevel(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">Every floor</option>
              {floorNames.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {scene.canSpread && (
            <label className="check">
              <input type="checkbox" checked={spread} onChange={(e) => setSpread(e.target.checked)} />
              Float the floors apart
            </label>
          )}
          <div className="mini-toggle wide" role="group" aria-label="Loot">
            {toggle(showContainers, 'Containers', 'Every loot container', () => setShowContainers((v) => !v))}
            {toggle(showLoose, 'Loose loot', 'Every spot loose loot can spawn at', () =>
              setShowLoose((v) => !v)
            )}
          </div>
          <input
            className="search"
            type="search"
            placeholder="Find an item on this map"
            aria-label="Find an item on this map"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {matches.length > 0 && (
            <ul className="map3d-matches">
              {matches.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => {
                      setFound(item.id)
                      setSearch('')
                    }}
                  >
                    {item.iconLink && <img src={item.iconLink} alt="" />}
                    {item.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {search.trim().length > 1 && !matches.length && (
            <p className="hint">Nothing by that name turns up here.</p>
          )}
          {found && foundHere && (
            <div className="map3d-note">
              <strong>{itemName(found)}</strong>
              <span>
                <i style={{ background: LOOSE }} /> {foundHere.loose.length} loose spots
              </span>
              <span>
                <i style={{ background: CONTAINER }} />{' '}
                {foundHere.containers.reduce((n, c) => n + c.spots.length, 0)} containers that can hold it
              </span>
              <button className="link small" onClick={() => setFound(null)}>
                Stop showing it
              </button>
            </div>
          )}
          {scene.canRoute && (
            <select
              value={routeTo ?? ''}
              aria-label="Route"
              onChange={(e) => startRoute(e.target.value || null)}
            >
              <option value="">Plan a route…</option>
              <option value="nearest">To the nearest extract</option>
              <option value="spot">To a spot I pick</option>
              {[...new Set(extracts.map((e) => e.name))].map((name) => (
                <option key={name} value={name}>
                  To {name}
                </option>
              ))}
            </select>
          )}
          {routeTo && (
            <div className="map3d-note" role="status">
              {!routeFrom
                ? 'Click where you are on the map.'
                : routeTo === 'spot' && !routeEnd
                  ? 'Now click where you’re going.'
                  : route
                    ? `${Math.round(route.metres)} m to ${route.name}. Click the map to start from somewhere else.`
                    : 'No way there.'}
              <label className="check">
                <input type="checkbox" checked={safer} onChange={(e) => setSafer(e.target.checked)} />
                Keep clear of boss, sniper and PMC spawns
              </label>
              <span className="muted">
                Over the ground only: it can’t tell where fences have gaps or doors are locked.
              </span>
            </div>
          )}
          <p className="hint">
            {walking
              ? 'W A S D to walk, Shift to run, drag to look, Esc to stop.'
              : 'Drag to move, right-drag to turn, wheel to zoom.'}
          </p>
        </div>
      )}
      {openExit && <ExitCard exit={openExit} onClose={() => setOpenExit(null)} />}
    </div>
  )
}
