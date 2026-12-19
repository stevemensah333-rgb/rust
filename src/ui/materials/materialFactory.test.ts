// The factory in a headless (canvas-less) environment: colours/roughness still come
// from the named params, materials are cached per state, and vertex tinting (the
// Lite path) needs no canvas at all. In a browser the same calls add canvas masks.
import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createSurfaceMaterial, createVertexTintedMaterial, disposeSurfaceMaterials, tintedPlateGeometry } from './materialFactory'
import { surfaceParams } from './surfaceState'

afterEach(() => disposeSurfaceMaterials())

describe('createSurfaceMaterial', () => {
  it('carries the named params (colour, roughness, metalness)', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0.7 })
    const m = createSurfaceMaterial(p)
    expect(m.roughness).toBeCloseTo(p.roughness)
    expect(m.metalness).toBeCloseTo(p.metalness)
    // No canvas in node: plain material in the base/film colour, flagged as such.
    expect(m.userData.hasMask).toBe(false)
    expect('#' + m.color.getHexString()).toBe(p.base)
  })

  it('caches by state: same input, same instance; new coverage, new material', () => {
    const a = createSurfaceMaterial(surfaceParams({ kind: 'metal', metal: 'Cu', coverage: 0.5 }))
    const b = createSurfaceMaterial(surfaceParams({ kind: 'metal', metal: 'Cu', coverage: 0.5 }))
    const c = createSurfaceMaterial(surfaceParams({ kind: 'metal', metal: 'Cu', coverage: 0.9 }))
    expect(b).toBe(a)
    expect(c).not.toBe(a)
  })

  it('returns translucent media for glass and electrolyte', () => {
    const glass = createSurfaceMaterial(surfaceParams({ kind: 'glass' }))
    expect(glass.transparent).toBe(true)
    expect(glass.opacity).toBeLessThan(0.5)
    const liquid = createSurfaceMaterial(surfaceParams({ kind: 'electrolyte', fill: 0.7 }))
    expect(liquid.transparent).toBe(true)
    expect(liquid.opacity).toBeGreaterThan(0.8)
  })

  it('dispose clears the cache and rebuilding works', () => {
    const a = createSurfaceMaterial(surfaceParams({ kind: 'metal', metal: 'Al', coverage: 0.4 }))
    disposeSurfaceMaterials()
    const b = createSurfaceMaterial(surfaceParams({ kind: 'metal', metal: 'Al', coverage: 0.4 }))
    expect(b).not.toBe(a)
  })
})

describe('vertex tinting (Lite path)', () => {
  const near = (c: THREE.Color, hex: string, eps = 2 / 255) => {
    const t = new THREE.Color(hex)
    return Math.abs(c.r - t.r) < eps && Math.abs(c.g - t.g) < eps && Math.abs(c.b - t.b) < eps
  }
  const countNear = (geo: THREE.BufferGeometry, hex: string) => {
    const colors = geo.getAttribute('color')
    const col = new THREE.Color()
    let n = 0
    for (let i = 0; i < colors.count; i++) {
      col.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i))
      if (near(col, hex, 0.02)) n++
    }
    return n
  }

  it('clean steel is uniformly the base colour', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0 })
    const geo = tintedPlateGeometry(10, 12, 1, 6, p)
    expect(countNear(geo, p.base)).toBe(geo.getAttribute('color').count)
    expect(createVertexTintedMaterial(p).vertexColors).toBe(true)
  })

  it('advanced steel is mostly patch colour with some pits', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 1 })
    const geo = tintedPlateGeometry(10, 12, 1, 8, p)
    const total = geo.getAttribute('color').count
    expect(countNear(geo, p.patch)).toBeGreaterThan(total * 0.4)
    // Pits tint 75% toward the pit colour: count vertices closer to pit than patch.
    const colors = geo.getAttribute('color')
    const col = new THREE.Color()
    const pitC = new THREE.Color(p.pit)
    const patchC = new THREE.Color(p.patch)
    let pits = 0
    const dist = (a: THREE.Color, b: THREE.Color) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2
    for (let i = 0; i < colors.count; i++) {
      col.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i))
      if (dist(col, pitC) < dist(col, patchC)) pits++
    }
    expect(pits).toBeGreaterThan(0)
  })

  it('film breaks reveal substrate colours', () => {
    const p = surfaceParams({
      kind: 'coated',
      coating: { kind: 'paint', scratch: { widthMm: 3, areaFraction: 0.9 } },
      coverage: 0.2,
    })
    const geo = tintedPlateGeometry(10, 12, 1, 8, p)
    expect(countNear(geo, p.substrate)).toBeGreaterThan(geo.getAttribute('color').count * 0.3)
  })
})
