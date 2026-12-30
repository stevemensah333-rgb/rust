// V3.2: route states are a pure function of the C16 projection.
import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { completeOfficially } from '../test/completionKit'
import { projectTasks, type TaskEvidenceInput } from '../tasks/projection'
import type { FieldObservationRecord } from '../tasks/fieldObservation'
import type { TownChallengeRecord } from './challenge'
import { hubModel } from './hub'
import { appliedExperiments, routeStates, walkedLegs } from './route'

const [E1, E2, E3, E4] = OFFICIAL_EXPERIMENT_IDS
const done = (id: OfficialExperimentId) => completeOfficially(experimentDefFor(id)!)
const partial = (id: OfficialExperimentId) => {
  const d = experimentDefFor(id)!
  return completeOfficially(d, { only: [d.completion.conditions[0]!.id] })
}
const input = (over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput => ({ scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over })
const states = (over: Partial<TaskEvidenceInput> = {}, opts = {}) => routeStates(projectTasks(input(over)), opts).map((r) => r.state)
const challenge = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1, challengeId: 'shipyard-anode', completed: true, firstTryComplete: false, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1, ...over,
})

describe('routeStates', () => {
  it('empty: stop 1 available and next, stops 2-6 locked by the previous stop', () => {
    const r = routeStates(projectTasks(input()))
    expect(r.map((s) => s.stop)).toEqual([1, 2, 3, 4, 5, 6])
    expect(r.map((s) => s.state)).toEqual(['available', 'locked', 'locked', 'locked', 'locked', 'locked'])
    expect(r.map((s) => s.isNext)).toEqual([true, false, false, false, false, false])
    expect(r[0]!.lockedBy).toBeUndefined()
    expect(r.slice(1).map((s) => s.lockedBy)).toEqual(OFFICIAL_EXPERIMENT_IDS.slice(0, 5))
  })

  it('an attempted Exp1 is in progress and Exp2 stays locked', () => {
    const r = routeStates(projectTasks(input({ labSessions: { [E1]: partial(E1) } })))
    expect(r[0]!.state).toBe('in-progress')
    expect(r[0]!.isNext).toBe(true)
    expect(r[1]!.state).toBe('locked')
  })

  it('completing Exp1 makes Exp2 available and next', () => {
    const r = routeStates(projectTasks(input({ labSessions: { [E1]: done(E1) } })))
    expect(r.map((s) => s.state).slice(0, 3)).toEqual(['completed', 'available', 'locked'])
    expect(r.map((s) => s.isNext).slice(0, 3)).toEqual([false, true, false])
  })

  it('an out-of-order completed Exp4 shows completed with no cascade', () => {
    const r = routeStates(projectTasks(input({ labSessions: { [E4]: done(E4) } })))
    expect(r.map((s) => s.state)).toEqual(['available', 'locked', 'locked', 'completed', 'available', 'locked'])
    // Stop 3 is not unlocked by stop 4 (no backward cascade); stop 5 follows its own previous stop.
    expect(r[0]!.isNext).toBe(true)
  })

  it('an in-progress lab is never locked', () => {
    expect(states({ labSessions: { [E3]: partial(E3) } })[2]).toBe('in-progress')
  })

  it('assigned labs are available even when the previous stop is not done', () => {
    const s = states({}, { assignedIds: [E3, E4] })
    expect(s).toEqual(['available', 'locked', 'available', 'available', 'locked', 'locked'])
    expect(states({}, { assignedIds: null })[2]).toBe('locked')
  })

  it('optional field and application tasks never change official states', () => {
    const obs: FieldObservationRecord = {
      version: 2, id: 'o1', profileId: 'explore', taskId: 'field:visible-corrosion', tags: ['visible-corrosion'], provenance: 'field-manual', description: 'TEST: flakes', confirmed: true,
      relatedExperimentId: 'corrosion-exposure', photo: null, classification: null, createdAt: 1,
    }
    expect(states({ fieldObservations: [obs] })).toEqual(states())
    expect(states({ applications: { 'shipyard-anode': challenge() } })).toEqual(states())
  })

  it('mastered only when completed and applied, for a lab with an application', () => {
    const labs = { [E3]: done(E3) }
    expect(states({ labSessions: labs })[2]).toBe('completed')
    expect(states({ labSessions: labs }, { applied: new Set([E3]) })[2]).toBe('mastered')
    // Applied without completing stays as the lab's own state.
    expect(states({}, { applied: new Set([E3]) })[2]).toBe('locked')
    // Exp1's protection decision is in its game: completed and applied is mastered.
    expect(states({ labSessions: { [E1]: done(E1) } }, { applied: new Set([E1]) })[0]).toBe('mastered')
    // Exp2 has no application: applied cannot make it mastered.
    expect(states({ labSessions: { [E2]: done(E2) } }, { applied: new Set([E2]) })[1]).toBe('completed')
  })

  it('a mastered stop counts as finished for isNext and unlocking', () => {
    const r = routeStates(projectTasks(input({ labSessions: { [E1]: done(E1), [E2]: done(E2), [E3]: done(E3) } })), { applied: new Set([E3]) })
    expect(r.map((s) => s.state).slice(0, 4)).toEqual(['completed', 'completed', 'mastered', 'available'])
    expect(r[3]!.isNext).toBe(true)
  })

  it('has no next stop when all six are complete', () => {
    const labSessions = Object.fromEntries(OFFICIAL_EXPERIMENT_IDS.map((id) => [id, done(id)]))
    expect(routeStates(projectTasks(input({ labSessions }))).some((s) => s.isNext)).toBe(false)
  })

  it('is pure and idempotent', () => {
    const p = projectTasks(input({ labSessions: { [E1]: done(E1) } }))
    const opts = { assignedIds: [E4], applied: new Set<string>() }
    expect(routeStates(p, opts)).toEqual(routeStates(p, opts))
  })
})

