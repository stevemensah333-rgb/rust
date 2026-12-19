// Effects discipline: the ticker is the only clock — while hidden it does not
// advance (the "effects stop when the scene is hidden" guarantee), tick(0) freezes
// bubbles and water for reduced-motion/static views, and counts are capped by tier.
import { describe, expect, it } from 'vitest'
import { createBubbles, createEffectsTicker, createStylizedWater, QUALITY } from './effects'

describe('effects ticker', () => {
  it('advances callbacks and its clock while visible', () => {
    const ticker = createEffectsTicker()
    const seen: [number, number][] = []
    ticker.add((dt, now) => seen.push([dt, now]))
    expect(ticker.tick(0.1)).toBe(true)
    expect(ticker.tick(0.2)).toBe(true)
    expect(seen).toEqual([
      [0.1, 0.1],
      [0.2, 0.30000000000000004],
    ])
    expect(ticker.now()).toBeCloseTo(0.3)
  })

  it('stops completely while hidden, then resumes', () => {
    const ticker = createEffectsTicker()
    let calls = 0
    ticker.add(() => {
      calls++
    })
    ticker.tick(0.1)
    ticker.setVisible(false)
    expect(ticker.tick(0.5)).toBe(false)
    expect(ticker.tick(0.5)).toBe(false)
    expect(calls).toBe(1)
    expect(ticker.now()).toBeCloseTo(0.1)
    ticker.setVisible(true)
    expect(ticker.tick(0.1)).toBe(true)
    expect(calls).toBe(2)
  })

  it('tick(0) calls back without advancing (static/reduced-motion freeze)', () => {
    const ticker = createEffectsTicker()
    const seen: number[] = []
    ticker.add((_dt, now) => seen.push(now))
    ticker.tick(0.3)
    ticker.tick(0)
    ticker.tick(0)
    expect(seen).toEqual([0.3, 0.3, 0.3])
  })
})

describe('bubbles', () => {
  const bounds = { x0: -5, x1: 5, y0: 0, y1: 10, z0: -5, z1: 5 }

  it('caps the count by quality tier', () => {
    expect(createBubbles({ count: 500, quality: 'lite', bounds }).count).toBe(QUALITY.lite.bubbleCount)
    expect(createBubbles({ count: 500, quality: 'standard', bounds }).count).toBe(QUALITY.standard.bubbleCount)
    expect(createBubbles({ count: 4, quality: 'standard', bounds }).count).toBe(4)
  })

  it('rises, wraps inside the volume, and freezes at dt 0', () => {
    const b = createBubbles({ count: 12, quality: 'standard', bounds, seed: 7 })
    const pos = b.points.geometry.getAttribute('position')
    const before = Array.from({ length: pos.count }, (_, i) => pos.getY(i))
    b.update(0)
    expect(Array.from({ length: pos.count }, (_, i) => pos.getY(i))).toEqual(before)
    b.update(0.4)
    const after = Array.from({ length: pos.count }, (_, i) => pos.getY(i))
    expect(after.some((y, i) => y !== before[i])).toBe(true)
    b.update(60)
    for (let i = 0; i < pos.count; i++) {
      expect(pos.getY(i)).toBeGreaterThanOrEqual(bounds.y0)
      expect(pos.getY(i)).toBeLessThanOrEqual(bounds.y1)
    }
  })
})

describe('stylised water', () => {
  it('laps deterministically from the effects clock', () => {
    const water = createStylizedWater({ width: 30, depth: 18, segments: 10 })
    const pos = water.mesh.geometry.getAttribute('position')
    const at = (t: number) => {
      water.update(t)
      return Array.from({ length: pos.count }, (_, i) => pos.getY(i))
    }
    const still = at(0)
    const moved = at(1.7)
    expect(moved.some((y, i) => Math.abs(y - still[i]!) > 0.02)).toBe(true)
    expect(at(1.7)).toEqual(moved)
    expect(at(0)).toEqual(still)
  })

  it('respects the tier segment counts', () => {
    const lite = createStylizedWater({ width: 30, depth: 18, segments: QUALITY.lite.waterSegments })
    const std = createStylizedWater({ width: 30, depth: 18, segments: QUALITY.standard.waterSegments })
    const liteCount = lite.mesh.geometry.getAttribute('position').count
    const stdCount = std.mesh.geometry.getAttribute('position').count
    expect(stdCount).toBeGreaterThan(liteCount)
  })
})
