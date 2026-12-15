import { describe, expect, it } from 'vitest'
import { DAYS_PER_YEAR, MAX_YEARS, daysAtDial, dialForDays, yearsAtDial } from './time'

const MAX_DAYS = MAX_YEARS * DAYS_PER_YEAR

describe('time dial (spec §4: logarithmic, 1 day to 50 years)', () => {
  it('maps the dial ends to 1 day and 50 years', () => {
    expect(daysAtDial(0)).toBe(1)
    expect(yearsAtDial(1)).toBeCloseTo(50, 10)
    expect(MAX_DAYS).toBe(18262.5)
  })

  it('is logarithmic: the middle of the dial is the geometric mean', () => {
    expect(daysAtDial(0.5)).toBeCloseTo(Math.sqrt(MAX_DAYS), 6) // ≈ 135.1 days
  })

  it('round-trips through dialForDays', () => {
    for (const p of [0, 0.1, 0.37, 0.9, 1]) expect(dialForDays(daysAtDial(p))).toBeCloseTo(p, 10)
  })

  it('only ever increases', () => {
    const days = Array.from({ length: 101 }, (_, i) => daysAtDial(i / 100))
    for (let i = 1; i < days.length; i++) expect(days[i]!).toBeGreaterThan(days[i - 1]!)
  })

  it.each([
    [-0.2, 1],
    [1.4, 18262.5],
    [Number.NaN, 1],
  ])('clamps dial %s to %s days', (p, expected) => {
    expect(daysAtDial(p)).toBeCloseTo(expected, 6)
  })

  it('clamps days outside 1 day to 50 years when finding the dial', () => {
    expect(dialForDays(0.1)).toBe(0)
    expect(dialForDays(1e9)).toBe(1)
  })
})
