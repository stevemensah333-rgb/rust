import { describe, expect, it } from 'vitest'
import { simulation } from '../content/simulation'
import type { AnodeMetal, EnvironmentKind } from '../content/types'
import { type Protection, anodeChargeAh, anodeLifeYears, protectedFraction, protectionWorks } from './protection'

const at = (kind: EnvironmentKind) => ({ kind, temperatureC: 25 })
const sea = at('seawater')
const anodes = (metal: AnodeMetal, count = 2, massKg = 5) => ({ kind: 'sacrificial', metal, count, massKg }) as const

describe('sacrificial anodes (spec §6: Mg, Zn, Al are used up over time and must be replaced)', () => {
  it('hold count × mass × capacity × 0.85 A·h (DNV utilisation factor)', () => {
    expect(anodeChargeAh(anodes('Zn'))).toBeCloseTo(2 * 5 * 780 * 0.85, 10)
  })

  it('last charge ÷ (demand × 8760) years at a steady demand', () => {
    expect(anodeLifeYears(anodes('Zn'), 0.7)).toBeCloseTo((2 * 5 * 780 * 0.85) / (0.7 * 8760), 10)
  })

  it('makes aluminium last 2000/780 times as long as the same mass of zinc', () => {
    expect(anodeLifeYears(anodes('Al'), 0.7) / anodeLifeYears(anodes('Zn'), 0.7)).toBeCloseTo(2000 / 780, 10)
  })

  it('makes magnesium last longer than zinc but not as long as aluminium, per kilogram', () => {
    const mg = anodeLifeYears(anodes('Mg'), 0.7)
    expect(mg).toBeGreaterThan(anodeLifeYears(anodes('Zn'), 0.7))
    expect(mg).toBeLessThan(anodeLifeYears(anodes('Al'), 0.7))
  })

  it('doubles life with twice as many anodes, and halves it for twice the demand', () => {
    expect(anodeLifeYears(anodes('Zn', 4), 0.7)).toBeCloseTo(2 * anodeLifeYears(anodes('Zn', 2), 0.7), 10)
    expect(anodeLifeYears(anodes('Zn'), 1.4)).toBeCloseTo(anodeLifeYears(anodes('Zn'), 0.7) / 2, 10)
  })

  it('never run out when no current is drawn', () => {
    expect(anodeLifeYears(anodes('Zn'), 0)).toBe(Number.POSITIVE_INFINITY)
  })

  it('uses only anode alloys more negative than the −0.80 V protection potential', () => {
    for (const m of ['Mg', 'Zn', 'Al'] as const) {
      expect(simulation.anodes[m].potentialV.value).toBeLessThan(simulation.steelProtectionPotentialV.value)
    }
  })

  it('protects steel fully while the anodes last', () => {
    for (const m of ['Mg', 'Zn', 'Al'] as const) expect(protectedFraction(anodes(m), sea, 0.7)).toBe(1)
  })

  it('stops aluminium anodes working in fresh water and soil (they passivate)', () => {
    for (const k of ['freshWater', 'soil'] as const) {
      expect(protectionWorks(anodes('Al'), at(k))).toBe(false)
      expect(protectedFraction(anodes('Al'), at(k), 1)).toBe(0)
    }
  })

  it('lets zinc and magnesium work in fresh water and soil', () => {
    for (const k of ['freshWater', 'soil'] as const) {
      expect(protectionWorks(anodes('Zn'), at(k))).toBe(true)
      expect(protectionWorks(anodes('Mg'), at(k))).toBe(true)
    }
  })
})

describe('impressed current (spec §6: impressed current uses the kit battery)', () => {
  it('protects fully with enough current, and half with half', () => {
    expect(protectedFraction({ kind: 'impressed', currentA: 0.7 }, sea, 0.7)).toBe(1)
    expect(protectedFraction({ kind: 'impressed', currentA: 5 }, sea, 0.7)).toBe(1)
    expect(protectedFraction({ kind: 'impressed', currentA: 0.35 }, sea, 0.7)).toBeCloseTo(0.5, 10)
    expect(protectedFraction({ kind: 'impressed', currentA: 0 }, sea, 0.7)).toBe(0)
  })

  it('protects fully when no current is needed', () => {
    expect(protectedFraction({ kind: 'impressed', currentA: 0 }, sea, 0)).toBe(1)
  })

  it('works in fresh water and soil, where aluminium anodes fail', () => {
    for (const k of ['freshWater', 'soil'] as const) {
      expect(protectionWorks({ kind: 'impressed', currentA: 1 }, at(k))).toBe(true)
    }
  })
})

describe('where cathodic protection cannot work', () => {
  it('gives no protection in the splash zone or in dry air, of any kind', () => {
    const kinds: Protection[] = [anodes('Zn'), anodes('Mg'), anodes('Al'), { kind: 'impressed', currentA: 10 }]
    for (const env of [at('splash'), at('dryAir')]) {
      for (const p of kinds) {
        expect(protectionWorks(p, env)).toBe(false)
        expect(protectedFraction(p, env, 1)).toBe(0)
      }
    }
  })

  it('gives nothing with no protection', () => {
    expect(protectionWorks({ kind: 'none' }, sea)).toBe(false)
    expect(protectedFraction({ kind: 'none' }, sea, 1)).toBe(0)
  })
})

describe('impossible inputs', () => {
  it.each([
    [anodes('Zn', 0), 0.7],
    [anodes('Zn', 1.5), 0.7],
    [anodes('Zn', 2, 0), 0.7],
    [anodes('Zn', 2, -1), 0.7],
    [anodes('Zn', 2, Number.NaN), 0.7],
    [anodes('Zn'), -1],
    [anodes('Zn'), Number.NaN],
  ])('rejects anodes %j with a demand of %s A', (p, demand) => {
    expect(() => anodeLifeYears(p, demand)).toThrow(RangeError)
    expect(() => protectedFraction(p, sea, demand)).toThrow(RangeError)
  })

  it.each([-1, Number.NaN])('rejects impressed current %s A', (currentA) => {
    expect(() => protectedFraction({ kind: 'impressed', currentA }, sea, 0.7)).toThrow(RangeError)
  })
})
