import { describe, expect, it } from 'vitest'
import { type Coating, exposedSteelRate, exposedSteelShare, zincCoatingLifeYears } from './coatings'
import { selfCorrosionRate } from './environment'

const sea = { kind: 'seawater', temperatureC: 25 } as const
const fresh = { kind: 'freshWater', temperatureC: 25 } as const
const dry = { kind: 'dryAir', temperatureC: 25 } as const
const scratch = (widthMm: number, areaFraction = 0.01) => ({ widthMm, areaFraction })

describe('coatings (spec §6: coatings reduce exposed area; a scratch exposes the base metal)', () => {
  it('bare steel corrodes at the bare rate', () => {
    expect(exposedSteelRate({ kind: 'none' }, sea)).toBeCloseTo(42.5, 10)
  })

  it('an unscratched coating exposes no steel', () => {
    for (const kind of ['paint', 'zinc', 'tin'] as const) {
      expect(exposedSteelRate({ kind, scratch: null }, sea)).toBe(0)
    }
  })

  it('a scratch in paint exposes bare steel at the bare rate', () => {
    expect(exposedSteelRate({ kind: 'paint', scratch: scratch(3) }, sea)).toBeCloseTo(42.5, 10)
  })
})

describe('zinc coating (spec §6: galvanizing still protects a scratch)', () => {
  it('protects a 1 mm scratch completely in seawater', () => {
    expect(exposedSteelRate({ kind: 'zinc', scratch: scratch(1) }, sea)).toBe(0)
  })

  it('protects a 2 mm scratch in fresh water, but only half of a 10 mm scratch in seawater', () => {
    expect(exposedSteelRate({ kind: 'zinc', scratch: scratch(2) }, fresh)).toBe(0)
    expect(exposedSteelRate({ kind: 'zinc', scratch: scratch(10) }, sea)).toBeCloseTo(42.5 * 0.5, 10)
  })

  it('gives no galvanic protection in dry air, where there is no electrolyte (like tin)', () => {
    expect(exposedSteelRate({ kind: 'zinc', scratch: scratch(1) }, dry)).toBeCloseTo(selfCorrosionRate('Fe', dry), 10)
  })

  it('lasts 100 / 4.25 years unscratched in 25 °C seawater', () => {
    expect(zincCoatingLifeYears({ kind: 'zinc', scratch: null }, sea)).toBeCloseTo(100 / 4.25, 10)
  })

  it('is used up faster in seawater than in fresh water', () => {
    const coat = { kind: 'zinc', scratch: null } as const
    expect(zincCoatingLifeYears(coat, sea)).toBeLessThan(zincCoatingLifeYears(coat, fresh))
  })

  it('is used up faster when scratched, because it is protecting the steel', () => {
    expect(zincCoatingLifeYears({ kind: 'zinc', scratch: scratch(1) }, sea)).toBeLessThan(
      zincCoatingLifeYears({ kind: 'zinc', scratch: null }, sea),
    )
  })
})

describe('tin coating (spec §6: tin makes iron at a scratch corrode faster)', () => {
  it('makes a scratch corrode faster than bare steel in seawater', () => {
    const rate = exposedSteelRate({ kind: 'tin', scratch: scratch(1, 0.01) }, sea)
    expect(rate).toBeCloseTo(42.5 * (1 + Math.sqrt(99)), 6) // ≈ 465.4 µm/y
    expect(rate).toBeGreaterThan(selfCorrosionRate('Fe', sea))
  })

  it('gets worse the smaller the scratch (small anode, large cathode)', () => {
    const small = exposedSteelRate({ kind: 'tin', scratch: scratch(1, 0.001) }, sea)
    const large = exposedSteelRate({ kind: 'tin', scratch: scratch(1, 0.1) }, sea)
    expect(small).toBeGreaterThan(large)
  })

  it('adds no extra attack in dry air, where there is no electrolyte', () => {
    expect(exposedSteelRate({ kind: 'tin', scratch: scratch(1) }, dry)).toBeCloseTo(selfCorrosionRate('Fe', dry), 10)
  })
})

describe('the teaching contrast', () => {
  it('the same scratch: tin is worse than bare, bare is worse than zinc', () => {
    const cut = scratch(1, 0.01)
    const tin = exposedSteelRate({ kind: 'tin', scratch: cut }, sea)
    const bare = exposedSteelRate({ kind: 'none' }, sea)
    const zinc = exposedSteelRate({ kind: 'zinc', scratch: cut }, sea)
    expect(tin).toBeGreaterThan(bare)
    expect(bare).toBeGreaterThan(zinc)
    expect(zinc).toBe(0)
  })
})

describe('impossible scratches', () => {
  it.each([
    { widthMm: 0, areaFraction: 0.01 },
    { widthMm: -1, areaFraction: 0.01 },
    { widthMm: 1, areaFraction: 0 },
    { widthMm: 1, areaFraction: 1 },
    { widthMm: Number.NaN, areaFraction: 0.01 },
  ])('rejects %j', (s) => {
    const coatings: Coating[] = [
      { kind: 'paint', scratch: s },
      { kind: 'zinc', scratch: s },
      { kind: 'tin', scratch: s },
    ]
    for (const c of coatings) expect(() => exposedSteelRate(c, sea)).toThrow(RangeError)
    expect(() => zincCoatingLifeYears({ kind: 'zinc', scratch: s }, sea)).toThrow(RangeError)
  })
})

describe('how much steel is exposed (what cathodic protection has to protect)', () => {
  it('is all of it for bare steel, none for an unscratched coating, the scratch share otherwise', () => {
    expect(exposedSteelShare({ kind: 'none' }, true)).toBe(1)
    for (const kind of ['paint', 'zinc', 'tin'] as const) {
      expect(exposedSteelShare({ kind, scratch: null }, true)).toBe(0)
      expect(exposedSteelShare({ kind, scratch: scratch(1, 0.001) }, true)).toBe(0.001)
    }
  })

  it('is all of it once a zinc coating has been used up', () => {
    expect(exposedSteelShare({ kind: 'zinc', scratch: null }, false)).toBe(1)
    expect(exposedSteelShare({ kind: 'zinc', scratch: scratch(1, 0.001) }, false)).toBe(1)
  })
})
