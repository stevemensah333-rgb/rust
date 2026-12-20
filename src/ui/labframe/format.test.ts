import { describe, expect, it } from 'vitest'
import { formatReadingValue, formatSimulatedMinutes } from './format'

describe('formatSimulatedMinutes', () => {
  it.each([
    [0, '0 minutes'],
    [1, '1 minute'],
    [10, '10 minutes'],
    [45, '45 minutes'],
    [60, '1 hour'],
    [90, '1 hour 30 minutes'],
    [1440, '1 day'],
    [1500, '1 day 1 hour'],
    [10080, '1 week'],
    [20161, '2 weeks 1 minute'],
  ])('%i minutes → %s', (m, want) => {
    expect(formatSimulatedMinutes(m)).toBe(want)
  })

  it('floors fractions and never goes negative', () => {
    expect(formatSimulatedMinutes(90.9)).toBe('1 hour 30 minutes')
    expect(formatSimulatedMinutes(-30)).toBe('0 minutes')
    expect(formatSimulatedMinutes(Number.NaN)).toBe('0 minutes')
  })
})

describe('formatReadingValue', () => {
  it('keeps sourced precision without padding', () => {
    expect(formatReadingValue(0.325)).toBe('0.325')
    expect(formatReadingValue(42.5)).toBe('42.5')
    expect(formatReadingValue(0)).toBe('0')
    expect(formatReadingValue(1)).toBe('1')
  })
})
