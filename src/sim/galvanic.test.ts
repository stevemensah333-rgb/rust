import { describe, expect, it } from 'vitest'
import type { EnvironmentKind, MetalId } from '../content/types'
import { selfCorrosionRate } from './environment'
import { areaFactor, coupledRates, galvanicStrength } from './galvanic'

const sea = { kind: 'seawater', temperatureC: 25 } as const
const dry = { kind: 'dryAir', temperatureC: 25 } as const

describe('area effect (spec §6: a small anode beside a large cathode is attacked fast)', () => {
  it('fits NPL §5.6: 1:1 gives 2× and 4:1 gives 3× at full strength', () => {
    expect(areaFactor(1, 1)).toBeCloseTo(2, 10)
    expect(areaFactor(4, 1)).toBeCloseTo(3, 10)
  })

  it('attacks a small anode faster than a large one', () => {
    const smallAnode = coupledRates({ a: 'Zn', b: 'Fe', areaA: 1, areaB: 10 }, sea).rateA
    const largeAnode = coupledRates({ a: 'Zn', b: 'Fe', areaA: 10, areaB: 1 }, sea).rateA
    expect(smallAnode).toBeGreaterThan(largeAnode)
  })

  it('never slows the anode below its own rate, even with a tiny cathode', () => {
    expect(areaFactor(0.001, 1)).toBeGreaterThan(1)
    const r = coupledRates({ a: 'Zn', b: 'Fe', areaA: 1000, areaB: 1 }, sea).rateA
    expect(r).toBeGreaterThan(selfCorrosionRate('Zn', sea))
  })

  it('caps the area ratio at 100:1', () => {
    expect(areaFactor(1e6, 1)).toBeCloseTo(11, 10)
    expect(areaFactor(100, 1)).toBeCloseTo(11, 10)
  })
})

describe('potential difference (spec §6: the effect grows with the potential difference)', () => {
  it.each([
    [0.04, 0],
    [0.05, 0],
    [0.1, 0.5],
    [0.15, 1],
    [1.2, 1],
  ])('strength at %s V is %s', (dv, s) => {
    expect(galvanicStrength(dv)).toBeCloseTo(s, 10)
  })

  it('makes a stronger couple attack harder below full strength', () => {
    expect(areaFactor(4, galvanicStrength(0.1))).toBeLessThan(areaFactor(4, galvanicStrength(0.15)))
  })
})

describe('galvanic couples (spec §6: the active metal corrodes faster, the noble one is protected)', () => {
  it('Zn–Fe 1:4 in seawater: zinc corrodes at 0.1 × 42.5 × 3 = 12.75 µm/y', () => {
    const r = coupledRates({ a: 'Zn', b: 'Fe', areaA: 1, areaB: 4 }, sea)
    expect(r.couple.anode).toBe('Zn')
    expect(r.rateA).toBeCloseTo(12.75, 10)
  })

  it('protects the cathode: steel coupled to zinc in seawater corrodes at 0', () => {
    expect(coupledRates({ a: 'Zn', b: 'Fe', areaA: 1, areaB: 4 }, sea).rateB).toBe(0)
    expect(coupledRates({ a: 'Fe', b: 'Cu', areaA: 1, areaB: 1 }, sea).rateB).toBe(0)
  })

  it('works whichever metal is listed first', () => {
    const r = coupledRates({ a: 'Fe', b: 'Zn', areaA: 4, areaB: 1 }, sea)
    expect(r.rateA).toBe(0)
    expect(r.rateB).toBeCloseTo(12.75, 10)
  })

  it('does nothing in dry air: both metals corrode at their own rate', () => {
    const r = coupledRates({ a: 'Zn', b: 'Fe', areaA: 1, areaB: 4 }, dry)
    expect(r.rateA).toBeCloseTo(selfCorrosionRate('Zn', dry), 10)
    expect(r.rateB).toBeCloseTo(selfCorrosionRate('Fe', dry), 10)
  })

  it('does nothing for Sn–Cu (0.02 V, below the 50 mV threshold)', () => {
    const r = coupledRates({ a: 'Sn', b: 'Cu', areaA: 1, areaB: 1 }, sea)
    expect(r.rateA).toBeCloseTo(selfCorrosionRate('Sn', sea), 10)
    expect(r.rateB).toBeCloseTo(selfCorrosionRate('Cu', sea), 10)
  })

  it('gives 0 V and own rates for the same metal on both sides', () => {
    const r = coupledRates({ a: 'Fe', b: 'Fe', areaA: 1, areaB: 9 }, sea)
    expect(r.couple.nominalV).toBe(0)
    expect(r.rateA).toBeCloseTo(42.5, 10)
    expect(r.rateB).toBeCloseTo(42.5, 10)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects area %s', (area) => {
    expect(() => coupledRates({ a: 'Zn', b: 'Fe', areaA: area, areaB: 1 }, sea)).toThrow(RangeError)
    expect(() => coupledRates({ a: 'Zn', b: 'Fe', areaA: 1, areaB: area }, sea)).toThrow(RangeError)
  })
})

describe('the protected metal never corrodes faster than its anode (spec §6)', () => {
  it('Zn–Al 1:1 in seawater: aluminium (cathode) is not faster than zinc (anode)', () => {
    const r = coupledRates({ a: 'Zn', b: 'Al', areaA: 1, areaB: 1 }, sea)
    expect(r.couple.anode).toBe('Zn')
    expect(r.rateB).toBeLessThanOrEqual(r.rateA)
  })

  it('holds for every pair, every environment with an electrolyte and every area ratio', () => {
    const metals: MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
    const envs: EnvironmentKind[] = ['soil', 'freshWater', 'seawater', 'splash']
    for (const a of metals) {
      for (const b of metals) {
        for (const kind of envs) {
          for (const [areaA, areaB] of [[1, 1], [1, 100], [100, 1]]) {
            const r = coupledRates({ a, b, areaA: areaA!, areaB: areaB! }, { kind, temperatureC: 25 })
            if (r.couple.anode === a) expect(r.rateB).toBeLessThanOrEqual(r.rateA)
            if (r.couple.anode === b) expect(r.rateA).toBeLessThanOrEqual(r.rateB)
          }
        }
      }
    }
  })
})
