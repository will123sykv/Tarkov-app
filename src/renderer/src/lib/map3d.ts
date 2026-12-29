import type { MapConfig, MapFloor, Vec3 } from '../../../shared/questTypes'
import type { PosterMap } from './posterMap'

// The 3D maps' geometry, worked out from tarkov.dev's vector maps and the heights of everything it
// places on them (mapScene.ts draws it).

type Pair = [number, number]

/** How a map's SVG lines up with the game: SVG units ↔ game [x, z]. */
export interface SvgFrame {
  width: number
  height: number
  /** Metres per SVG unit. */
  scale: number
  toGame: (px: number, py: number) => Pair
  toSvg: (x: number, z: number) => Pair
}

/** The SVG fitted inside its bounds and centred, as a browser fits an image with a viewBox. */
export function svgFrame(
  config: Pick<MapConfig, 'bounds' | 'svgBounds' | 'coordinateRotation'>,
  width: number,
  height: number
): SvgFrame {
  const angle = (config.coordinateRotation * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  // Down the page is -(rotated z).
  const page = (x: number, z: number): Pair => [x * cos - z * sin, -(x * sin + z * cos)]
  const [a, b] = (config.svgBounds ?? config.bounds).map(([x, z]) => page(x, z))
  const [w, h] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]
  const scale = Math.min(w / width, h / height)
  const left = Math.min(a[0], b[0]) + (w - width * scale) / 2
  const top = Math.min(a[1], b[1]) + (h - height * scale) / 2
  return {
    width,
    height,
    scale,
    toGame: (px, py) => {
      const [rx, rz] = [left + px * scale, -(top + py * scale)]
      return [rx * cos + rz * sin, -rx * sin + rz * cos]
    },
    toSvg: (x, z) => {
      const [u, v] = page(x, z)
      return [(u - left) / scale, (v - top) / scale]
    }
  }
}

/** The map's floors: tarkov.dev's, or for the maps it has no SVG of, the 2D map's (`panel`). */
export interface Floor extends MapFloor {
  panel?: PosterMap['panels'][number]
}

export function mapFloors(config: MapConfig, poster: PosterMap | null): Floor[] {
  if (config.svgPath) return config.floors
  return (poster?.panels ?? []).map((panel) => ({
    name: panel.name,
    svgLayer: null,
    panel,
    extents: [
      {
        bottom: panel.minY ?? -Infinity,
        top: panel.maxY ?? Infinity,
        areas: panel.area ? [panel.area] : null
      }
    ]
  }))
}

type Extent = MapFloor['extents'][number]

const holds = (e: Extent, x: number, z: number): boolean =>
  !e.areas || e.areas.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)

/** Which floor a position is on (an index into `floors`), or -1 for the ground. */
export function floorAt(floors: readonly MapFloor[], p: Vec3): number {
  return floors.findIndex((f) => f.extents.some((e) => p.y >= e.bottom && p.y < e.top && holds(e, p.x, p.z)))
}

/** Whether a floor is under the ground: it has no lowest height somewhere. */
export const isUnderground = (floor: MapFloor): boolean => floor.extents.some((e) => e.bottom <= -1000)

const quantile = (values: number[], q: number): number =>
  [...values].sort((a, b) => a - b)[Math.floor(q * (values.length - 1))]

/** The height of a floor's boards at a spot: just under what's lying on it there. */
export function floorHeight(
  floor: MapFloor,
  x: number,
  z: number,
  points: readonly Vec3[],
  ground: number
): number {
  const e = floor.extents.find((e) => holds(e, x, z)) ?? floor.extents[0]
  const on = points.filter((p) => p.y >= e.bottom && p.y < e.top && holds(e, p.x, p.z)).map((p) => p.y)
  if (on.length) return quantile(on, 0.2)
  // Nothing on it: its lowest height, or a storey under its highest.
  return e.bottom > -1000 ? e.bottom : e.top < 1000 ? e.top - 3 : ground
}

/** The ground's height on a grid of game coordinates. */
export interface Terrain {
  x0: number
  z0: number
  /** Metres between grid lines. */
  step: number
  cols: number
  rows: number
  heights: Float32Array
}

const flat = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z)

