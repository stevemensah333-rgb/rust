import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { VISIONS, cvdDistance, deltaE2000, hexToLinear, hueGap, labHue, linearToLab, simulate, worstDistance } from './cvd'
import { PAINT_MIN_DE, PAINT_MIN_HUE, PAINT_MUST_DIFFER, PAINT_TONES, PALETTE } from './palette'

const ZINC = PALETTE.find((c) => c.token === 'zinc-spark')!.hex

describe('CIEDE2000', () => {
  // Sharma, Wu & Dalal (2005), test data pairs 1, 7 and 17.
  it('matches the published test pairs', () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4)
    expect(deltaE2000([50, 0, 0], [50, -1, 2])).toBeCloseTo(2.3669, 4)
    expect(deltaE2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4)
  })

  it('is zero for a colour and itself, and symmetric', () => {
    expect(deltaE2000([40, 20, -10], [40, 20, -10])).toBe(0)
    expect(deltaE2000([40, 20, -10], [60, -5, 30])).toBeCloseTo(deltaE2000([60, -5, 30], [40, 20, -10]), 10)
  })
})

describe('colour-vision simulation', () => {
  it('maps sRGB white to L* 100 and black to 0', () => {
    expect(linearToLab(hexToLinear('#FFFFFF'))[0]).toBeCloseTo(100, 1)
    expect(linearToLab(hexToLinear('#000000'))[0]).toBeCloseTo(0, 6)
  })

  it('keeps greys grey in every vision (Machado rows sum to 1)', () => {
    for (const v of VISIONS) {
      const [r, g, b] = simulate(hexToLinear('#808080'), v)
      expect(Math.abs(r - g)).toBeLessThan(0.01)
      expect(Math.abs(g - b)).toBeLessThan(0.01)
    }
  })

  it('collapses red and green for protanopia and deuteranopia but not for normal vision', () => {
    expect(cvdDistance('#C8632A', '#6E8B2A', 'normal')).toBeGreaterThan(30)
    expect(cvdDistance('#C8632A', '#6E8B2A', 'deuteranopia')).toBeLessThan(cvdDistance('#C8632A', '#6E8B2A', 'normal') / 2)
    // The first leaf green proposed for paint fails against rust 2: the reason it was tuned.
    expect(worstDistance('#2F8F5B', '#C8632A').dE).toBeLessThan(PAINT_MIN_DE)
  })
})

describe('CIELAB hue', () => {
  it('measures hue angle and the shortest gap round the circle', () => {
    expect(labHue('#FF0000')).toBeCloseTo(40, 0)
    expect(hueGap('#FF0000', '#FF0000')).toBe(0)
    expect(hueGap('#3FE0C5', '#6A4FA3')).toBeGreaterThan(100)
  })

  it('shows why paint green was dropped: the sea green sits within 30 degrees of hue from zinc spark', () => {
    // Paint green (#21907A, with top #48A088 and right #007860) passed the 15 CIEDE2000 check,
    // but its hue is 3 to 7 degrees from zinc spark, so a teal hull read as a protected one.
    for (const green of ['#48A088', '#21907A', '#007860']) expect(hueGap(green, ZINC)).toBeLessThan(30)
  })
})

describe('paint never reads as rust or zinc spark', () => {
  it(`keeps every paint tone at least ${PAINT_MIN_DE} CIEDE2000 from each rust step and zinc spark, in all four visions`, () => {
    const failures: string[] = []
    for (const p of PAINT_TONES) {
      for (const c of PAINT_MUST_DIFFER) {
        for (const v of VISIONS) {
          const dE = cvdDistance(p.hex, c.hex, v)
          if (dE < PAINT_MIN_DE) failures.push(`${p.token} vs ${c.token} (${v}): ${dE.toFixed(1)}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  it(`keeps every paint tone at least ${PAINT_MIN_HUE} degrees of CIELAB hue from zinc spark, in normal vision`, () => {
    const close = PAINT_TONES.filter((p) => hueGap(p.hex, ZINC) < PAINT_MIN_HUE).map((p) => `${p.token}: ${hueGap(p.hex, ZINC).toFixed(1)}`)
    expect(close).toEqual([])
  })

  it('has one paint tone family, violet: zinc spark stays the only cyan or teal in the town', () => {
    expect(new Set(PAINT_TONES.map((p) => p.token.replace(/-(top|left|right)$/, '')))).toEqual(new Set(['paint-violet']))
    expect(PALETTE.some((c) => c.token === 'paint-green')).toBe(false)
  })

  it('uses the same paint values as tokens.css', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8').toLowerCase()
    for (const p of PAINT_TONES) expect(css).toContain(`--${p.token}: ${p.hex.toLowerCase()};`)
  })
})
