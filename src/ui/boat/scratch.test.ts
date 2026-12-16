import { describe, expect, it } from 'vitest'
import { SCRATCH, bandPolygon, scratchBleed } from './scratch'

type Pt = readonly [number, number]
const inside = (poly: Pt[], [x, y]: Pt) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!
    const [xj, yj] = poly[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

describe('the scratch band', () => {
  it('is derived from the scratch line, so the line lies wholly inside the band', () => {
    const band = bandPolygon()
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const pt: Pt = [SCRATCH.from[0] + (SCRATCH.to[0] - SCRATCH.from[0]) * t, SCRATCH.from[1] + (SCRATCH.to[1] - SCRATCH.from[1]) * t]
      expect(inside(band, pt)).toBe(true)
    }
  })
  it('stays on the plate (0..150 by 0..60)', () => {
    for (const [x, y] of bandPolygon()) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(150)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(60)
    }
  })
})

describe('rust bleeding from the scratch', () => {
  it('is nothing when clean and grows with the level', () => {
    expect(scratchBleed(0)).toEqual([])
    const small = scratchBleed(0.2)
    const big = scratchBleed(0.9)
    expect(small.length).toBeGreaterThan(0)
    expect(big.reduce((a, b) => a + b.rx, 0)).toBeGreaterThan(small.reduce((a, b) => a + b.rx, 0))
  })
  it('keeps every blob inside the band', () => {
    const band = bandPolygon()
    for (const b of scratchBleed(1)) expect(inside(band, [b.cx, b.cy])).toBe(true)
  })
})
