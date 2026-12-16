import { describe, expect, it } from 'vitest'
import { restoreLevel, starReasons } from './payoffLogic'

describe('restoreLevel', () => {
  it('runs from the outcome level to 0 over 1.2 s', () => {
    expect(restoreLevel(0.6, 0)).toBeCloseTo(0.6)
    expect(restoreLevel(0.6, 1200)).toBe(0)
    expect(restoreLevel(0.6, 5000)).toBe(0)
    const mid = restoreLevel(0.6, 600)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(0.6)
  })
  it('never goes up as time passes', () => {
    let prev = Infinity
    for (let t = 0; t <= 1300; t += 100) {
      const l = restoreLevel(0.8, t)
      expect(l).toBeLessThanOrEqual(prev)
      prev = l
    }
  })
})

describe('starReasons', () => {
  it('marks which stars were earned, in order', () => {
    expect(starReasons({ survives: true, withinBudget: true, explainedFirstTry: true }).map((r) => r.earned)).toEqual([true, true, true])
    expect(starReasons({ survives: true, withinBudget: false, explainedFirstTry: true }).map((r) => r.earned)).toEqual([true, false, true])
  })
})
