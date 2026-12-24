// The coast world is pure Three.js construction (no renderer), so its contract
// is testable headlessly: anchors for every official location and legacy
// structure, a compact draw-call budget, and rust that follows each
// structure's level (the sim/graphics boundary).
import { describe, expect, it } from 'vitest'
import { investigations } from '../../content/investigations'
import { retiredTownRoutes } from '../../content/investigations'
import type { TownStructureId } from '../../content/types'
import { buildCoastWorld, restorationLevels, type CoastWorld } from './world'
import { COLORS, RUST } from './palette'
import { PALETTE } from '../../styles/palette'
import { DEFAULT_TOWN_VISUAL } from '../../town/restoration'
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

describe('visual town restoration (V3.2 Task 8)', () => {
  const base = DEFAULT_TOWN_VISUAL
  const PIER_PILES = 12

  it('the default town has a rusty pier and no anode, display or stall (the old always-drawn glint is gone)', () => {
    const world = buildCoastWorld()
    expect(world.stats.restoration).toEqual({})
    expect(world.stats.rustByStructure.pier).toBeGreaterThan(0)
    world.dispose()
  })

  it('draws each pier look in the same meshes, materials and budget', () => {
    const corroded = buildCoastWorld({ town: base })
    const looks = (['painted', 'galvanised', 'anode'] as const).map((pier) => [pier, buildCoastWorld({ town: { ...base, pier } })] as const)
    for (const [pier, w] of looks) {
      expect(w.stats.meshes, pier).toBe(corroded.stats.meshes)
      expect(w.stats.materials, pier).toBe(corroded.stats.materials)
      expect(w.stats.geometries, pier).toBe(corroded.stats.geometries)
    }
    const [painted, galvanised, anode] = looks.map(([, w]) => w) as [CoastWorld, CoastWorld, CoastWorld]
    // Painted and galvanised legs: cleaned or new, so no old rust on the legs.
    expect(painted.stats.restoration).toEqual({ 'pier-paint': PIER_PILES })
    expect(painted.stats.rustByStructure.pier ?? 0).toBe(0)
    expect(galvanised.stats.restoration).toEqual({ 'pier-zinc-coat': PIER_PILES })
    expect(galvanised.stats.rustByStructure.pier ?? 0).toBe(0)
    // Zinc anodes under the water: the splash-zone rust stays.
    expect(anode.stats.restoration).toEqual({ 'pier-anode': PIER_PILES })
    expect(anode.stats.rustByStructure.pier).toBe(corroded.stats.rustByStructure.pier)
    expect(anode.stats.triangles).toBeGreaterThan(corroded.stats.triangles)
    // Rust elsewhere never follows the pier.
    for (const w of [painted, galvanised, anode]) expect(w.stats.rustByStructure.bridge).toBe(corroded.stats.rustByStructure.bridge)
    for (const w of [corroded, painted, galvanised, anode]) w.dispose()
  })

  it('draws the shipyard anode only when the state says so, and its rust stays', () => {
    const off = buildCoastWorld({ town: base })
    const on = buildCoastWorld({ town: { ...base, shipyardAnode: true } })
    expect(off.stats.restoration['shipyard-anode'] ?? 0).toBe(0)
    expect(on.stats.restoration).toEqual({ 'shipyard-anode': 2 })
    expect(on.stats.rustByStructure.shipyard).toBe(off.stats.rustByStructure.shipyard)
    expect(on.stats.meshes).toBe(off.stats.meshes)
    off.dispose()
    on.dispose()
  })

  it('adds the workshop display and the market stall, and everything at once stays in budget', () => {
    const all = buildCoastWorld({ town: { pier: 'anode', pierPlanUnknown: false, shipyardAnode: true, workshopSamples: true, marketCoatingStall: true } })
    expect(all.stats.restoration).toEqual({ 'pier-anode': PIER_PILES, 'shipyard-anode': 2, 'workshop-display': 1, 'market-stall': 1 })
    expect(all.stats.meshes).toBeLessThanOrEqual(40)
    expect(all.stats.geometries).toBeLessThanOrEqual(32)
    expect(all.stats.materials).toBeLessThanOrEqual(12)
    expect(all.stats.triangles).toBeLessThan(400_000)
    all.dispose()
  })

  it('uses design tokens for the variants, and rust tones only for rust', () => {
    expect(COLORS.coatPaint).toBe(PALETTE.find((p) => p.token === 'ocean')!.hex)
    expect(COLORS.galvanized).toBe(PALETTE.find((p) => p.token === 'galvanized')!.hex)
    expect(COLORS.zincSpark).toBe(PALETTE.find((p) => p.token === 'zinc-spark')!.hex)
    for (const c of [COLORS.coatPaint, COLORS.galvanized, COLORS.zincSpark]) expect(RUST).not.toContain(c)
  })

  it('explicit rust levels still win over the look', () => {
    expect(restorationLevels({ ...base, pier: 'painted' })).toEqual({ pier: 0 })
    expect(restorationLevels({ ...base, pier: 'anode' })).toEqual({})
    const w = buildCoastWorld({ town: { ...base, pier: 'painted' }, levels: { pier: 0.85 } })
    expect(w.stats.rustByStructure.pier).toBeGreaterThan(0)
    w.dispose()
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

describe('roads, surf and the route are visible from above', () => {
  it('winds every ribbon face upward, so single-sided roads and surf are drawn from above', async () => {
    const THREE = await import('three')
    const { ribbonGeometry } = await import('./terrain')
    // Paths in four directions and a bend: every triangle faces up.
    const paths: [number, number][][] = [[[0, 0], [20, 0]], [[20, 0], [0, 0]], [[0, 0], [0, 20]], [[0, 20], [0, 0]], [[0, 0], [10, 5], [20, 0], [25, 10]]]
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    for (const path of paths) {
      const g = ribbonGeometry(path, 2, 0.1, false, 2)
      const p = g.getAttribute('position')
      for (let f = 0; f < p.count; f += 3) {
        a.fromBufferAttribute(p, f)
        b.fromBufferAttribute(p, f + 1)
        c.fromBufferAttribute(p, f + 2)
        const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a))
        expect(n.y, JSON.stringify(path)).toBeGreaterThan(0)
      }
      g.dispose()
    }
    // The world's roads and surf use single-sided materials, so this is what makes them show.
    const world = buildCoastWorld()
    for (const name of ['roads', 'surf']) {
      const mesh = world.root.getObjectByName(name) as import('three').Mesh
      expect((mesh.material as import('three').Material).side, name).toBe(THREE.FrontSide)
    }
    world.dispose()
  })

  it('draws the route on both sides as a safeguard', async () => {
    const THREE = await import('three')
    const { buildExpeditionRoute } = await import('./routeMesh')
    const route = buildExpeditionRoute()
    for (const m of route.group.children as import('three').Mesh[]) expect((m.material as import('three').Material).side).toBe(THREE.DoubleSide)
    route.setWalked([true, true, true, true, true])
    for (const m of route.group.children as import('three').Mesh[]) expect((m.material as import('three').Material).side).toBe(THREE.DoubleSide)
    route.dispose()
  })
})
