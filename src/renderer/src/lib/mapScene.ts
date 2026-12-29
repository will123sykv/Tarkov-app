import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { pointInPolygon, polygonArea, type Point } from '../../../shared/geometry'
import type { MapConfig, Vec3 } from '../../../shared/questTypes'
import {
  buildTerrain,
  cheapestPath,
  floorAt,
  floorHeight,
  heightAt,
  isUnderground,
  mapFloors,
  svgFrame,
  type CostGrid,
  type Floor,
  type SvgFrame,
  type Terrain
} from './map3d'
import type { PosterMap } from './posterMap'

// Draws a map in 3D: tarkov.dev's vector map laid over the ground's shape, its buildings raised to the
// height of what's in them, and each floor's rooms at their height. Maps without a vector map show
// the 2D map's floors one above another. The game's (x, y, z) is (x, y, -z) here: its z axis points
// the other way from three.js's.

/** The SVGs' classes that are areas, and their colours there. */
const FILLS: Record<string, string> = {
  building: '#3b4a5a',
  wall: '#3b4a5a',
  // Interchange's mall.
  structure: '#3b4a5a',
  floor: '#70777f',
  locked: '#8a5a3c',
  stairs: '#e0bd00',
  cement: '#a5a2a2',
  tarmac: '#768089',
  gravel: '#946d3e',
  wood: '#593700'
}
const WALLS = new Set(['building', 'wall', 'structure'])
/** Greener than on the flat map, where the land is a dark teal. */
const GROUND_STYLE = '.land { fill: #56683f } .trees { fill: #46582f } .rock { fill: #8f8a78 }'
/** How the SVG's classes are painted to read what's where off it: each its own mix of red, green and blue. */
const MASK_STYLE = `* { fill: none; stroke: none; filter: none !important; shape-rendering: crispEdges }
.trees, .trees * { fill: #ff0 } .water, .water * { fill: #0ff } .danger, .danger *, .danger_small, .danger_small * { fill: #00f }
.fence, .fence * { stroke: #0f0; stroke-width: 1.5px } .building, .building *, .wall, .wall * { fill: #f00 }`
const MASK = { building: 1, fence: 2, trees: 3, danger: 4, water: 6 }
/** How many times harder than open ground each is to cross. A fence or wall may have a way through. */
const CROSSING: Record<number, number> = {
  [MASK.building]: 14,
  [MASK.fence]: 10,
  [MASK.water]: 8,
  [MASK.danger]: 80
}

const MAX_TEXTURE = 4096
const MAX_TREES = 6000
const EYE_HEIGHT = 1.7
/** Metres a second. */
const WALK_SPEED = 6
const RUN_SPEED = 18

export const toScene = (p: Vec3): THREE.Vector3 => new THREE.Vector3(p.x, p.y, -p.z)
const toGame = (v: THREE.Vector3): Vec3 => ({ x: v.x, y: v.y, z: -v.z })

/** A marker: an HTML element pinned to a spot, or one of many dots. */
export interface SceneMark {
  position: Vec3
  element: HTMLElement
  /** Shown whichever floor is. */
  everyFloor?: boolean
}
export interface SceneDots {
  positions: Vec3[]
  color: string
  /** Pixels. */
  size: number
  /** What pointing at one says. */
  label: (index: number) => string
}
export interface SceneArea {
  /** Game positions around it; a flat outline at their height. */
  outline: Vec3[]
  color: string
  opacity: number
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res.blob()
}

async function svgCanvas(svg: Element, width: number, height: number): Promise<HTMLCanvasElement> {
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('preserveAspectRatio', 'none')
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  )
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, width, height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Replaces each `<use>` with what it shows, so everything drawn is inside its floor's group. */
function inlineUses(svg: Element): void {
  // Something used may use something itself.
  for (let depth = 0; depth < 3; depth++)
    for (const use of [...svg.querySelectorAll('use')]) {
      const id = (use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? '').slice(1)
      const target = id ? svg.querySelector(`[id="${CSS.escape(id)}"]`) : null
      if (!target || target.contains(use)) {
        use.remove()
        continue
      }
      const g = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g')
      const move = `translate(${use.getAttribute('x') ?? 0} ${use.getAttribute('y') ?? 0})`
      g.setAttribute('transform', `${use.getAttribute('transform') ?? ''} ${move}`)
      if (use.hasAttribute('class')) g.setAttribute('class', use.getAttribute('class')!)
      const copy = target.cloneNode(true) as Element
      copy.removeAttribute('id')
      g.append(copy)
      use.replaceWith(g)
    }
}

const layersOf = (svg: Element): Element[] => [...svg.children].filter((el) => el.tagName === 'g')

function withOnly(svg: Element, layer: string | null): Element {
  const copy = svg.cloneNode(true) as Element
  for (const g of layersOf(copy)) if (g.id !== layer) g.remove()
  return copy
}

