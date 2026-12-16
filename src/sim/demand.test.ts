import { describe, expect, it } from 'vitest'
import type { EnvironmentKind } from '../content/types'
import {
  bareCurrentDensityAPerM2,
  chargeUsedAh,
  currentDemandPieces,
  demandAt,
  yearsToUseCharge,
} from './demand'

const at = (kind: EnvironmentKind, temperatureC = 25) => ({ kind, temperatureC })
const sea = at('seawater')
const H = 8760

describe('current density for bare steel (DNV-RP-B401 Table 10-2, mean, 0–30 m)', () => {
  it.each([
    [25, 0.07],
    [21, 0.07],
    [20, 0.08], // tropical is "> 20 °C"
    [15, 0.08],
    [12, 0.08],
    [10, 0.1],
    [7, 0.1],
    [5, 0.12],
  ])('seawater at %s °C needs %s A/m²', (t, d) => {
    expect(bareCurrentDensityAPerM2(at('seawater', t))).toBe(d)
  })

  it('uses the seawater figure in the splash zone', () => {
    expect(bareCurrentDensityAPerM2(at('splash'))).toBe(0.07)
  })

  it('uses the placeholder for soil and fresh water, which DNV does not cover', () => {
    expect(bareCurrentDensityAPerM2(at('soil'))).toBe(0.1)
    expect(bareCurrentDensityAPerM2(at('freshWater'))).toBe(0.1)
  })

  it('needs no current in dry air, where there is no electrolyte', () => {
    expect(bareCurrentDensityAPerM2(at('dryAir'))).toBe(0)
  })
})

describe('current demand over time, by coating (10 m² of steel in 25 °C seawater)', () => {
  const pieces = (coating: Parameters<typeof currentDemandPieces>[0], coatingEnd = Infinity) =>
    currentDemandPieces(coating, sea, 10, coatingEnd)

  it('bare steel needs 0.7 A, always', () => {
    const p = pieces({ kind: 'none' })
    expect(demandAt(p, 0)).toBeCloseTo(0.7, 10)
    expect(demandAt(p, 40)).toBeCloseTo(0.7, 10)
  })

  it('paint breaks down: f = 0.10 + 0.10·t, reaching bare steel after 9 years (DNV §6.4.2, Table 10-4 Cat. I)', () => {
    const p = pieces({ kind: 'paint', scratch: null })
    expect(demandAt(p, 0)).toBeCloseTo(0.07, 10)
    expect(demandAt(p, 5)).toBeCloseTo(0.42, 10)
    expect(demandAt(p, 9)).toBeCloseTo(0.7, 10)
    expect(demandAt(p, 20)).toBeCloseTo(0.7, 10)
  })

  it('counts a scratch in paint as bare steel, and breakdown on the rest (DNV §6.4.9)', () => {
    const p = pieces({ kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } })
    expect(demandAt(p, 0)).toBeCloseTo(0.7 * (0.001 + 0.999 * 0.1), 10)
  })

  it('zinc-coated steel needs 0.010 A/m² while the zinc lasts, then bare-steel current (DNV §6.3.11)', () => {
    const p = pieces({ kind: 'zinc', scratch: null }, 20)
    expect(demandAt(p, 0)).toBeCloseTo(0.1, 10)
    expect(demandAt(p, 19.9)).toBeCloseTo(0.1, 10)
    expect(demandAt(p, 20.1)).toBeCloseTo(0.7, 10)
  })

  it('a scratch in zinc draws bare-steel current on the scratch', () => {
    const p = pieces({ kind: 'zinc', scratch: { widthMm: 1, areaFraction: 0.01 } }, 20)
    expect(demandAt(p, 0)).toBeCloseTo(10 * (0.01 * 0.07 + 0.99 * 0.01), 10)
  })

  it('tin draws full bare-steel current, as any non-ferrous surface does (DNV §6.3.10)', () => {
    expect(demandAt(pieces({ kind: 'tin', scratch: null }), 0)).toBeCloseTo(0.7, 10)
    expect(demandAt(pieces({ kind: 'tin', scratch: { widthMm: 1, areaFraction: 0.01 } }), 3)).toBeCloseTo(0.7, 10)
  })
})

describe('charge used by the protection system', () => {
  const paint = currentDemandPieces({ kind: 'paint', scratch: null }, sea, 10, Infinity)

  it('bare steel: 0.7 A for a year uses 0.7 × 8760 A·h', () => {
    expect(chargeUsedAh(currentDemandPieces({ kind: 'none' }, sea, 10, Infinity), 1)).toBeCloseTo(0.7 * H, 6)
  })

  it('paint over 9 years uses 8760 × 0.7 × (0.1·9 + 0.1·9²/2) A·h', () => {
    expect(chargeUsedAh(paint, 9)).toBeCloseTo(H * 0.7 * (0.9 + 4.05), 6)
  })

  it('finds when a given charge runs out, the inverse of chargeUsedAh', () => {
    const zinc = currentDemandPieces({ kind: 'zinc', scratch: null }, sea, 10, 20)
    for (const pieces of [paint, zinc]) {
      for (const t of [0.5, 3, 9, 15, 25, 40]) {
        expect(yearsToUseCharge(pieces, chargeUsedAh(pieces, t))).toBeCloseTo(t, 8)
      }
    }
  })

  it('never runs out when no current is drawn', () => {
    const none = currentDemandPieces({ kind: 'none' }, at('dryAir'), 10, Infinity)
    expect(yearsToUseCharge(none, 1000)).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('a galvanic partner draws protection current too (DNV-RP-B401 §6.3.10)', () => {
  it('adds the partner area × bare density to a bare hull', () => {
    const [p] = currentDemandPieces({ kind: 'none' }, sea, 4, Infinity, undefined, 1)
    expect(p!.startA).toBeCloseTo(5 * 0.07, 12)
  })

  it('adds it to every piece, including a scratched paint that breaks down', () => {
    const coating = { kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.01 } } as const
    const base = currentDemandPieces(coating, sea, 4, Infinity)
    const withP = currentDemandPieces(coating, sea, 4, Infinity, undefined, 1)
    expect(withP).toHaveLength(base.length)
    base.forEach((b, i) => {
      expect(withP[i]!.startA).toBeCloseTo(b.startA + 0.07, 12)
      expect(withP[i]!.slopeAPerYear).toBe(b.slopeAPerYear)
    })
  })

  it('adds nothing in dry air', () => {
    const [p] = currentDemandPieces({ kind: 'none' }, at('dryAir'), 4, Infinity, undefined, 1)
    expect(p!.startA).toBe(0)
  })
})
