import { describe, expect, it } from 'vitest'
import {
  buildTerrain,
  cheapestPath,
  floorAt,
  floorHeight,
  heightAt,
  isUnderground,
  svgFrame
} from '../src/renderer/src/lib/map3d'
import { MAP_CONFIGS } from '../src/renderer/src/lib/questUi'

const customs = MAP_CONFIGS.find((c) => c.key === 'customs')!
const factory = MAP_CONFIGS.find((c) => c.key === 'factory')!

describe('svgFrame', () => {
  it('turns the page the way tarkov.dev does, and back', () => {
    // Customs is turned 180°: the page's left is the game's highest x, its top the lowest z.
    const frame = svgFrame(customs, 1062.4827, 535.17401)
    const [x, z] = frame.toGame(0, 0)
    expect(x).toBeCloseTo(698, 0)
    expect(z).toBeLessThan(-300)
    // Factory is turned 90°: across the page is -z, down it is -x.
    const turned = svgFrame(factory, 130.8, 141.2)
    const [ax, az] = turned.toGame(0, 0)
    const [bx, bz] = turned.toGame(100, 0)
    const [cx] = turned.toGame(0, 100)
    expect(bz).toBeLessThan(az)
    expect(bx).toBeCloseTo(ax)
    expect(cx).toBeLessThan(ax)
    for (const f of [frame, turned]) {
      const [px, py] = f.toSvg(...f.toGame(12, 34))
      expect(px).toBeCloseTo(12)
      expect(py).toBeCloseTo(34)
    }
  })
})

describe('floors', () => {
  it('puts a position on its building’s floor, else on the ground', () => {
    const name = (x: number, y: number, z: number): string | undefined =>
      customs.floors[floorAt(customs.floors, { x, y, z })]?.name
    // The dorms' second and third floors, and the same height out in the open.
    expect(name(200, 3.5, 150)).toBe('2nd Floor')
    expect(name(200, 7, 150)).toBe('3rd Floor')
    expect(name(200, 0, 150)).toBeUndefined()
    expect(name(400, 3.5, 150)).toBeUndefined()
    expect(factory.floors.filter(isUnderground).map((f) => f.name)).toEqual(['Tunnels'])
    const reserve = MAP_CONFIGS.find((c) => c.key === 'reserve')!
    expect(reserve.floors.filter(isUnderground).map((f) => f.name)).toEqual(['Bunkers'])
  })

  it('lays a floor’s boards under what’s on it', () => {
    const second = customs.floors[0]
    const on = [3, 3.2, 4].map((y) => ({ x: 200, y, z: 150 }))
    expect(floorHeight(second, 200, 150, on, 0)).toBe(3)
    expect(floorHeight(second, 200, 150, [], 0)).toBe(2.7)
  })
})

describe('terrain', () => {
  it('slopes between points on the ground, ignoring upstairs and pits', () => {
    const points = []
    for (let x = 0; x <= 200; x += 10) for (let z = 0; z <= 100; z += 10) points.push({ x, y: x / 10, z })
    const odd = [
      { x: 100, y: 30, z: 51 },
      { x: 60, y: -20, z: 51 }
    ]
    const t = buildTerrain(
      [...points, ...odd],
      [
        [200, 0],
        [0, 100]
      ]
    )
    expect(heightAt(t, 100, 50)).toBeCloseTo(10, 0)
    expect(heightAt(t, 60, 50)).toBeCloseTo(6, 0)
    expect(heightAt(t, 180, 50)).toBeGreaterThan(heightAt(t, 20, 50) + 10)
    // Off the map: its edge.
    expect(heightAt(t, 999, 50)).toBeCloseTo(heightAt(t, 200, 50), 0)
  })
})

describe('cheapestPath', () => {
  // 5 × 5 with a wall across the middle row, open at its right end.
  const cost = new Float32Array(25).fill(1)
  for (let c = 0; c < 4; c++) cost[10 + c] = 1000
  const grid = { cols: 5, rows: 5, cost }

  it('goes round what’s hard to cross', () => {
    const path = cheapestPath(grid, 0, new Set([20]))!
    expect(path[0]).toBe(0)
    expect(path.at(-1)).toBe(20)
    expect(path).toContain(14)
    expect(path.some((i) => cost[i] > 1)).toBe(false)
  })

  it('picks the goal that’s cheapest to reach, and goes through when there’s no way round', () => {
    expect(cheapestPath(grid, 0, new Set([20, 9]))!.at(-1)).toBe(9)
    const walled = { ...grid, cost: cost.slice().fill(1000, 10, 15) }
    expect(cheapestPath(walled, 0, new Set([20]))!.at(-1)).toBe(20)
    expect(cheapestPath(grid, 0, new Set())).toBeNull()
  })
})