/** A copy of a drawing with more styles, after its own. */
function restyled(svg: Element, css: string): Element {
  const copy = svg.cloneNode(true) as Element
  const style = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = css
  copy.append(style)
  return copy
}

/** An area of a floor's drawing, in game coordinates ([x, z]). */
interface Area {
  layer: string
  kind: string
  outline: Point[]
  holes: Point[][]
  /** Drawn under the floor's rooms: the building's own shape, not a wall. */
  under: boolean
}

function readAreas(svg: Element, frame: SvgFrame): Area[] {
  const areas: Area[] = []
  const layers = layersOf(svg)
  for (const path of new SVGLoader().parse(new XMLSerializer().serializeToString(svg)).paths) {
    let node = (path.userData as { node: Element }).node as Element | null
    let kind: string | undefined
    let group: Element | null = null
    while (node && node.tagName !== 'svg') {
      kind ??= [...node.classList].find((c) => c in FILLS)
      group = node
      node = node.parentElement
    }
    if (!kind || !group) continue
    const layer = layers.find((l) => l.id === group.id)
    if (!layer) continue
    const at = ({ x, y }: THREE.Vector2): Point => frame.toGame(x, y)
    for (const shape of path.toShapes()) {
      const { shape: outline, holes } = shape.extractPoints(4)
      if (outline.length < 3) continue
      areas.push({
        layer: layer.id,
        kind,
        outline: outline.map(at),
        holes: holes.map((h) => h.map(at)),
        under: false
      })
    }
  }
  // A building drawn before its floor's rooms is what they stand on.
  for (const layer of layers) {
    const here = areas.filter((a) => a.layer === layer.id)
    const firstFloor = here.findIndex((a) => a.kind === 'floor')
    here.slice(0, Math.max(0, firstFloor)).forEach((a) => (a.under = WALLS.has(a.kind)))
  }
  return areas
}

/** An area as a block from `bottom` up. */
function block(area: Pick<Area, 'outline' | 'holes'>, bottom: number, height: number): THREE.BufferGeometry {
  const points = (ring: Point[]): THREE.Vector2[] => ring.map(([x, z]) => new THREE.Vector2(x, z))
  const shape = new THREE.Shape(points(area.outline))
  shape.holes.push(...area.holes.map((h) => new THREE.Path(points(h))))
  // Drawn in (x, z) and raised along the third axis: turned to stand up, z comes out negative.
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, bottom, 0)
}

const middle = (outline: readonly Point[]): Point => [
  outline.reduce((s, p) => s + p[0], 0) / outline.length,
  outline.reduce((s, p) => s + p[1], 0) / outline.length
]

/** One floor as drawn: hidden, or shown with the ones under it. */
interface Level {
  floor: Floor | null
  name: string
  group: THREE.Group
  underground: boolean
}

