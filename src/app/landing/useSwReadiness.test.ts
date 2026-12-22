import { describe, expect, it } from 'vitest'
import { swReadinessFrom } from './useSwReadiness'

describe('swReadinessFrom', () => {
  it('the portable file (file://) is standalone: complete already, nothing to install', () => {
    expect(swReadinessFrom({ standalone: true, supported: true, installing: false, active: false, installFailed: false })).toBe('standalone')
    // Even a stray registration state cannot override it: service workers
    // do not run from file://, so there is no install to wait for.
    expect(swReadinessFrom({ standalone: true, supported: false, installing: true, active: true, installFailed: true })).toBe('standalone')
  })

  it('an activated worker means the precache completed: ready, even uncontrolled yet', () => {
    expect(swReadinessFrom({ standalone: false, supported: true, installing: false, active: true, installFailed: false })).toBe('ready')
    // A later failed update must not downgrade a working active copy.
    expect(swReadinessFrom({ standalone: false, supported: true, installing: false, active: true, installFailed: true })).toBe('ready')
  })

  it('a first install in flight is preparing, never ready', () => {
    expect(swReadinessFrom({ standalone: false, supported: true, installing: true, active: false, installFailed: false })).toBe('preparing')
  })

  it('an interrupted first install (redundant, nothing active) is failed, not ready', () => {
    expect(swReadinessFrom({ standalone: false, supported: true, installing: false, active: false, installFailed: true })).toBe('failed')
  })

  it('no registration yet, or no service-worker support, still needs an online visit', () => {
    expect(swReadinessFrom({ standalone: false, supported: true, installing: false, active: false, installFailed: false })).toBe('needed')
    expect(swReadinessFrom({ standalone: false, supported: false, installing: false, active: false, installFailed: true })).toBe('needed')
  })
})
