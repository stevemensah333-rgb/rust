import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio, relativeLuminance, wcag } from './contrast'
import { PALETTE, TEXT_PAIRS } from './palette'

describe('WCAG 2.1 contrast', () => {
  it('gives black on white 21:1 and a colour on itself 1:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 6)
    expect(contrastRatio('#1E6FA8', '#1E6FA8')).toBeCloseTo(1, 6)
  })

  it('matches known values: #767676 on white just passes AA, #777777 just fails', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio('#777777', '#FFFFFF')).toBeLessThan(4.5)
  })

  it('is symmetric and accepts lower-case hex', () => {
    expect(contrastRatio('#bfe6ee', '#102a3c')).toBeCloseTo(contrastRatio('#102A3C', '#BFE6EE'), 10)
  })

  it('uses the sRGB luminance formula', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 10)
    expect(relativeLuminance('#000000')).toBe(0)
  })

  it('grades AA: 4.5 for body text, 3 for large text and interface graphics', () => {
    expect(wcag(4.5)).toEqual({ normalText: true, largeText: true, graphics: true })
    expect(wcag(3.2)).toEqual({ normalText: false, largeText: true, graphics: true })
    expect(wcag(2.9)).toEqual({ normalText: false, largeText: false, graphics: false })
  })
})

describe('the Rust Coast palette', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8')

  it('defines every palette colour as a CSS variable with the same value', () => {
    for (const c of PALETTE) {
      expect(css.toLowerCase()).toContain(`--${c.token}: ${c.hex.toLowerCase()};`)
    }
  })

  it('keeps the design §9 values exactly', () => {
    const byToken = Object.fromEntries(PALETTE.map((c) => [c.token, c.hex.toUpperCase()]))
    expect(byToken).toMatchObject({
      harbour: '#1E6FA8',
      spray: '#BFE6EE',
      sand: '#F2D7A0',
      galvanized: '#8FA3B0',
      'rust-1': '#E8A15B',
      'rust-2': '#C8632A',
      'rust-3': '#8A3A1C',
      'rust-4': '#4A2312',
      'zinc-spark': '#3FE0C5',
    })
  })

  it('passes AA for body text on every text pairing the interface uses', () => {
    const failing = TEXT_PAIRS.filter((p) => !wcag(contrastRatio(p.fg, p.bg)).normalText).map((p) => p.name)
    expect(failing).toEqual([])
  })
})
