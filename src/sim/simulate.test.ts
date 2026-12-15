import { describe, expect, it } from 'vitest'
import { zincCoatingLifeYears } from './coatings'
import { anodeLifeYears } from './protection'
import { type Scenario, corrosionLevel, simulateSteel } from './simulate'

const sea = { kind: 'seawater', temperatureC: 25 } as const
const fresh = { kind: 'freshWater', temperatureC: 25 } as const
const cut = { widthMm: 1, areaFraction: 0.01 }
const zincAnodes = { kind: 'sacrificial', metal: 'Zn', count: 2, massKg: 5 } as const

const scenario = (over: Partial<Scenario>): Scenario => ({
  environment: sea,
  coating: { kind: 'none' },
  protection: { kind: 'none' },
  steelAreaM2: 10,
  ...over,
})

describe('fast-forward (spec §4/§6: turn the dial; the structure survives or it does not)', () => {
  it('bare steel in 25 °C seawater loses 425 µm in 10 years', () => {
    expect(simulateSteel(scenario({}), 10).lossUm).toBeCloseTo(425, 8)
  })

  it('loses nothing at year 0', () => {
    expect(simulateSteel(scenario({}), 0)).toEqual({ lossUm: 0, coatingGoneAtYears: null, anodesUsedUpAtYears: null })
  })

  it('zinc protects the scratch until the zinc is gone, then the steel rusts', () => {
    const s = scenario({ coating: { kind: 'zinc', scratch: cut } })
    const life = zincCoatingLifeYears({ kind: 'zinc', scratch: cut }, sea)
    expect(simulateSteel(s, life * 0.99).lossUm).toBe(0)
    const out = simulateSteel(s, 30)
    expect(out.coatingGoneAtYears).toBeCloseTo(life, 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (30 - life), 8)
  })

  it('reports no coating end if the zinc outlasts the fast-forward', () => {
    expect(simulateSteel(scenario({ coating: { kind: 'zinc', scratch: cut } }), 5).coatingGoneAtYears).toBeNull()
  })

  it('a tinned, scratched pier rail rusts faster than a bare one over 30 years', () => {
    const tin = simulateSteel(scenario({ coating: { kind: 'tin', scratch: cut } }), 30).lossUm
    const bare = simulateSteel(scenario({}), 30).lossUm
    expect(tin).toBeGreaterThan(bare)
  })

  it('sacrificial anodes keep bare steel at 0 until they are used up, then it rusts', () => {
    const s = scenario({ protection: zincAnodes })
    const life = anodeLifeYears(zincAnodes, 10)
    expect(simulateSteel(s, life * 0.99).lossUm).toBe(0)
    const out = simulateSteel(s, 10)
    expect(out.anodesUsedUpAtYears).toBeCloseTo(life, 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (10 - life), 8)
  })

  it('aluminium anodes protect nothing in fresh water', () => {
    const al = { kind: 'sacrificial', metal: 'Al', count: 2, massKg: 5 } as const
    const withAl = simulateSteel(scenario({ environment: fresh, protection: al }), 20).lossUm
    const without = simulateSteel(scenario({ environment: fresh }), 20).lossUm
    expect(withAl).toBeCloseTo(without, 10)
  })

  it('impressed current protects for the full 50 years and never runs out', () => {
    const out = simulateSteel(scenario({ protection: { kind: 'impressed', currentA: 1 } }), 50)
    expect(out.lossUm).toBe(0)
    expect(out.anodesUsedUpAtYears).toBeNull()
  })

  it('half the needed current halves the loss', () => {
    const half = simulateSteel(scenario({ protection: { kind: 'impressed', currentA: 0.5 } }), 10).lossUm
    expect(half).toBeCloseTo(425 / 2, 8)
  })

  it('loss never decreases and has no jump at a break point', () => {
    // Two break points: zinc coating used up, and anodes used up.
    const s = scenario({ coating: { kind: 'zinc', scratch: { widthMm: 10, areaFraction: 0.01 } }, protection: zincAnodes })
    let previous = 0
    for (let i = 0; i <= 500; i++) {
      const loss = simulateSteel(s, i / 10).lossUm
      expect(loss).toBeGreaterThanOrEqual(previous)
      previous = loss
    }
    const out = simulateSteel(s, 50)
    const eps = 1e-6
    for (const t of [out.coatingGoneAtYears, out.anodesUsedUpAtYears]) {
      expect(t).not.toBeNull()
      const jump = simulateSteel(s, t! + eps).lossUm - simulateSteel(s, t! - eps).lossUm
      expect(jump).toBeLessThan(42.5 * 2 * eps + 1e-9)
    }
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s years', (years) => {
    expect(() => simulateSteel(scenario({}), years)).toThrow(RangeError)
  })
})

describe('coatings and cathodic protection together (real pipelines are coated and protected)', () => {
  it('a painted pipe with a 0.1% scratch makes the same anodes last 1000 times longer', () => {
    const bareLife = anodeLifeYears(zincAnodes, 10)
    const painted = simulateSteel(
      scenario({ coating: { kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } }, protection: zincAnodes }),
      50,
    )
    expect(bareLife * 1000).toBeGreaterThan(50)
    expect(painted.anodesUsedUpAtYears).toBeNull()
    expect(painted.lossUm).toBe(0)
  })

  it('unscratched zinc plus anodes: the anodes are not used until the zinc is gone', () => {
    const out = simulateSteel(scenario({ coating: { kind: 'zinc', scratch: null }, protection: zincAnodes }), 50)
    const zincLife = zincCoatingLifeYears({ kind: 'zinc', scratch: null }, sea)
    expect(out.coatingGoneAtYears).toBeCloseTo(zincLife, 10)
    expect(out.anodesUsedUpAtYears).toBeCloseTo(zincLife + anodeLifeYears(zincAnodes, 10), 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (50 - out.anodesUsedUpAtYears!), 8)
  })

  it('a small impressed current fully protects a well-painted structure it could not protect bare', () => {
    const current = { kind: 'impressed', currentA: 0.01 } as const
    const painted = scenario({
      steelAreaM2: 100,
      coating: { kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } },
      protection: current,
    })
    expect(simulateSteel(painted, 50).lossUm).toBeCloseTo(0, 9)
    expect(simulateSteel(scenario({ steelAreaM2: 100, protection: current }), 1).lossUm).toBeCloseTo(42.5 * 0.999, 8)
  })

  it.each([0, -1, Number.NaN])('rejects a structure of %s m²', (steelAreaM2) => {
    expect(() => simulateSteel(scenario({ steelAreaM2 }), 1)).toThrow(RangeError)
  })
})

describe('corrosion level (spec §9: each structure has a level from 0 to 1)', () => {
  it('is loss over allowance, clamped to 0–1', () => {
    expect(corrosionLevel(0, 100)).toBe(0)
    expect(corrosionLevel(50, 100)).toBe(0.5)
    expect(corrosionLevel(500, 100)).toBe(1)
  })

  it.each([0, -5, Number.NaN])('rejects allowance %s', (allowance) => {
    expect(() => corrosionLevel(10, allowance)).toThrow(RangeError)
  })
})
