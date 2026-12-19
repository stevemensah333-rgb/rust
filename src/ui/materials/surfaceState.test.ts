// The surface library's domain contract: named inputs (coverage, coating scratch)
// drive deterministic params, each reaction keeps its own colours (orange is iron
// oxide only), and the seeded pattern scales with coverage — never with time.
import { describe, expect, it } from 'vitest'
import { strings } from '../../content/strings'
import { patternBlobs, stageFor, surfaceParams } from './surfaceState'

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

describe('stageFor', () => {
  it('buckets coverage into clean/early/moderate/advanced', () => {
    expect(stageFor(0)).toBe('clean')
    expect(stageFor(0.2)).toBe('early')
    expect(stageFor(0.5)).toBe('moderate')
    expect(stageFor(0.9)).toBe('advanced')
  })
})

describe('metal reactions keep their own colours', () => {
  it('iron oxide uses the rust ramp, with pits then flakes as coverage grows', () => {
    const clean = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0 })
    expect(clean.patch).toBe('#c8632a')
    expect(clean.pitDensity).toBe(0)
    expect(clean.flake).toBe(0)
    const mid = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0.5 })
    expect(mid.pitDensity).toBeGreaterThan(0)
    expect(mid.flake).toBe(0)
    expect(mid.label).toBe(strings.materials.labels.steelModerate)
    const heavy = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0.95 })
    expect(heavy.flake).toBeGreaterThan(0.5)
    expect(heavy.label).toBe(strings.materials.labels.steelAdvanced)
    expect(heavy.roughness).toBeGreaterThan(clean.roughness)
  })

  it('aluminium dulls to a near-white veil — never orange', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Al', coverage: 0.9 })
    const [r, g, b] = rgb(p.patch)
    expect(r).toBeGreaterThan(200)
    expect(g).toBeGreaterThan(200)
    expect(b).toBeGreaterThan(200)
    expect(p.label).toBe(strings.materials.labels.aluminiumAdvanced)
  })

  it('silver tarnish is dark grey, not rust coloured', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Ag', coverage: 0.9 })
    for (const ch of rgb(p.patch)) expect(ch).toBeLessThan(110)
    expect(p.label).toBe(strings.materials.labels.silverAdvanced)
  })

  it('zinc blooms pale grey-white', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Zn', coverage: 0.8 })
    const [r, g, b] = rgb(p.patch)
    expect(r).toBeGreaterThan(190)
    expect(Math.abs(r - g)).toBeLessThan(20)
    expect(Math.abs(g - b)).toBeLessThan(20)
  })

  it('copper darkens toward brown-mauve', () => {
    const p = surfaceParams({ kind: 'metal', metal: 'Cu', coverage: 0.9 })
    expect(p.patch).toBe('#8c4a58')
    expect(p.label).toBe(strings.materials.labels.copperAdvanced)
  })
})

describe('deposits and coatings', () => {
  it('copper deposit stays metallic copper over steel', () => {
    const p = surfaceParams({ kind: 'deposit', depositMetal: 'Cu', onMetal: 'Fe', coverage: 0.8 })
    expect(p.base).toBe('#8fa3b0')
    expect(p.patch).toBe('#c8838d')
    expect(p.metalness).toBeGreaterThan(0.7)
    expect(p.pitDensity).toBe(0)
    expect(p.label).toBe(strings.materials.labels.copperDepositAdvanced)
  })

  it('polymer film coverage comes from the scratch area fraction', () => {
    const intact = surfaceParams({ kind: 'coated', coating: { kind: 'paint', scratch: null }, coverage: 0.8 })
    expect(intact.film).toBe('#6a4fa3')
    expect(intact.filmCoverage).toBe(1)
    expect(intact.label).toBe(strings.materials.labels.polymerIntact)
    const worn = surfaceParams({
      kind: 'coated',
      coating: { kind: 'paint', scratch: { widthMm: 3, areaFraction: 0.4 } },
      coverage: 0.6,
    })
    expect(worn.filmCoverage).toBeCloseTo(0.6)
    expect(worn.patch).toBe('#c8632a') // rust only where the film is broken
    expect(worn.label).toBe(strings.materials.labels.polymerWorn)
  })

  it('zinc coating depletes to bloom, then rusting steel', () => {
    const worn = surfaceParams({
      kind: 'coated',
      coating: { kind: 'zinc', scratch: { widthMm: 4, areaFraction: 0.5 } },
      coverage: 0.7,
    })
    expect(worn.patch).toBe('#d9e0e3')
    expect(worn.pit).toBe('#c8632a')
    expect(worn.label).toBe(strings.materials.labels.zincCoatingWorn)
  })

  it('glass and electrolyte are transparent media', () => {
    const glass = surfaceParams({ kind: 'glass' })
    expect(glass.transparent).toBe(true)
    expect(glass.opacity).toBeLessThan(0.5)
    const liquid = surfaceParams({ kind: 'electrolyte', fill: 0.8 })
    expect(liquid.transparent).toBe(true)
    expect(liquid.coverage).toBe(0.8)
  })
})

describe('determinism and pattern', () => {
  it('same input, same params, always', () => {
    const a = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0.62 })
    const b = surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0.62 })
    expect(a).toEqual(b)
    expect(patternBlobs(a)).toEqual(patternBlobs(b))
  })

  it('pattern density follows coverage, holes follow film loss', () => {
    const clean = patternBlobs(surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 0 }))
    expect(clean.patches).toHaveLength(0)
    const heavy = patternBlobs(surfaceParams({ kind: 'metal', metal: 'Fe', coverage: 1 }))
    expect(heavy.patches.length).toBeGreaterThan(30)
    expect(heavy.pits.length).toBeGreaterThan(30)
    const coated = patternBlobs(
      surfaceParams({ kind: 'coated', coating: { kind: 'paint', scratch: { widthMm: 2, areaFraction: 0.5 } }, coverage: 0.5 }),
    )
    expect(coated.holes).toHaveLength(15)
    const intact = patternBlobs(surfaceParams({ kind: 'coated', coating: { kind: 'paint', scratch: null }, coverage: 0.5 }))
    expect(intact.holes).toHaveLength(0)
  })
})
