import { describe, expect, it } from 'vitest'
import { strings } from '../../content/strings'
import { announcement } from './Voltmeter'

describe('voltmeter announcements', () => {
  it('announces the first reading when the circuit closes', () => {
    expect(announcement(null, 0.33)).toBe(strings.bench.announceReading('0.33'))
  })
  it('stays quiet while the circuit stays open', () => {
    expect(announcement(null, null)).toBeNull()
  })
  it('announces when the circuit opens', () => {
    expect(announcement(0.33, null)).toBe(strings.bench.announceOpen)
  })
  it('stays quiet for jitter under 0.05 V', () => {
    expect(announcement(0.33, 0.34)).toBeNull()
    expect(announcement(0.33, 0.29)).toBeNull()
  })
  it('announces a change of 0.05 V or more, up or down', () => {
    expect(announcement(0.3, 0.35)).toBe(strings.bench.announceReading('0.35'))
    expect(announcement(0.35, 0.3)).toBe(strings.bench.announceReading('0.30'))
  })
})
