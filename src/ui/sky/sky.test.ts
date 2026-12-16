import { describe, expect, it } from 'vitest'
import { describeTime, skyAt } from './sky'
import { daysAtDial } from '../../sim'

describe('skyAt', () => {
  it('sweeps morning → noon → dusk → night forty times across the dial', () => {
    const order = ['morning', 'noon', 'dusk', 'night']
    // Mid-point of each quarter of each of the 40 cycles.
    for (let cycle = 0; cycle < 40; cycle++) {
      order.forEach((phase, q) => {
        expect(skyAt((cycle + q / 4 + 0.125) / 40).phase).toBe(phase)
      })
    }
    expect(skyAt(0).phase).toBe('morning')
    expect(skyAt(1).phase).toBe('morning') // 40 whole turns end where they began
  })

  it('uses only palette tints, never the rust ramp', () => {
    const tints = new Set<string>()
    for (let i = 0; i <= 400; i++) tints.add(skyAt(i / 400).tint)
    expect(tints.size).toBe(4)
    for (const t of tints) expect(t).toMatch(/^var\(--(spray|paper|sand|harbour)\)$/)
  })

  it('treats NaN and out-of-range dials as the ends', () => {
    expect(skyAt(Number.NaN).phase).toBe('morning')
    expect(skyAt(-3).phase).toBe('morning')
    expect(skyAt(7).phase).toBe('morning')
  })
})

describe('describeTime', () => {
  it.each([
    [0, '1 day'],
    [0.5, '4 months'],
    [1, '50 years'],
    [0.2, '7 days'],
    [0.9, '19 years'],
  ])('describes dial %s as %s', (dial, words) => {
    expect(describeTime(daysAtDial(dial))).toBe(words)
  })

  it('uses singular and plural correctly', () => {
    expect(describeTime(1)).toBe('1 day')
    expect(describeTime(2)).toBe('2 days')
    expect(describeTime(30.4375)).toBe('1 month')
    expect(describeTime(365.25)).toBe('1 year')
    expect(describeTime(360)).toBe('1 year') // 12 months rounds up to a year
    expect(describeTime(2 * 365.25)).toBe('2 years')
  })
})
