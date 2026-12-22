// The diorama builder is pure Three.js construction (no renderer), so its contract is
// testable headlessly: anchors come from the town spec, the mesh count stays compact,
// and rust patches follow the StructureView level — the sim/graphics boundary.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { town } from '../../content/town'
import { structureViews, type StructureView } from '../../town/townState'
import { buildDiorama } from './dioramaBuild'

function rustMeshes(scene: THREE.Scene): THREE.Mesh[] {
  const found: THREE.Mesh[] = []
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.baseScale) found.push(o)
  })
  return found
}

describe('buildDiorama', () => {
  it('places one anchor per structure, from the town tiles', () => {
    const build = buildDiorama(structureViews(town, []))
    expect([...build.anchors.keys()].sort()).toEqual(town.structures.map((s) => s.id).sort())
    build.dispose()
  })

  it('stays compact: shared geometries and cached materials for the whole town', () => {
    const build = buildDiorama(structureViews(town, []))
    expect(build.stats.geometries).toBeLessThanOrEqual(8)
    expect(build.stats.materials).toBeLessThanOrEqual(48)
    expect(build.stats.meshes).toBeGreaterThan(80)
    expect(build.stats.rustPatches).toBeGreaterThan(5)
    build.dispose()
  })

  it('hides a solved place’s rust while unsolved places stay rusty', () => {
    const views = structureViews(town, [])
    const solved: StructureView[] = views.map((v) =>
      v.structure.id === 'shipyard' ? { ...v, level: 0, status: 'solved' } : v,
    )
    const unsolved = buildDiorama(views)
    const restored = buildDiorama(solved)
    const visibleUnsolved = rustMeshes(unsolved.scene).filter((m) => m.visible).length
    const visibleRestored = rustMeshes(restored.scene).filter((m) => m.visible).length
    expect(visibleUnsolved).toBeGreaterThan(0)
    expect(visibleRestored).toBeLessThan(visibleUnsolved)
    unsolved.dispose()
    restored.dispose()
  })

  it('shrinks rust patches as a place’s level falls', () => {
    const views = structureViews(town, [])
    const worn = buildDiorama(views)
    const eased: StructureView[] = views.map((v) => ({ ...v, level: 0.3 }))
    const faint = buildDiorama(eased)
    const maxScale = (scene: THREE.Scene) => Math.max(...rustMeshes(scene).map((m) => m.scale.x))
    expect(maxScale(faint.scene)).toBeLessThan(maxScale(worn.scene))
    worn.dispose()
    faint.dispose()
  })

  it('floats the spec’s canoes and disposes cleanly', () => {
    const build = buildDiorama(structureViews(town, []))
    expect(build.floaters.length).toBeGreaterThan(0)
    expect(() => build.dispose()).not.toThrow()
  })
})