describe('appliedExperiments', () => {
  it('lists labs whose linked application is done', () => {
    expect([...appliedExperiments(projectTasks(input()))]).toEqual([])
    expect([...appliedExperiments(projectTasks(input({ applications: { 'shipyard-anode': challenge({ completed: false }) } })))]).toEqual([])
    expect([...appliedExperiments(projectTasks(input({ applications: { 'shipyard-anode': challenge() } })))]).toEqual([E3])
  })
})

describe('hubModel route fields', () => {
  it('carries route state, next and lockedBy, deriving applied from the projection', () => {
    const p = projectTasks(input({ labSessions: { [E1]: done(E1), [E2]: done(E2), [E3]: done(E3) }, applications: { 'shipyard-anode': challenge() } }))
    const locs = hubModel(p).locations
    expect(locs.map((l) => l.routeState)).toEqual(['completed', 'completed', 'mastered', 'available', 'locked', 'locked'])
    expect(locs.map((l) => l.isNext)).toEqual([false, false, false, true, false, false])
    expect(locs[5]!.lockedBy).toBe('quick-silver')
    expect(locs[0]!.lockedBy).toBeNull()
  })

  it('accepts class-assigned labs', () => {
    expect(hubModel(projectTasks(input()), { assignedIds: [E2] }).locations[1]!.routeState).toBe('available')
  })
})

describe('walkedLegs', () => {
  it('walks a leg only into a completed or mastered stop', () => {
    expect(walkedLegs(routeStates(projectTasks(input())))).toEqual([false, false, false, false, false])
    // Completing Exp1 walks nothing yet: the next leg leads into stop 2.
    expect(walkedLegs(routeStates(projectTasks(input({ labSessions: { [E1]: done(E1) } }))))).toEqual([false, false, false, false, false])
    const r = routeStates(projectTasks(input({ labSessions: { [E1]: done(E1), [E2]: done(E2), [E3]: done(E3) } })), { applied: new Set([E3]) })
    expect(walkedLegs(r)).toEqual([true, true, false, false, false])
    // An out-of-order completion walks only the leg into it; in progress never walks.
    expect(walkedLegs(routeStates(projectTasks(input({ labSessions: { [E4]: done(E4), [E2]: partial(E2) } }))))).toEqual([false, false, true, false, false])
  })
})
