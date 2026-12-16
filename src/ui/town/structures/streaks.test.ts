import { describe, expect, it } from 'vitest'
import { STREAK_RUN_MAX, streakPath, streakSpots, visibleStreaks } from './streaks'

describe('rust streaks', () => {
  const spots = streakSpots(120, 32, 3)

  it('places about one streak per 24 px of face, inside the face, the same every time', () => {
    expect(spots.length).toBe(5)
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(0)
      expect(s.x).toBeLessThan(120)
      expect(s.y0).toBeGreaterThanOrEqual(0)
      expect(s.y0).toBeLessThan(32)
    }
    expect(streakSpots(120, 32, 3)).toEqual(spots)
    expect(streakSpots(120, 32, 4)).not.toEqual(spots)
  })

  it('puts streaks under given anchors (railing posts) when there are any', () => {
    const at = streakSpots(200, 16, 1, [10, 50, 90])
    expect(at.map((s) => s.x)).toEqual([10, 50, 90])
  })

  it('shows none on clean steel and more as the rust grows', () => {
    expect(visibleStreaks(spots, 0)).toEqual([])
    expect(visibleStreaks(spots, 0.3)).toEqual([])
    const mid = visibleStreaks(spots, 0.65).length
    const high = visibleStreaks(spots, 0.95).length
    expect(high).toBe(spots.length)
    expect(mid).toBeLessThanOrEqual(high)
  })

  it('runs off below the face, further as it ages, never past the cap', () => {
    for (const s of visibleStreaks(spots, 0.95)) {
      expect(s.end).toBeGreaterThan(32)
      expect(s.end - 32).toBeLessThanOrEqual(STREAK_RUN_MAX)
    }
    const young = visibleStreaks(spots, 0.9)
    const old = visibleStreaks(spots, 1)
    for (const y of young) {
      const o = old.find((s) => s.x === y.x)!
      expect(o.end).toBeGreaterThanOrEqual(y.end)
    }
  })

  it('draws a closed, tapering path', () => {
    const d = streakPath({ x: 10, y0: 4, end: 40, w: 4 })
    expect(d.startsWith('M')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
    expect(d).toContain('40.0')
  })

  it('ignores a level that is not a number', () => {
    expect(visibleStreaks(spots, Number.NaN)).toEqual([])
  })
})
