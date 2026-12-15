import { describe, expect, it } from 'vitest'
import type { MetalId } from '../content/types'
import { galvanicCouple, isUnconfirmedPair, voltmeterReading } from './potentials'

const METALS: MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const PAIRS = METALS.flatMap((a, i) => METALS.slice(i + 1).map((b) => [a, b] as [MetalId, MetalId]))

describe('galvanic couples (spec §6: each metal has a potential; the more active metal is the anode)', () => {
  it.each([
    ['Zn', 'Cu', 'Zn', 0.67, [0.61, 0.73]],
    ['Mg', 'Cu', 'Mg', 1.28, [1.23, 1.33]],
    ['Al', 'Cu', 'Al', 0.545, [0.39, 0.7]],
    ['Fe', 'Cu', 'Fe', 0.325, [0.23, 0.42]],
    ['Zn', 'Fe', 'Zn', 0.345, [0.26, 0.43]],
  ] as const)('%s–%s: anode %s, %s V, range %j (science-sources §1 derived pairs)', (a, b, anode, v, range) => {
    const c = galvanicCouple(a, b)
    expect(c.anode).toBe(anode)
    expect(c.cathode).toBe(anode === a ? b : a)
    expect(c.nominalV).toBeCloseTo(v, 3)
    expect(c.rangeV[0]).toBeCloseTo(range[0], 3)
    expect(c.rangeV[1]).toBeCloseTo(range[1], 3)
  })

  it('gives the same answer whichever clip goes where', () => {
    for (const [a, b] of PAIRS) expect(galvanicCouple(b, a)).toEqual(galvanicCouple(a, b))
  })

  it('orders the confirmed metals Mg, Zn, Al, Fe from most active', () => {
    expect(galvanicCouple('Mg', 'Zn').anode).toBe('Mg')
    expect(galvanicCouple('Zn', 'Al').anode).toBe('Zn')
    expect(galvanicCouple('Al', 'Fe').anode).toBe('Al')
  })

  it('labels Sn–Pb, Sn–Cu and Pb–Cu unconfirmed in either order, and still computes them', () => {
    for (const [a, b] of [['Sn', 'Pb'], ['Sn', 'Cu'], ['Pb', 'Cu']] as [MetalId, MetalId][]) {
      expect(isUnconfirmedPair(a, b)).toBe(true)
      expect(isUnconfirmedPair(b, a)).toBe(true)
      const c = galvanicCouple(b, a)
      expect(c.confidence).toBe('unconfirmed')
      expect(Number.isFinite(c.nominalV)).toBe(true)
    }
  })

  it('labels every other pair confirmed', () => {
    const confirmed = PAIRS.filter(([a, b]) => !isUnconfirmedPair(a, b))
    expect(confirmed).toHaveLength(18)
    for (const [a, b] of confirmed) expect(galvanicCouple(a, b).confidence).toBe('confirmed')
  })

  it('names no anode below the 50 mV threshold, but the meter still reads the small difference', () => {
    const c = galvanicCouple('Sn', 'Cu')
    expect(c.anode).toBeNull()
    expect(c.cathode).toBeNull()
    expect(c.nominalV).toBeCloseTo(0.02, 10)
    expect(voltmeterReading('Sn', 'Cu', () => 0.5)).toBeCloseTo(0.02, 10)
  })

  it('names an anode for every pair at or above the threshold, and none below it', () => {
    for (const [a, b] of PAIRS) {
      const c = galvanicCouple(a, b)
      expect(c.anode === null).toBe(c.nominalV < 0.05)
    }
  })

  it('reads 0 V with no anode for the same metal on both clips', () => {
    for (const m of METALS) {
      expect(galvanicCouple(m, m)).toEqual({
        anode: null,
        cathode: null,
        nominalV: 0,
        rangeV: [0, 0],
        confidence: 'confirmed',
      })
      expect(voltmeterReading(m, m, () => 1)).toBe(0)
    }
  })
})

describe('voltmeter (spec §6: the difference between potentials, with a little jitter)', () => {
  it('reads the nominal value at rng 0.5 and moves at most 0.01 V', () => {
    expect(voltmeterReading('Zn', 'Cu', () => 0.5)).toBeCloseTo(0.67, 10)
    expect(voltmeterReading('Zn', 'Cu', () => 1)).toBeCloseTo(0.68, 10)
    expect(voltmeterReading('Zn', 'Cu', () => 0)).toBeCloseTo(0.66, 10)
  })

  it('shows two decimal places, like the readout', () => {
    const r = voltmeterReading('Fe', 'Cu', () => 0.5)
    expect(Math.round(r * 100) / 100).toBe(r)
  })

  it('never reads outside the pair range', () => {
    for (const [a, b] of PAIRS) {
      const [lo, hi] = galvanicCouple(a, b).rangeV
      for (let i = 0; i <= 200; i++) {
        const r = voltmeterReading(a, b, () => i / 200)
        expect(r).toBeGreaterThanOrEqual(Math.floor(lo * 100) / 100)
        expect(r).toBeLessThanOrEqual(Math.ceil(hi * 100) / 100)
      }
    }
  })
})
