import { describe, expect, it } from 'vitest'
import { missions } from '../content/missions'
import { stripLevels } from './rust'

const mission = missions.find((m) => m.id === 'shipyard')!
const base = { mission, slots: ['Fe', 'Cu'] as const, years: 20 }

describe('stripLevels', () => {
  it('rusts steel and not copper in a closed steel–copper circuit', () => {
    const [fe, cu] = stripLevels({ ...base, slots: ['Fe', 'Cu'], closed: true })
    expect(fe).toBeGreaterThan(0.2)
    expect(cu).toBe(0)
  })

  it('has no rust at 0 years', () => {
    expect(stripLevels({ ...base, closed: true, years: 0 })).toEqual([0, 0])
  })

  it('unclipping a wire does not make rust disappear', () => {
    const closed = stripLevels({ ...base, closed: true })
    const open = stripLevels({ ...base, closed: false })
    expect(open[0]).toBeGreaterThan(0)
    // Open, steel rusts on its own: slower than coupled to copper, but never back to clean.
    expect(open[0]).toBeLessThanOrEqual(closed[0])
    expect(open[0]).toBeLessThan(1) // 20 years open is not yet fully gone, so the strip still tells the story
  })

  it('only steel shows rust; copper stays clean open or closed', () => {
    for (const closed of [true, false]) {
      for (const years of [1, 20, 50]) {
        expect(stripLevels({ ...base, slots: ['Fe', 'Cu'], closed, years })[1]).toBe(0)
        expect(stripLevels({ ...base, slots: ['Cu', 'Fe'], closed, years })[0]).toBe(0)
        expect(stripLevels({ ...base, slots: ['Zn', 'Al'], closed, years })).toEqual([0, 0])
      }
    }
  })

  it('leaves an empty slot clean', () => {
    expect(stripLevels({ ...base, slots: [null, null], closed: false })).toEqual([0, 0])
  })
})
