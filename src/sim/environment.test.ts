import { describe, expect, it } from 'vitest'
import type { EnvironmentKind } from '../content/types'
import { environmentFactor, hasElectrolyte, selfCorrosionRate } from './environment'

const at25 = (kind: EnvironmentKind) => ({ kind, temperatureC: 25 })

describe('corrosion rate (spec §6: base rate × environment factor)', () => {
  it.each([
    ['dryAir', 1],
    ['soil', 12],
    ['freshWater', 25],
    ['seawater', 42.5],
    ['splash', 92.5],
  ] as const)('carbon steel at 25 °C in %s corrodes at %s µm/y', (kind, rate) => {
    expect(selfCorrosionRate('Fe', at25(kind))).toBeCloseTo(rate, 10)
  })

  it('orders environments dry air < soil < fresh water < seawater < splash zone', () => {
    const order: EnvironmentKind[] = ['dryAir', 'soil', 'freshWater', 'seawater', 'splash']
    const rates = order.map((k) => selfCorrosionRate('Fe', at25(k)))
    for (let i = 1; i < rates.length; i++) expect(rates[i]!).toBeGreaterThan(rates[i - 1]!)
  })

  it('keeps seawater 1.5–2.5× fresh water (EN 1993-5)', () => {
    const ratio = environmentFactor(at25('seawater')) / environmentFactor(at25('freshWater'))
    expect(ratio).toBeGreaterThanOrEqual(1.5)
    expect(ratio).toBeLessThanOrEqual(2.5)
  })

  it('doubles the rate per 20 °C: 5 °C halves it, 30 °C multiplies it by 2^0.25', () => {
    const base = environmentFactor(at25('seawater'))
    expect(environmentFactor({ kind: 'seawater', temperatureC: 5 })).toBeCloseTo(base / 2, 10)
    expect(environmentFactor({ kind: 'seawater', temperatureC: 30 })).toBeCloseTo(base * 2 ** 0.25, 10)
  })

  it('scales every metal by the same environment factor (zinc in seawater: 0.1 × 42.5)', () => {
    expect(selfCorrosionRate('Zn', at25('seawater'))).toBeCloseTo(4.25, 10)
    expect(selfCorrosionRate('Zn', at25('dryAir'))).toBeCloseTo(0.1, 10)
  })

  it.each([4, 31, Number.NaN, Number.POSITIVE_INFINITY])('rejects temperature %s °C', (t) => {
    expect(() => environmentFactor({ kind: 'seawater', temperatureC: t })).toThrow(RangeError)
  })

  it('has no electrolyte only in dry air', () => {
    expect(hasElectrolyte(at25('dryAir'))).toBe(false)
    for (const k of ['soil', 'freshWater', 'seawater', 'splash'] as const) expect(hasElectrolyte(at25(k))).toBe(true)
  })
})