export class MapScene {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true })
  private readonly pins = new CSS2DRenderer()
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 8000)
  private readonly controls: OrbitControls
  private readonly resize: ResizeObserver
  private readonly marks = new THREE.Group()
  private readonly route = new THREE.Group()
  /** The ground and everything standing on it. */
  private readonly outside = new THREE.Group()
  /** The drawing's blank parts are cut away: they're off the map. */
  private readonly groundMaterial = new THREE.MeshLambertMaterial({ alphaTest: 0.1 })
  private readonly buildingMaterial = new THREE.MeshLambertMaterial({ color: FILLS.building })
  private levels: Level[] = []
  private floors: Floor[] = []
  private level: number | null = null
  /** Metres between floors floated apart, on top of what's really between them. */
  private gap = 0
  private indoors = false
  private terrain!: Terrain
  private frame: SvgFrame | null = null
  /** What's where on the ground (MASK), in cells of `cell` SVG units. */
  private mask: { cols: number; rows: number; cell: number; what: Uint8Array } | null = null
  private bounds = new THREE.Box3()
  private northUp = new THREE.Vector3(0, 0, 1)
  private frameRequest = 0
  private disposed = false
  private walking: {
    yaw: number
    pitch: number
    keys: Set<string>
    last: number
    floor: number | null
  } | null = null
  /** The walk ended (Esc). */
  onWalkEnd: () => void = () => {}

  constructor(private readonly host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.pins.domElement.className = 'map3d-pins'
    host.append(this.renderer.domElement, this.pins.domElement)
    this.controls = new OrbitControls(this.camera, host)
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03
    this.controls.zoomToCursor = true
    // As the 2D map: the left button moves it, the right one turns it.
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE
    }
    this.controls.screenSpacePanning = false
    this.controls.addEventListener('change', this.draw)
    this.scene.background = new THREE.Color('#14181c')
    const sun = new THREE.DirectionalLight('#fff', 2.2)
    sun.position.set(0.5, 1, 0.3)
    this.scene.add(new THREE.HemisphereLight('#dfe9f5', '#5a6068', 2), sun)
    this.scene.add(this.outside, this.marks, this.route)
    this.resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      this.renderer.setSize(w, h)
      this.pins.setSize(w, h)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
      this.draw()
    })
    this.resize.observe(host)
    host.addEventListener('pointermove', this.look)
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.releaseKeys)
  }

  /** Builds the map from its drawings and `points`, everything known to stand on one of its floors. */
  async load(config: MapConfig, poster: PosterMap | null, points: readonly Vec3[]): Promise<void> {
    this.floors = mapFloors(config, poster)
    const angle = (config.coordinateRotation * Math.PI) / 180
    this.northUp.set(Math.sin(angle), 0, -Math.cos(angle)).round()
    if (config.svgPath) await this.loadSvg(config, points)
    else if (poster) await this.loadPoster(poster, points)
    if (this.disposed) return
    for (const { group } of this.levels) this.scene.add(group)
    this.bounds.setFromObject(this.outside)
    if (this.bounds.isEmpty()) for (const { group } of this.levels) this.bounds.expandByObject(group)
    this.showLevel(null)
    this.resetView()
  }

  private async loadSvg(config: MapConfig, points: readonly Vec3[]): Promise<void> {
    const url = config.svgPath!.replace('https://assets.tarkov.dev/', 'tarkov-map://assets/')
    const text = await (await fetchBlob(url)).text()
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
    if (svg.tagName !== 'svg') throw new Error('not an SVG')
    const [, , width, height] = svg
      .getAttribute('viewBox')!
      .split(/[\s,]+/)
      .map(Number)
    const frame = (this.frame = svgFrame(config, width, height))
    inlineUses(svg)
    const ground = withOnly(svg, config.svgLayer)
    const areas = readAreas(svg, frame)
    this.indoors = areas.some((a) => a.layer === config.svgLayer && a.kind === 'floor')

    const k = MAX_TEXTURE / Math.max(width, height)
    const picture = await svgCanvas(restyled(ground, GROUND_STYLE), width * k, height * k)
    // The mask's cells: about half a metre on Factory, three on Woods.
    const cell = Math.max(width, height) / 520
    ground.querySelectorAll('style').forEach((el) => el.remove())
    const masked = restyled(ground, MASK_STYLE)
    const mask = await svgCanvas(masked, Math.ceil(width / cell), Math.ceil(height / cell))
    if (this.disposed) return
    const rgba = mask.getContext('2d')!.getImageData(0, 0, mask.width, mask.height).data
    const what = new Uint8Array(mask.width * mask.height)
    for (let i = 0; i < what.length; i++)
      what[i] =
        (rgba[4 * i] > 127 ? 1 : 0) | (rgba[4 * i + 1] > 127 ? 2 : 0) | (rgba[4 * i + 2] > 127 ? 4 : 0)
    this.mask = { cols: mask.width, rows: mask.height, cell, what }

    const outdoors = points.filter((p) => floorAt(this.floors, p) === -1)
    const corners = [frame.toGame(0, 0), frame.toGame(width, height)] as MapConfig['bounds']
    this.terrain = buildTerrain(outdoors, corners)
    const groundAreas = areas.filter((a) => a.layer === config.svgLayer)
    if (this.indoors) {
      const group = new THREE.Group()
      const heights = outdoors.map((p) => p.y).sort((a, b) => a - b)
      const y = heights[Math.floor(heights.length / 5)] ?? 0
      this.terrain.heights.fill(y)
      this.addRooms(group, groundAreas, () => y)
      this.levels.push({ floor: null, name: 'Ground floor', group, underground: false })
    } else {
      this.addGround(picture)
      this.addBuildings(groundAreas, points)
      this.addTrees()
      this.levels.push({ floor: null, name: 'Ground', group: new THREE.Group(), underground: false })
    }
    for (const floor of this.floors) {
      const rooms = areas.filter((a) => floor.svgLayer && a.layer === floor.svgLayer)
      if (!rooms.length) continue
      const group = new THREE.Group()
      this.addRooms(group, rooms, ([x, z]) =>
        floorHeight(floor, x, z, points, heightAt(this.terrain, x, z) + 3)
      )
      const level = { floor, name: floor.name, group, underground: isUnderground(floor) }
      if (level.underground) this.levels.unshift(level)
      else this.levels.push(level)
    }
  }

  private addGround(picture: HTMLCanvasElement): void {
    const { cols, rows, step, x0, z0, heights } = this.terrain
    const frame = this.frame!
    const position = new Float32Array(cols * rows * 3)
    const uv = new Float32Array(cols * rows * 2)
    for (let i = 0; i < cols * rows; i++) {
      const [x, z] = [x0 + (i % cols) * step, z0 + Math.floor(i / cols) * step]
      position.set([x, heights[i], -z], i * 3)
      const [px, py] = frame.toSvg(x, z)
      uv.set([px / frame.width, 1 - py / frame.height], i * 2)
    }
    const index: number[] = []
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const i = r * cols + c
        index.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols)
      }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    this.groundMaterial.map = this.texture(picture)
    this.outside.add(new THREE.Mesh(geometry, this.groundMaterial))
  }

  private texture(canvas: HTMLCanvasElement): THREE.Texture {
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
    return texture
  }

  /** Buildings as tall as what's found in them, and the rest as the map's usual one. */
  private addBuildings(areas: Area[], points: readonly Vec3[]): void {
    const buildings = areas
      .filter((a) => WALLS.has(a.kind))
      .map((area) => {
        const ground = area.outline.map(([x, z]) => heightAt(this.terrain, x, z))
        const [xs, zs] = [area.outline.map((p) => p[0]), area.outline.map((p) => p[1])]
        const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
        const top = points
          .filter((p) => p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1)
          .filter((p) => pointInPolygon([p.x, p.z], area.outline))
          .reduce((max, p) => Math.max(max, p.y + 2.5), -Infinity)
        const base = Math.min(...ground)
        return { area, base, height: top - Math.max(...ground), slope: Math.max(...ground) - base }
      })
    const known = buildings
      .map((b) => b.height)
      .filter((h) => h > 0)
      .sort((a, b) => a - b)
    const usual = known[Math.floor(known.length / 2)] ?? 4
    const blocks = buildings.map(({ area, base, height, slope }) => {
      const guess = polygonArea(area.outline) < 60 ? 3 : usual
      return block(area, base - 1, 1 + slope + Math.min(60, Math.max(3, height > 0 ? height : guess)))
    })
    if (!blocks.length) return
    const merged = mergeGeometries(blocks)
    blocks.forEach((b) => b.dispose())
    this.outside.add(new THREE.Mesh(merged, this.buildingMaterial))
    this.outside.add(this.edges(merged))
  }

  private edges(geometry: THREE.BufferGeometry): THREE.LineSegments {
    return new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 30),
      new THREE.LineBasicMaterial({ color: '#0d1115', transparent: true, opacity: 0.55 })
    )
  }

  /** A floor's rooms as boards, with its walls standing on them. */
  private addRooms(group: THREE.Group, areas: Area[], heightOf: (at: Point) => number): void {
    const byKind = new Map<string, THREE.BufferGeometry[]>()
    for (const area of areas) {
      const y = heightOf(middle(area.outline))
      const wall = WALLS.has(area.kind) && !area.under
      // Stairs and locked rooms lie on the floor, and the building's shape under it.
      const lift = area.under ? -0.35 : area.kind === 'floor' ? -0.2 : 0
      const geometry = block(area, y + lift, wall ? 2.4 : 0.2)
      byKind.set(area.kind, [...(byKind.get(area.kind) ?? []), geometry])
    }
    for (const [kind, blocks] of byKind) {
      const merged = mergeGeometries(blocks)
      blocks.forEach((b) => b.dispose())
      group.add(new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color: FILLS[kind] })))
      group.add(this.edges(merged))
    }
  }

  /** Trees where the map draws woodland (it doesn't say where each one is). */
  private addTrees(): void {
    const { cols, cell, what } = this.mask!
    const woods = [...what.keys()].filter((i) => what[i] === MASK.trees)
    if (!woods.length) return
    const every = Math.max(1, woods.length / MAX_TREES)
    // The same scatter each time.
    const random = (n: number): number => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1
    const spots = woods.filter((i) => random(i) < 1 / every / 3)
    const mesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.8, 7, 5).translate(0, 3.5, 0),
      new THREE.MeshLambertMaterial({ color: '#2f6b4f' }),
      spots.length
    )
    const place = new THREE.Matrix4()
    spots.forEach((i, n) => {
      const [x, z] = this.frame!.toGame(
        ((i % cols) + random(i + 1)) * cell,
        (Math.floor(i / cols) + random(i + 2)) * cell
      )
      const size = 0.7 + random(i + 3) * 0.7
      place.makeScale(size, size, size).setPosition(x, heightAt(this.terrain, x, z), -z)
      mesh.setMatrixAt(n, place)
    })
    this.outside.add(mesh)
  }

  /** The 2D map's floors as pictures, one above another. */
  private async loadPoster(poster: PosterMap, points: readonly Vec3[]): Promise<void> {
    const image = await createImageBitmap(await fetchBlob(`tarkov-map://${poster.provider}/${poster.file}`))
    if (this.disposed) return image.close()
    this.indoors = true
    // Everything's on it: as far as what's there goes, and a little more.
    const [xs, zs] = [points.map((p) => p.x), points.map((p) => p.z)]
    const around = [Math.min(...xs) - 3, Math.min(...zs) - 3, Math.max(...xs) + 3, Math.max(...zs) + 3]
    this.terrain = buildTerrain(
      [],
      [
        [around[0], around[1]],
        [around[2], around[3]]
      ]
    )
    for (const floor of this.floors) {
      const [x0, z0, x1, z1] = floor.panel!.area ?? around
      const [w, h] = [x1 - x0, z1 - z0]
      const y = floorHeight(floor, (x0 + x1) / 2, (z0 + z1) / 2, points, 0)
      const k = 2048 / Math.max(w, h)
      const canvas = document.createElement('canvas')
      canvas.width = w * k
      canvas.height = h * k
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      // The canvas is the floor seen from above, x across and z up; the picture goes on it turned back.
      const [a, b, c, d, e, f] = floor.panel!.transform
      ctx.setTransform(k, 0, 0, -k, -x0 * k, z1 * k)
      // u = a·x + b·z + e, v = c·x + d·z + f, the other way round.
      const back = new DOMMatrix([a, c, b, d, e, f]).inverse()
      ctx.transform(back.a, back.b, back.c, back.d, back.e, back.f)
      ctx.drawImage(image, 0, 0)
      // The black around the rooms goes, to see the floors below past them.
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < pixels.data.length; i += 4)
        if (pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2] < 24) pixels.data[i + 3] = 0
      ctx.putImageData(pixels, 0, 0)
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, -(z0 + z1) / 2),
        new THREE.MeshBasicMaterial({ map: this.texture(canvas), side: THREE.DoubleSide, alphaTest: 0.5 })
      )
      const group = new THREE.Group()
      group.add(plate)
      this.levels.push({ floor, name: floor.name, group, underground: false })
    }
    image.close()
    const bottom = (l: Level): number => l.floor!.extents[0].bottom
    this.levels.sort((p, q) => bottom(p) - bottom(q))
    this.terrain.heights.fill(new THREE.Box3().setFromObject(this.levels[0].group).min.y)
  }

  /** The floors to choose from, lowest first; empty when there's only the one. */
  get levelNames(): string[] {
    return this.levels.length > 1 ? this.levels.map((l) => l.name) : []
  }

  /** Whether its floors are all there is, one over another, so they can be floated apart. */
  get canSpread(): boolean {
    // Not Icebreaker: its fourteen decks hide each other however far apart they float.
    return this.indoors && this.levels.length > 1 && this.levels.length <= 8
  }

  /** Floats the floors apart, to see each on its own, or puts them back. */
  spread(on: boolean): void {
    if (on === this.gap > 0) return
    const size = this.bounds.getSize(new THREE.Vector3())
    this.gap = on ? Math.max(size.x, size.z) * 0.25 : 0
    this.bounds.makeEmpty()
    this.levels.forEach(({ group }, i) => {
      group.position.y = i * this.gap
      this.bounds.expandByObject(group)
    })
    this.filterMarks()
    this.resetView()
  }

  /** How far the floor a position is on has been floated up. */
  private lift(p: Vec3): number {
    if (!this.gap) return 0
    const floor = this.floors[floorAt(this.floors, p)] ?? null
    return (
      Math.max(
        0,
        this.levels.findIndex((l) => l.floor === floor)
      ) * this.gap
    )
  }

  /** Whether routes can be worked out: only where there's a vector map to tell what's in the way. */
  get canRoute(): boolean {
    return this.mask !== null
  }

  /** Shows one floor with what's above it cut away, or everything (null). */
  showLevel(index: number | null): void {
    this.level = index
    const chosen = index === null ? null : this.levels[index]
    const ground = this.levels.findIndex((l) => l.floor === null)
    this.levels.forEach(({ group }, i) => {
      if (index === null) group.visible = this.indoors
      else if (chosen!.underground) group.visible = i === index
      else group.visible = i <= index && (this.indoors || i >= ground)
    })
    const ghost = (material: THREE.Material, opacity: number): void => {
      material.transparent = opacity < 1
      material.opacity = opacity
      material.depthWrite = opacity === 1
      material.needsUpdate = true
    }
    // Outdoors, the buildings turn to glass around the floor, and the ground too over a basement.
    ghost(this.buildingMaterial, chosen ? 0.12 : 1)
    ghost(this.groundMaterial, chosen?.underground ? 0.3 : 1)
    this.filterMarks()
  }

  private onLevel(p: Vec3): boolean {
    if (this.level === null) return true
    const floor = floorAt(this.floors, p)
    return (floor === -1 ? null : this.floors[floor]) === this.levels[this.level].floor
  }

  private filterMarks(): void {
    for (const o of this.marks.children) {
      const { at, base, everyFloor } = o.userData as { at?: Vec3; base: number; everyFloor?: boolean }
      if (at) {
        o.visible = everyFloor || this.onLevel(at)
        o.position.y = base + this.lift(at)
      }
      if (o instanceof THREE.Points) this.fillDots(o)
    }
    this.draw()
  }

  private fillDots(points: THREE.Points): void {
    const { positions } = (points.userData as { dots: SceneDots }).dots
    // The dots shown, by their place in the list, to say what one is.
    const shown = [...positions.keys()].filter((i) => this.onLevel(positions[i]))
    points.userData.shown = shown
    points.geometry.dispose()
    points.geometry = new THREE.BufferGeometry().setFromPoints(shown.map((i) => this.dotSpot(positions[i])))
  }

  private dotSpot(p: Vec3): THREE.Vector3 {
    return toScene({ ...p, y: p.y + 0.6 + this.lift(p) })
  }

  setMarks(marks: SceneMark[], dots: SceneDots[], areas: SceneArea[]): void {
    clear(this.marks)
    for (const { position, element, everyFloor } of marks) {
      // The element hangs from a spot with no size, as Leaflet's do.
      const anchor = document.createElement('div')
      anchor.className = 'map3d-mark'
      anchor.append(element)
      // Else the controls take hold of the pointer and the element never gets its click.
      anchor.addEventListener('pointerdown', (e) => e.stopPropagation())
      const mark = new CSS2DObject(anchor)
      mark.position.copy(toScene(position))
      mark.userData = { at: position, base: position.y, everyFloor }
      this.marks.add(mark)
    }
    for (const d of dots) {
      const material = new THREE.PointsMaterial({
        color: d.color,
        size: d.size * this.renderer.getPixelRatio(),
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
        map: roundDot()
      })
      const points = new THREE.Points(new THREE.BufferGeometry(), material)
      points.userData = { dots: d }
      points.renderOrder = 2
      points.frustumCulled = false
      this.marks.add(points)
    }
    for (const { outline, color, opacity } of areas) {
      const y = outline.reduce((s, p) => s + p.y, 0) / outline.length
      const ring = outline.map((p): Point => [p.x, p.z])
      const mesh = new THREE.Mesh(
        block({ outline: ring, holes: [] }, y, 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
      )
      const line = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(outline.map((p) => toScene({ ...p, y: y + 2 }))),
        new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })
      )
      const [x, z] = middle(ring)
      for (const o of [mesh, line]) {
        // Its shape has its height in it already.
        o.userData = { at: { x, y, z }, base: 0 }
        this.marks.add(o)
      }
    }
    this.filterMarks()
  }

  /** What the dot under the pointer says, if there's one. */
  dotAt(e: MouseEvent): string | null {
    const box = this.host.getBoundingClientRect()
    const pointer = [e.clientX - box.left, e.clientY - box.top]
    let best: { label: string; distance: number } | null = null
    const v = new THREE.Vector3()
    for (const o of this.marks.children) {
      if (!(o instanceof THREE.Points)) continue
      const { dots, shown } = o.userData as { dots: SceneDots; shown: number[] }
      for (const i of shown) {
        v.copy(this.dotSpot(dots.positions[i])).project(this.camera)
        if (v.z > 1) continue
        const distance = Math.hypot(
          ((v.x + 1) / 2) * box.width - pointer[0],
          ((1 - v.y) / 2) * box.height - pointer[1]
        )
        if (distance < 8 && (!best || distance < best.distance)) best = { label: dots.label(i), distance }
      }
    }
    return best?.label ?? null
  }

  /** Where in the game the pointer is on the map: the floor or ground under it. */
  pick(e: MouseEvent): Vec3 | null {
    const box = this.host.getBoundingClientRect()
    const at = new THREE.Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2
    )
    const ray = new THREE.Raycaster()
    ray.setFromCamera(at, this.camera)
    const solid = this.levels.filter((l) => l.group.visible).map((l) => l.group as THREE.Object3D)
    if (!this.levels[this.level ?? -1]?.underground) solid.push(this.outside)
    const hit = ray
      .intersectObjects(solid)
      .find(
        ({ object }) =>
          object instanceof THREE.Mesh &&
          !(object instanceof THREE.InstancedMesh) &&
          (object.material !== this.buildingMaterial || this.buildingMaterial.opacity === 1)
      )
    return hit ? toGame(hit.point) : null
  }

  private cellAt(p: Pick<Vec3, 'x' | 'z'>): number {
    const { cols, rows, cell } = this.mask!
    const [px, py] = this.frame!.toSvg(p.x, p.z)
    const c = Math.min(cols - 1, Math.max(0, Math.floor(px / cell)))
    return Math.min(rows - 1, Math.max(0, Math.floor(py / cell))) * cols + c
  }

  /**
   * The easiest way over the ground to the nearest of the places given, keeping clear of `avoid`
   * (within its metres): the spots along it, how many metres it is and which place it leads to.
   */
  findRoute(
    from: Vec3,
    to: readonly Vec3[],
    avoid: readonly { position: Vec3; radius: number }[]
  ): { path: Vec3[]; metres: number; goal: number } | null {
    if (!this.mask || !to.length) return null
    const { cols, rows, cell, what } = this.mask
    const spot = (i: number): Vec3 => {
      const [x, z] = this.frame!.toGame(((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell)
      return { x, y: heightAt(this.terrain, x, z), z }
    }
    const cost = Float32Array.from(what, (w) => CROSSING[w] ?? 1)
    for (let i = 0; i < cost.length && avoid.length; i++) {
      const p = spot(i)
      if (avoid.some((a) => Math.hypot(a.position.x - p.x, a.position.z - p.z) < a.radius)) cost[i] += 5
    }
    const goals = to.map((p) => this.cellAt(p))
    const path = cheapestPath({ cols, rows, cost } satisfies CostGrid, this.cellAt(from), new Set(goals))
    if (!path) return null
    const spots = path.map(spot)
    const metres = spots.slice(1).reduce((m, p, i) => m + Math.hypot(p.x - spots[i].x, p.z - spots[i].z), 0)
    return { path: spots, metres, goal: goals.indexOf(path.at(-1)!) }
  }

  /** Draws a route, or takes it off. */
  showRoute(path: readonly Vec3[] | null): void {
    clear(this.route)
    this.draw()
    if (!path || path.length < 2) return
    const material = new LineMaterial({ color: '#ff4d3d', linewidth: 5, depthTest: false, transparent: true })
    const at = path.flatMap((p) => toScene({ ...p, y: p.y + 1.5 }).toArray())
    const line = new Line2(new LineGeometry().setPositions(at), material)
    line.renderOrder = 1
    this.route.add(line)
  }

  groundAt(x: number, z: number): number {
    return heightAt(this.terrain, x, z)
  }

  /** Where the camera is. */
  whereabouts(): Vec3 {
    return toGame(this.camera.position)
  }

  /** The whole map, from above at a slant or straight down. */
  resetView(top = false): void {
    const centre = this.bounds.getCenter(new THREE.Vector3())
    const size = this.bounds.getSize(new THREE.Vector3())
    const across = Math.abs(this.northUp.x) ? [size.z, size.x] : [size.x, size.z]
    this.controls.maxDistance = size.length() * 2
    const half = Math.tan((this.camera.fov * Math.PI) / 360)
    const away = Math.max(across[1], across[0] / (this.camera.aspect || 1)) / 2 / half
    this.lookAt(centre, away * (top ? 1.05 : 0.95), top)
    // Floors floated apart are tall as well as wide: back off until all of them are in view.
    for (let i = 1; this.gap && i < 20 && !this.allInView(); i++)
      this.lookAt(centre, away * (1 + i * 0.1), top)
  }

  private allInView(): boolean {
    this.camera.updateMatrixWorld()
    const { min, max } = this.bounds
    return [min.x, max.x].every((x) =>
      [min.y, max.y].every((y) =>
        [min.z, max.z].every((z) => {
          const p = new THREE.Vector3(x, y, z).project(this.camera)
          return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1
        })
      )
    )
  }

  private lookAt(target: THREE.Vector3, away: number, top = false): void {
    this.stopWalk()
    // Never quite straight down, so up on the screen stays the same way as on the 2D map.
    const [up, back] = top ? [1, 0.001] : [0.72, 0.69]
    this.controls.target.copy(target)
    this.camera.position
      .copy(target)
      .addScaledVector(this.northUp, -back * away)
      .add(new THREE.Vector3(0, up * away, 0))
    this.controls.update()
    this.draw()
  }

  /** Brings some spots into view. */
  goTo(points: readonly Vec3[]): void {
    if (!points.length) return
    const box = new THREE.Box3().setFromPoints(points.map(toScene))
    const spread = box.getSize(new THREE.Vector3()).length()
    const whole = this.bounds.getSize(new THREE.Vector3()).length()
    this.lookAt(box.getCenter(new THREE.Vector3()), Math.max(whole * 0.12, spread * 1.4))
  }

  /** Down on the ground at the middle of the view, to walk about. */
  startWalk(): void {
    if (this.walking) return
    const direction = this.camera.getWorldDirection(new THREE.Vector3())
    this.controls.enabled = false
    // Indoors, the boards of the floor shown (or the ground floor); outdoors, the ground's shape.
    const level = this.levels[this.level ?? this.levels.findIndex((l) => l.floor === null)] ?? this.levels[0]
    const floor = this.indoors ? new THREE.Box3().setFromObject(level.group).min.y + 0.2 : null
    this.walking = {
      floor,
      yaw: Math.atan2(-direction.x, -direction.z),
      pitch: 0,
      keys: new Set(),
      last: performance.now()
    }
    this.camera.position.copy(this.outOfWalls(this.controls.target))
    this.host.focus()
    this.draw()
  }

  /** The nearest spot with some open ground around it, or at least outside a building. */
  private outOfWalls(v: THREE.Vector3): THREE.Vector3 {
    const around = (c: THREE.Vector3, r: number): THREE.Vector3[] =>
      Array.from({ length: 16 }, (_, a) =>
        new THREE.Vector3(Math.cos((a * Math.PI) / 8) * r, 0, Math.sin((a * Math.PI) / 8) * r).add(c)
      )
    const open = (c: THREE.Vector3, room: number): boolean =>
      [c, ...around(c, room / 2), ...around(c, room)].every((p) => !this.inWall(p))
    for (const room of [15, 0])
      for (let r = 0; r < 200; r += 2) {
        const spot = around(v, r).find((p) => open(p, room))
        if (spot) return spot
      }
    return v
  }

  private inWall(v: THREE.Vector3): boolean {
    return (
      this.mask !== null &&
      (!this.indoors || this.level === null || this.levels[this.level].floor === null) &&
      this.mask.what[this.cellAt(toGame(v))] === MASK.building
    )
  }

  stopWalk(): void {
    if (!this.walking) return
    this.walking = null
    this.controls.enabled = true
    this.camera.rotation.set(0, 0, 0)
    this.onWalkEnd()
  }

  private look = (e: PointerEvent): void => {
    if (!this.walking || !e.buttons) return
    this.walking.yaw += e.movementX * 0.004
    this.walking.pitch = Math.max(-1.4, Math.min(1.4, this.walking.pitch + e.movementY * 0.004))
    this.draw()
  }

  private keyDown = (e: KeyboardEvent): void => {
    if (!this.walking || (e.target as HTMLElement).closest?.('input, textarea, select')) return
    if (e.key === 'Escape') this.goTo([toGame(this.camera.position)])
    else if (/^(Key[WASD]|Arrow\w+|Shift\w+)$/.test(e.code)) {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (!e.code.startsWith('Shift')) e.preventDefault()
      if (!this.walking.keys.size) this.walking.last = performance.now()
      this.walking.keys.add(e.code)
      this.draw()
    }
  }

  private keyUp = (e: KeyboardEvent): void => void this.walking?.keys.delete(e.code)
  private releaseKeys = (): void => this.walking?.keys.clear()

  /** One frame's walking; true while a key's still down. */
  private step(): boolean {
    const walk = this.walking!
    const { keys } = walk
    const now = performance.now()
    const seconds = Math.min(0.1, (now - walk.last) / 1000)
    walk.last = now
    const held = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0)
    const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
    const right = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const metres = seconds * (held('ShiftLeft', 'ShiftRight') ? RUN_SPEED : WALK_SPEED)
    const { position } = this.camera
    const next = position
      .clone()
      .add(new THREE.Vector3(right * metres, 0, -forward * metres).applyAxisAngle(UP, walk.yaw))
    // Walls stop you, unless you started inside one.
    if (!this.inWall(next) || this.inWall(position)) position.copy(next)
    position.y = (walk.floor ?? heightAt(this.terrain, position.x, -position.z)) + EYE_HEIGHT
    this.camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ')
    return forward !== 0 || right !== 0
  }

  /** Draws the next frame (once, however often it's asked). */
  private draw = (): void => {
    if (this.frameRequest || this.disposed) return
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0
      const moving = this.walking !== null && this.step()
      this.renderer.render(this.scene, this.camera)
      this.pins.render(this.scene, this.camera)
      if (moving) this.draw()
    })
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.frameRequest)
    this.resize.disconnect()
    this.controls.dispose()
    this.host.removeEventListener('pointermove', this.look)
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('blur', this.releaseKeys)
    clear(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.host.replaceChildren()
  }
}

const UP = new THREE.Vector3(0, 1, 0)

let dotTexture: THREE.Texture | null = null
/** A white disc with a dark rim, tinted by each set of dots. */
function roundDot(): THREE.Texture {
  if (dotTexture) return dotTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')!
  ctx.arc(16, 16, 13, 0, 2 * Math.PI)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.lineWidth = 5
  ctx.strokeStyle = '#101214'
  ctx.stroke()
  return (dotTexture = new THREE.CanvasTexture(canvas))
}

/** Takes everything out of a group and off the graphics card. */
function clear(group: THREE.Object3D): void {
  group.traverse((o) => {
    if (o instanceof CSS2DObject) o.element.remove()
    const { geometry, material } = o as Partial<THREE.Mesh>
    geometry?.dispose()
    for (const m of material ? [material].flat() : []) {
      const { map } = m as THREE.MeshBasicMaterial
      if (map !== dotTexture) map?.dispose()
      m.dispose()
    }
  })
  group.clear()
}
