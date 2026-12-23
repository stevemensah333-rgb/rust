import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import fixtures from './preprocess.fixtures.json'
import { MODEL_SIDE, chwToModelInput, preprocessRgbaToChw, resizeBilinearLikePillow, toPlanarChw } from './preprocess'

// Same generator as scripts/fieldscan/make_fixtures.py (seeded, synthetic).
function lcgBytes(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n)
  let s = seed >>> 0
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    out[i] = (s >>> 24) & 0xff
  }
  return out
}

describe('Field Scan preprocessing matches Pillow BILINEAR exactly', () => {
  for (const c of fixtures.cases) {
    it(`${c.width} x ${c.height} -> 160 x 160 planar CHW`, () => {
      const src = { width: c.width, height: c.height, data: lcgBytes(c.width * c.height * 3, c.seed) }
      const chw = toPlanarChw(resizeBilinearLikePillow(src, MODEL_SIDE, MODEL_SIDE))
      expect(chw.length).toBe(3 * 160 * 160)
      expect(Array.from(chw.slice(0, 8))).toEqual(c.first8)
      expect(Array.from(chw.slice(-8))).toEqual(c.last8)
      expect(createHash('sha256').update(chw).digest('hex')).toBe(c.sha256)
    })
  }

  it('drops alpha without changing colour values, like convert("RGB")', () => {
    const rgba = new Uint8Array([10, 20, 30, 0, 40, 50, 60, 255])
    const chw = preprocessRgbaToChw(rgba, 2, 1)
    // Upsampling 2x1 to 160x160: first column is the first pixel exactly.
    expect(chw[0]).toBe(10)
    expect(chw[160 * 160]).toBe(20)
    expect(chw[2 * 160 * 160]).toBe(30)
  })

  it('scales bytes to 0..1 without normalising (the graph does that)', () => {
    const x = chwToModelInput(new Uint8Array([0, 51, 255]))
    expect(Array.from(x)).toEqual([0, 51 / 255, 1].map(Math.fround))
  })

  it('refuses buffers that do not match their size', () => {
    expect(() => preprocessRgbaToChw(new Uint8Array(7), 2, 1)).toThrow()
    expect(() => resizeBilinearLikePillow({ width: 0, height: 1, data: new Uint8Array(0) }, 160, 160)).toThrow()
  })
})
