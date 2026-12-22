import { describe, expect, it } from 'vitest'
import { swReadinessFrom } from './useSwReadiness'

describe('swReadinessFrom', () => {
  it('an activated worker means the precache completed: ready, even uncontrolled yet', () => {
    expect(swReadinessFrom({ supported: true, installing: false, active: true, installFailed: false })).toBe('ready')
    // A later failed update must not downgrade a working active copy.
    expect(swReadinessFrom({ supported: true, installing: false, active: true, installFailed: true })).toBe('ready')
  })

  it('a first install in flight is preparing, never ready', () => {
    expect(swReadinessFrom({ supported: true, installing: true, active: false, installFailed: false })).toBe('preparing')
  })

  it('an interrupted first install (redundant, nothing active) is failed, not ready', () => {
    expect(swReadinessFrom({ supported: true, installing: false, active: false, installFailed: true })).toBe('failed')
  })

  it('no registration yet, or no service-worker support, still needs an online visit', () => {
    expect(swReadinessFrom({ supported: true, installing: false, active: false, installFailed: false })).toBe('needed')
    expect(swReadinessFrom({ supported: false, installing: false, active: false, installFailed: true })).toBe('needed')
  })
})