/** The points on the ground: not in a pit under the ones around, nor upstairs from one close by. */
function onGround(points: readonly Vec3[]): Vec3[] {
  const outside = points.filter((p) => {
    const around = points.filter((q) => flat(p, q) < 25).map((q) => q.y)
    return around.length < 5 || quantile(around, 0.5) - p.y < 4
  })
  return outside.filter((p) => !outside.some((q) => q.y < p.y - 2 && flat(p, q) < 12))
}

/** The ground between points known to stand on it: each spot's height is mostly its nearest points'. */
export function buildTerrain(points: readonly Vec3[], bounds: MapConfig['bounds'], size = 128): Terrain {
  const [[ax, az], [bx, bz]] = bounds
  const [x0, z0] = [Math.min(ax, bx), Math.min(az, bz)]
  const [w, h] = [Math.abs(ax - bx), Math.abs(az - bz)]
  const step = Math.max(w, h) / size
  const cols = Math.ceil(w / step) + 1
  const rows = Math.ceil(h / step) + 1
  let heights = new Float32Array(cols * rows)
  const known = onGround(points)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let [sum, weight] = [0, 0]
      for (const p of known) {
        const d2 = (p.x - x0 - c * step) ** 2 + (p.z - z0 - r * step) ** 2 + 1
        const near = 1 / (d2 * d2)
        sum += p.y * near
        weight += near
      }
      heights[r * cols + c] = weight ? sum / weight : 0
    }
  // Smooth the steps halfway between points into slopes.
  for (let pass = 0; pass < 3; pass++) {
    const next = heights.slice()
    for (let r = 1; r < rows - 1; r++)
      for (let c = 1; c < cols - 1; c++) {
        const i = r * cols + c
        next[i] =
          (heights[i] * 2 + heights[i - 1] + heights[i + 1] + heights[i - cols] + heights[i + cols]) / 6
      }
    heights = next
  }
  return { x0, z0, step, cols, rows, heights }
}

/** The ground's height at a spot (its edge's, for spots off the map). */
export function heightAt(t: Terrain, x: number, z: number): number {
  const c = Math.min(t.cols - 1.001, Math.max(0, (x - t.x0) / t.step))
  const r = Math.min(t.rows - 1.001, Math.max(0, (z - t.z0) / t.step))
  const i = Math.floor(r) * t.cols + Math.floor(c)
  const [fc, fr] = [c % 1, r % 1]
  const { heights, cols } = t
  return (
    (heights[i] * (1 - fc) + heights[i + 1] * fc) * (1 - fr) +
    (heights[i + cols] * (1 - fc) + heights[i + cols + 1] * fc) * fr
  )
}

/** How hard each cell of a grid is to cross: 1 is open ground. */
export interface CostGrid {
  cols: number
  rows: number
  cost: Float32Array
}

/**
 * The cheapest way over the grid from one cell to whichever goal is cheapest to reach (Dijkstra), as
 * the cells along it; null when there's no goal.
 */
export function cheapestPath(grid: CostGrid, start: number, goals: ReadonlySet<number>): number[] | null {
  const { cols, rows, cost } = grid
  const total = new Float32Array(cost.length).fill(Infinity)
  const from = new Int32Array(cost.length).fill(-1)
  const done = new Uint8Array(cost.length)
  // A binary heap of [total, cell].
  const heap: Pair[] = [[0, start]]
  total[start] = 0
  const push = (item: Pair): void => {
    let i = heap.push(item) - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent][0] <= item[0]) break
      heap[i] = heap[parent]
      i = parent
    }
    heap[i] = item
  }
  const pop = (): Pair => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        let child = 2 * i + 1
        if (child >= heap.length) break
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++
        if (heap[child][0] >= last[0]) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = last
    }
    return top
  }
  while (heap.length) {
    const [, cell] = pop()
    if (done[cell]) continue
    done[cell] = 1
    if (goals.has(cell)) {
      const path = [cell]
      while (path[0] !== start) path.unshift(from[path[0]])
      return path
    }
    const c = cell % cols
    const r = (cell - c) / cols
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if ((!dr && !dc) || c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue
        const next = cell + dr * cols + dc
        const t = total[cell] + (Math.hypot(dr, dc) * (cost[cell] + cost[next])) / 2
        if (t >= total[next]) continue
        total[next] = t
        from[next] = cell
        push([t, next])
      }
  }
  return null
}
