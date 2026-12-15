import { describe, expect, it } from 'vitest'
import { nominal, rangeOf } from './values'

const range = { low: 20, high: 30, unit: 'µm/y', source: 's', placeholder: false }
const single = { value: 12, unit: 'µm/y', source: 's', placeholder: false }

describe('sourced values', () => {
  it('uses the midpoint of a range as its nominal value', () => {
    expect(nominal(range)).toBe(25)
  })
  it('uses a single value as itself', () => {
    expect(nominal(single)).toBe(12)
  })
  it('gives a single value the range [v, v]', () => {
    expect(rangeOf(single)).toEqual([12, 12])
    expect(rangeOf(range)).toEqual([20, 30])
  })
})
