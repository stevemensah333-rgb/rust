import { describe, expect, it } from 'vitest'
import type { MissionProgress } from '../../data/schema'
import { backupCounts, continueHref, hasSavedProgress } from './landingProgress'

const record = (status: MissionProgress['status'], missionId = 'shipyard'): MissionProgress =>
  ({
    id: `explore:${missionId}`,
    profileId: 'explore',
    missionId,
    status,
    stars: status === 'solved' ? 2 : 0,
    predictions: [],
    checkpoint: null,
    updatedAt: 1,
    schemaVersion: 2,
  }) as unknown as MissionProgress

describe('landing progress actions', () => {
  it('has no saved progress while loading or with no records', () => {
    expect(hasSavedProgress(null)).toBe(false)
    expect(hasSavedProgress([])).toBe(false)
    expect(hasSavedProgress([record('in-progress')])).toBe(true)
    expect(hasSavedProgress([record('solved')])).toBe(true)
  })

  it('counts evidence in an official investigation as saved progress', () => {
    expect(hasSavedProgress(null, true)).toBe(true)
    expect(hasSavedProgress([], true)).toBe(true)
    expect(hasSavedProgress([], false)).toBe(false)
  })

  it('Start and Continue both enter the expedition hub (V3.1), never a single mission', () => {
    expect(continueHref()).toBe('#/explore')
  })

  it('counts what a backup would restore, for the confirmation preview', () => {
    expect(backupCounts({ data: { profiles: [{}], progress: [{}, {}, {}] } })).toEqual({ profiles: 1, progress: 3 })
    expect(backupCounts({ data: { profiles: [], progress: [] } })).toEqual({ profiles: 0, progress: 0 })
  })
})
