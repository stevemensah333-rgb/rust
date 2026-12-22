import { describe, expect, it } from 'vitest'
import { LOCATION_ANCHORS } from '../world/geo'
import { fitView } from './IllustratedMap'

// The illustrated map must show all six places, with room above each for its pin, at every hub size.
const SIZES: [number, number][] = [[946, 712], [390, 456], [560, 240], [700, 520], [1100, 840], [320, 300]]

describe('fitView', () => {
  for (const [w, h] of SIZES) {
    it(`keeps every place and its pin inside a ${w}×${h} map`, () => {
      const v = fitView(w, h)
      for (const [id, a] of Object.entries(LOCATION_ANCHORS)) {
        const px = ((a.x - v.x) / v.w) * w
        const py = ((a.z - v.z) / v.h) * h
        expect(px, `${id} x`).toBeGreaterThanOrEqual(20)
        expect(px, `${id} x`).toBeLessThanOrEqual(w - 20)
        expect(py, `${id} y (pin stands above it)`).toBeGreaterThanOrEqual(60)
        expect(py, `${id} y`).toBeLessThanOrEqual(h)
      }
      // Same shape as the box, so the pins (placed in %) sit on the drawing.
      expect(v.w / v.h).toBeCloseTo(w / h, 5)
    })
  }
})
