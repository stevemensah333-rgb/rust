import { describe, expect, it } from 'vitest'
import { town } from '../content/town'
import { EXPLORE_PROFILE_ID } from '../data/records'
import type { MissionProgress } from '../data/schema'
import { characters } from '../content/characters'
import { townMentor } from '../content/dialogue'
import { mentorLine, mentorMoment, restoredCount, structureViews } from './townState'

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
    expect(s.level).toBe(0.86)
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
    expect(s.level).toBe(0.95)
  })
})

describe('restoredCount', () => {
  it('counts solved playable places out of the playable ones', () => {
    expect(restoredCount(structureViews(town, []))).toEqual({ done: 0, total: 3 })
    expect(restoredCount(structureViews(town, [rec('shipyard', 'solved', 2)]))).toEqual({ done: 1, total: 3 })
    expect(restoredCount(structureViews(town, [rec('shipyard', 'in-progress', 0)]))).toEqual({ done: 0, total: 3 })
    const all = ['shipyard', 'bridge', 'pipeline'].map((id) => rec(id, 'solved', 1))
    expect(restoredCount(structureViews(town, all))).toEqual({ done: 3, total: 3 })
  })
  it('ignores another profile and coming-soon places', () => {
    expect(restoredCount(structureViews(town, [rec('shipyard', 'solved', 2, 'someone'), rec('pier', 'solved', 3)]))).toEqual({ done: 0, total: 3 })
  })
})

describe('town challenge extras', () => {
  const done = { completedChallenges: new Set(['shipyard-anode']) }
  it('the shipyard carries its challenge link alongside the mission link, open by default', () => {
    const v = structureViews(town, [])
    const s = get(v, 'shipyard')
    expect(s.href).toBe('#/mission/shipyard')
    expect(s.challengeHref).toBe('#/challenge/shipyard-anode')
    expect(s.challengeCompleted).toBe(false)
    expect(s.label).toBe('Shipyard. Not started')
    for (const other of ['bridge', 'pipeline', 'pier', 'market']) {
      expect(get(v, other).challengeHref ?? null).toBeNull()
    }
  })
  it('a recorded completion marks the label but leaves mission status and rust level untouched', () => {
    const s = get(structureViews(town, [], done), 'shipyard')
    expect(s.challengeCompleted).toBe(true)
    expect(s.label).toBe('Shipyard. Not started · Town challenge protected')
    expect(s.level).toBe(0.9)
    expect(s.status).toBe('not-started')
    expect(restoredCount(structureViews(town, [], done))).toEqual({ done: 0, total: 3 })
  })
  it('Ama reports the protected shipyard until its mission is solved, then moves on', () => {
    expect(mentorMoment(structureViews(town, [], done))).toBe('shipyardProtected')
    expect(mentorLine(structureViews(town, [], done))).toMatch(/zinc block is wasting/)
    expect(mentorMoment(structureViews(town, [rec('shipyard', 'solved', 2)], done))).toBe('bridge')
  })
})

describe('mentorLine', () => {
  const L = townMentor.lines
  it('points at the first unsolved playable place, in order, and says well done when all three are solved', () => {
    expect(mentorLine(structureViews(town, []))).toBe(L.shipyard)
    expect(mentorLine(structureViews(town, [rec('shipyard', 'in-progress', 0)]))).toBe(L.shipyard)
    expect(mentorLine(structureViews(town, [rec('shipyard', 'solved', 2)]))).toBe(L.bridge)
    const all = ['shipyard', 'bridge', 'pipeline'].map((id) => rec(id, 'solved', 1))
    expect(mentorLine(structureViews(town, all))).toBe(L.allSolved)
  })
  it('with the shipyard and bridge solved, the pipeline is next (not the bridge)', () => {
    const v = structureViews(town, [rec('shipyard', 'solved', 2), rec('bridge', 'solved', 1)])
    expect(mentorMoment(v)).toBe('pipeline')
    expect(mentorLine(v)).toBe(L.pipeline)
    expect(mentorLine(v)).not.toMatch(/bridge is next/i)
  })
  it('an earlier unsolved place comes first: with only the bridge solved, the shipyard is still next', () => {
    expect(mentorMoment(structureViews(town, [rec('bridge', 'solved', 3)]))).toBe('shipyard')
    expect(mentorMoment(structureViews(town, [rec('shipyard', 'solved', 3), rec('pipeline', 'solved', 3)]))).toBe('bridge')
  })
  it('the lines are the agreed copy, spoken by Engineer Ama, with a line for every place', () => {
    expect(characters.find((c) => c.id === townMentor.characterId)?.name).toBe('Engineer Ama')
    expect(L.shipyard).toBe("The shipyard's boat is rusting through. Start there.")
    expect(L.bridge).toBe('The boat is safe. The bridge is next, when its mission is ready.')
    expect(L.allSolved).toBe('Every place is restored. Well done.')
    for (const s of town.structures) expect(L[s.id]).toBeTruthy()
  })
})
