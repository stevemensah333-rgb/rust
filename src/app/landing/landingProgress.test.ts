import { describe, expect, it } from 'vitest'
import { backupCounts, continueHref } from './landingProgress'

describe('landing progress actions', () => {
  it('Start and Continue both enter the expedition hub (V3.1), never a single lab', () => {
    expect(continueHref()).toBe('#/explore')
  })

  it('counts what a backup would restore, for the confirmation preview', () => {
    expect(backupCounts({ data: { profiles: [{}], experimentSessions: [{}, {}, {}] } })).toEqual({ profiles: 1, progress: 3 })
    expect(backupCounts({ data: { profiles: [] } })).toEqual({ profiles: 0, progress: 0 })
  })
})
