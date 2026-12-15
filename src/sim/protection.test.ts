import { describe, expect, it } from 'vitest'
import { simulation } from '../content/simulation'
import type { AnodeMetal, EnvironmentKind } from '../content/types'
import { type Protection, anodeLifeYears, currentDemandA, protectedFraction, protectionWorks } from './protection'

const at = (kind: EnvironmentKind) => ({ kind, temperatureC: 25 })
const sea = at('seawater')
const anodes = (metal: AnodeMetal, count = 2, massKg = 5) => ({ kind: 'sacrificial', metal, count, massKg }) as const

describe('sacrificial anodes (spec §6: Mg, Zn, Al are used up over time and must be replaced)', () => {
  it('needs 0.1 A per square metre of steel (PLACEHOLDER value)', () => {
    expect(currentDemandA(10)).toBeCloseTo(1, 10)
  })

  it('uses anodes up: life = count × mass × capacity × 0.85 ÷ (demand × 8760)', () => {
    expect(anodeLifeYears(anodes('Zn'), 10)).toBeCloseTo((2 * 5 * 780 * 0.85) / (1 * 8760), 10)
  })

  it('makes aluminium last 2000/780 times as long as the same mass of zinc', () => {
    expect(anodeLifeYears(anodes('Al'), 10) / anodeLifeYears(anodes('Zn'), 10)).toBeCloseTo(2000 / 780, 10)
  })

  it('makes magnesium last longer than zinc but not as long as aluminium, per kilogram', () => {
    const mg = anodeLifeYears(anodes('Mg'), 10)
    expect(mg).toBeGreaterThan(anodeLifeYears(anodes('Zn'), 10))
    expect(mg).toBeLessThan(anodeLifeYears(anodes('Al'), 10))
  })

  it('doubles life with twice as many anodes, and halves it for twice the steel', () => {
    expect(anodeLifeYears(anodes('Zn', 4), 10)).toBeCloseTo(2 * anodeLifeYears(anodes('Zn', 2), 10), 10)
    expect(anodeLifeYears(anodes('Zn'), 20)).toBeCloseTo(anodeLifeYears(anodes('Zn'), 10) / 2, 10)
  })

  it('uses only anode alloys more negative than the −0.80 V protection potential', () => {
    for (const m of ['Mg', 'Zn', 'Al'] as const) {
      expect(simulation.anodes[m].potentialV.value).toBeLessThan(simulation.steelProtectionPotentialV.value)
    }
  })

  it('protects steel fully while the anodes last', () => {
    for (const m of ['Mg', 'Zn', 'Al'] as const) expect(protectedFraction(anodes(m), sea, 10)).toBe(1)
  })

  it('stops aluminium anodes working in fresh water and soil (they passivate)', () => {
    for (const k of ['freshWater', 'soil'] as const) {
      expect(protectionWorks(anodes('Al'), at(k))).toBe(false)
      expect(protectedFraction(anodes('Al'), at(k), 10)).toBe(0)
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
    expect(protectedFraction({ kind: 'impressed', currentA: 1 }, sea, 10)).toBe(1)
    expect(protectedFraction({ kind: 'impressed', currentA: 5 }, sea, 10)).toBe(1)
    expect(protectedFraction({ kind: 'impressed', currentA: 0.5 }, sea, 10)).toBeCloseTo(0.5, 10)
    expect(protectedFraction({ kind: 'impressed', currentA: 0 }, sea, 10)).toBe(0)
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
        expect(protectedFraction(p, env, 10)).toBe(0)
      }
    }
  })

  it('gives nothing with no protection', () => {
    expect(protectionWorks({ kind: 'none' }, sea)).toBe(false)
    expect(protectedFraction({ kind: 'none' }, sea, 10)).toBe(0)
  })
})

describe('protecting only the exposed steel', () => {
  it('needs no current, and uses no anode, when no steel is exposed', () => {
    expect(currentDemandA(0)).toBe(0)
    expect(anodeLifeYears(anodes('Zn'), 0)).toBe(Number.POSITIVE_INFINITY)
    expect(protectedFraction({ kind: 'impressed', currentA: 0.001 }, sea, 0)).toBe(1)
  })
})

describe('impossible inputs', () => {
  it.each([
    [anodes('Zn', 0), 10],
    [anodes('Zn', 1.5), 10],
    [anodes('Zn', 2, 0), 10],
    [anodes('Zn', 2, -1), 10],
    [anodes('Zn', 2, Number.NaN), 10],
    [anodes('Zn'), -1],
    [anodes('Zn'), Number.NaN],
  ])('rejects anodes %j on %s m² of steel', (p, area) => {
    expect(() => anodeLifeYears(p, area)).toThrow(RangeError)
    expect(() => protectedFraction(p, sea, area)).toThrow(RangeError)
  })

  it.each([-1, Number.NaN])('rejects impressed current %s A', (currentA) => {
    expect(() => protectedFraction({ kind: 'impressed', currentA }, sea, 10)).toThrow(RangeError)
  })
})
