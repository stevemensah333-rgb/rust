import { describe, expect, it } from 'vitest'
import { town } from '../content/town'
import { EXPLORE_PROFILE_ID } from '../data/records'
import type { MissionProgress } from '../data/schema'
import { structureViews } from './townState'

function rec(missionId: string, status: MissionProgress['status'], stars: 0 | 1 | 2 | 3, profileId = EXPLORE_PROFILE_ID): MissionProgress {
  return { id: `${profileId}:${missionId}`, profileId, missionId, status, stars, checkpoint: null, predictions: [], updatedAt: 0, schemaVersion: 1 }
}
const get = (v: ReturnType<typeof structureViews>, id: string) => v.find((s) => s.structure.id === id)!

describe('structureViews', () => {
  it('with no progress every structure shows its unsolved level and Not started (coming soon for pier and market)', () => {
    const v = structureViews(town, [])
    expect(v).toHaveLength(5)
    for (const s of v) expect(s.level).toBe(s.structure.unsolvedLevel)
    expect(get(v, 'shipyard').label).toBe('Shipyard. Not started')
    expect(get(v, 'shipyard').href).toBe('#/mission/shipyard')
    expect(get(v, 'pier').label).toBe('Pier. Coming soon')
    expect(get(v, 'market').status).toBe('coming-soon')
  })
  it('a solved shipyard is at level 0 with its stars, and its label says Solved, 3 of 3 stars', () => {
    const s = get(structureViews(town, [rec('shipyard', 'solved', 3)]), 'shipyard')
    expect(s.level).toBe(0)
    expect(s.stars).toBe(3)
    expect(s.label).toBe('Shipyard. Solved, 3 of 3 stars')
  })
  it('a solved mission with no stars says just Solved', () => {
    expect(get(structureViews(town, [rec('bridge', 'solved', 0)]), 'bridge').label).toBe('Bridge. Solved')
  })
  it('an in-progress mission keeps the unsolved level and shows no stars', () => {
    const s = get(structureViews(town, [rec('bridge', 'in-progress', 2)]), 'bridge')
    expect(s.level).toBe(0.55)
    expect(s.stars).toBe(0)
    expect(s.label).toBe('Bridge. In progress')
  })
  it('progress for another profile or an unknown mission is ignored', () => {
    const v = structureViews(town, [rec('shipyard', 'solved', 3, 'someone'), rec('nope', 'solved', 3)])
    expect(get(v, 'shipyard').status).toBe('not-started')
    expect(v).toHaveLength(5)
  })
  it('coming-soon structures have no href even if a record exists', () => {
    const s = get(structureViews(town, [rec('pier', 'solved', 3)]), 'pier')
    expect(s.href).toBeNull()
    expect(s.status).toBe('coming-soon')
    expect(s.level).toBe(0.8)
  })
})
