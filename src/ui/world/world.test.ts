// The coast world is pure Three.js construction (no renderer), so its contract
// is testable headlessly: anchors for every official location and legacy
// structure, a compact draw-call budget, and rust that follows each
// structure's level (the sim/graphics boundary).
import { describe, expect, it } from 'vitest'
import { investigations } from '../../content/investigations'
import { retiredTownRoutes } from '../../content/investigations'
import type { TownStructureId } from '../../content/types'
import { buildCoastWorld } from './world'
import { heightAt, SEA_LEVEL } from './terrain'
import { SITES } from './places'
import { LOCATION_ANCHORS } from './geo'

const STRUCTURES = Object.keys(retiredTownRoutes) as TownStructureId[]
const allAt = (level: number) => Object.fromEntries(STRUCTURES.map((id) => [id, level])) as Record<TownStructureId, number>

describe('buildCoastWorld', () => {
  it('anchors all six official locations and every legacy town structure', () => {
    const world = buildCoastWorld()
    expect([...world.locations.keys()].sort()).toEqual(investigations.map((i) => i.locationId).sort())
    expect([...world.structures.keys()].sort()).toEqual([...STRUCTURES].sort())
    world.dispose()
  })

  it('pins each location where the illustrated map pins it', () => {
    const world = buildCoastWorld()
    for (const [id, a] of Object.entries(LOCATION_ANCHORS)) {
      const p = world.locations.get(id as keyof typeof LOCATION_ANCHORS)!
      expect([p.x, p.z], id).toEqual([a.x, a.z])
    }
    world.dispose()
  })

  it('stands every official location on dry land, above its building', () => {
    const world = buildCoastWorld()
    for (const [id, site] of Object.entries(SITES)) {
      expect(heightAt(site.x, site.z), id).toBeGreaterThan(SEA_LEVEL)
      const anchor = world.locations.get(id as keyof typeof SITES)!
      expect(anchor.y, id).toBeGreaterThan(heightAt(anchor.x, anchor.z) + 8)
    }
    world.dispose()
  })

  it('stays compact: few draw calls, shared materials, instanced vegetation', () => {
    const world = buildCoastWorld()
    expect(world.stats.meshes).toBeLessThanOrEqual(40)
    expect(world.stats.geometries).toBeLessThanOrEqual(32)
    expect(world.stats.materials).toBeLessThanOrEqual(12)
    expect(world.stats.instances).toBeGreaterThan(150)
    expect(world.stats.triangles).toBeLessThan(400_000)
    world.dispose()
  })

  it('draws rust on the unsolved places and none on a restored one', () => {
    const worn = buildCoastWorld({ levels: allAt(0.85) })
    const restored = buildCoastWorld({ levels: { ...allAt(0.85), shipyard: 0 } })
    expect(worn.stats.rustByStructure.shipyard).toBeGreaterThan(0)
    expect(restored.stats.rustByStructure.shipyard ?? 0).toBe(0)
    expect(restored.stats.rustByStructure.bridge).toBe(worn.stats.rustByStructure.bridge)
    worn.dispose()
    restored.dispose()
  })

  it('shrinks rust as a place’s level falls', () => {
    const worn = buildCoastWorld({ levels: allAt(0.85) })
    const eased = buildCoastWorld({ levels: allAt(0.3) })
    expect(eased.stats.rustArea).toBeLessThan(worn.stats.rustArea)
    worn.dispose()
    eased.dispose()
  })

  it('cuts a disc for the landing diorama without losing the places inside it', () => {
    const world = buildCoastWorld({ clip: { x: 140, z: 118, r: 175 }, lite: true })
    expect(world.locations.size).toBe(6)
    expect(world.stats.meshes).toBeLessThanOrEqual(40)
    world.dispose()
  })

  it('floats boats and disposes cleanly', () => {
    const world = buildCoastWorld()
    expect(world.floaters.length).toBeGreaterThan(0)
    expect(() => world.dispose()).not.toThrow()
  })

  it('builds quickly enough to open on a school laptop', () => {
    const t0 = performance.now()
    const world = buildCoastWorld()
    const ms = performance.now() - t0
    console.info(`coast world: ${ms.toFixed(0)} ms, ${world.stats.triangles} triangles, ${world.stats.meshes} meshes, ${world.stats.instances} instances`)
    expect(ms).toBeLessThan(3000)
    world.dispose()
  })
})

describe('buildExpeditionRoute (V3.2)', () => {
  it('adds one light mesh per leg, outside the merged world, and swaps only material and prebuilt shape', async () => {
    const { buildExpeditionRoute, dashPieces } = await import('./routeMesh')
    const world = buildCoastWorld()
    const route = buildExpeditionRoute()
    const meshes = route.group.children as import('three').Mesh[]
    expect(meshes).toHaveLength(5)
    expect(route.stats).toEqual({ meshes: 5, geometries: 5, materials: 2 })
    // Still inside the town's draw-call and resource budget with the route added.
    expect(world.stats.meshes + route.stats.meshes).toBeLessThanOrEqual(40)
    expect(world.stats.geometries + route.stats.geometries).toBeLessThanOrEqual(32)
    expect(world.stats.materials + route.stats.materials).toBeLessThanOrEqual(12)
    const before = meshes.map((m) => [m.geometry, m.material])
    route.setWalked([true, false, false, false, false])
    expect(meshes[0]!.material).not.toBe(before[0]![1])
    expect(meshes[0]!.geometry).not.toBe(before[0]![0])
    expect(meshes[1]!.material).toBe(before[1]![1])
    route.setWalked([false, false, false, false, false])
    expect(meshes[0]!.material).toBe(before[0]![1])
    expect(meshes[0]!.geometry).toBe(before[0]![0])
    // Walked and ahead legs differ in shape: an ahead leg is many short dashes.
    const solidVerts = (() => {
      route.setWalked([true, true, true, true, true])
      return meshes[0]!.geometry.getAttribute('position').count
    })()
    route.setWalked([false, false, false, false, false])
    expect(meshes[0]!.geometry.getAttribute('position').count).not.toBe(solidVerts)
    expect(dashPieces([[0, 0], [20, 0]], 3, 2).length).toBe(4)
    route.dispose()
    world.dispose()
  })
})

describe('the route is visible from above', () => {
  it('draws on both sides, since ribbons wind their faces downward', async () => {
    const THREE = await import('three')
    const { buildExpeditionRoute } = await import('./routeMesh')
    const route = buildExpeditionRoute()
    for (const m of route.group.children as import('three').Mesh[]) expect((m.material as import('three').Material).side).toBe(THREE.DoubleSide)
    route.setWalked([true, true, true, true, true])
    for (const m of route.group.children as import('three').Mesh[]) expect((m.material as import('three').Material).side).toBe(THREE.DoubleSide)
    route.dispose()
  })
})
