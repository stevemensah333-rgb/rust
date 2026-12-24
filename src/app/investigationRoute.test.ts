import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { investigationLocations, OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'
import { db } from '../data/db'
import { loadExperimentSession, saveExperimentSession } from '../data/experimentSessions'
import { experimentReducer, initialExperimentState, type ExperimentAction } from '../sim/experiment'
import { labReturnFor, normaliseScope, resolveInvestigation } from './investigationRoute'
import {
  ENTRY_ORIGINS,
  parseExperimentId,
  parseExperimentOrigin,
  parseExperimentProfileId,
  type EntryOrigin,
} from './router'

const CLASS_A = 'student:class-a:ama'
const CLASS_B = 'student:class-b:ama'

describe('canonical route resolver (C02)', () => {
  it('every origin resolves an official ID to the same experiment and saved-attempt key', () => {
    for (const experimentId of OFFICIAL_EXPERIMENT_IDS) {
      for (const scope of ['explore', CLASS_A]) {
        const resolved = ENTRY_ORIGINS.map((origin) => resolveInvestigation({ target: { experimentId }, scope, origin }))
        const keys = new Set(resolved.map((r) => r?.sessionKey))
        expect(keys.size, `${experimentId}/${scope}`).toBe(1)
        expect(resolved.every((r) => r?.experimentId === experimentId && r.scope === scope)).toBe(true)
      }
    }
  })

  it('a town location resolves to the same attempt as its official ID', () => {
    for (const loc of investigationLocations) {
      const byLocation = resolveInvestigation({ target: { locationId: loc.id }, scope: CLASS_A, origin: 'town' })!
      const byId = resolveInvestigation({ target: { experimentId: byLocation.experimentId }, scope: CLASS_A, origin: 'student-hub' })!
      expect(byLocation.sessionKey).toBe(byId.sessionKey)
    }
  })

  it('the href round-trips through the router: same ID and scope, origin only as return context', () => {
    for (const origin of ENTRY_ORIGINS) {
      const { href } = resolveInvestigation({ target: { experimentId: 'poly-coat' }, scope: CLASS_A, origin })!
      expect(parseExperimentId(href)).toBe('poly-coat')
      expect(parseExperimentProfileId(href)).toBe(CLASS_A)
      expect(parseExperimentOrigin(href)).toBe(origin)
    }
  })

  it('separates independent and class learners, and two class profiles', () => {
    const key = (scope: string) => resolveInvestigation({ target: { experimentId: 'quick-silver' }, scope, origin: 'landing' })!.sessionKey
    expect(new Set([key('explore'), key(CLASS_A), key(CLASS_B)]).size).toBe(3)
  })

  it('never resolves legacy or unknown IDs as official investigations', () => {
    for (const experimentId of ['shipyard', 'bridge', 'pier', 'Poly-Coat', '']) {
      expect(resolveInvestigation({ target: { experimentId }, scope: 'explore', origin: 'town' })).toBeNull()
    }
  })

  it('falls back to Explore for a malformed scope rather than inventing a profile', () => {
    expect(normaliseScope('teacher')).toBe('explore')
    expect(normaliseScope('student:')).toBe('explore')
    expect(normaliseScope(CLASS_A)).toBe(CLASS_A)
  })

  it('ignores an unknown origin in a hand-edited link', () => {
    expect(parseExperimentOrigin('#/experiment/poly-coat?from=elsewhere')).toBeNull()
    expect(parseExperimentOrigin('#/mission/shipyard?from=town')).toBeNull()
  })

  it('return navigation follows the origin; with no origin it keeps the old behaviour', () => {
    expect(labReturnFor('town', 'explore').href).toBe('#/explore')
    // V3.2: a class learner's town is their own.
    expect(labReturnFor('town', CLASS_A).href).toBe(`#/explore?profile=${encodeURIComponent(CLASS_A)}`)
    expect(labReturnFor('teacher-preview', 'explore').href).toBe('#/teacher')
    expect(labReturnFor('challenge', 'explore').href).toBe('#/challenge/shipyard-anode')
    // From a challenge, back goes to the decision linked to this lab (V3.2: Exp1 → the pier).
    expect(labReturnFor('challenge', 'explore', 'fruit-juice-objective').href).toBe('#/challenge/shipyard-anode')
    expect(labReturnFor('challenge', 'explore', 'corrosion-exposure').href).toBe('#/challenge/pier-protection')
    expect(labReturnFor('challenge', CLASS_A, 'corrosion-exposure').href).toBe(`#/challenge/pier-protection?profile=${encodeURIComponent(CLASS_A)}`)
    expect(labReturnFor('student-hub', 'explore').href).toBe('#/student')
    expect(labReturnFor('student-hub', CLASS_A).href).toBe(`#/student?profile=${encodeURIComponent(CLASS_A)}`)
    // A03: a lab opened from Tasks returns to Tasks, in the same learner scope.
    expect(labReturnFor('tasks', 'explore').href).toBe('#/tasks')
    expect(labReturnFor('tasks', CLASS_A).href).toBe(`#/tasks?profile=${encodeURIComponent(CLASS_A)}`)
    expect(labReturnFor(null, 'explore').href).toBe('#/')
    expect(labReturnFor(null, CLASS_A).href).toBe(`#/student?profile=${encodeURIComponent(CLASS_A)}`)
  })
})

describe('one saved attempt across entry routes (C02, persistence)', () => {
  const def = experimentDefFor('corrosion-exposure')!
  const run = (actions: ExperimentAction[]) => actions.reduce((s, a) => experimentReducer(s, a, def), initialExperimentState(def))
  const midAttempt = () =>
    run([{ type: 'setVariable', id: 'medium', value: 'saltWater' }, { type: 'next' }, { type: 'predict', choiceId: 'peroxideSalt' }])

  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  async function openFrom(origin: EntryOrigin, scope: string) {
    const r = resolveInvestigation({ target: { experimentId: 'corrosion-exposure' }, scope, origin })!
    return (await loadExperimentSession(r.scope, def)).state
  }

  it('work started from the town resumes from the hub, catalogue, teacher preview and challenge', async () => {
    const fromTown = resolveInvestigation({ target: { locationId: 'harbour' }, scope: CLASS_A, origin: 'town' })!
    await saveExperimentSession(fromTown.scope, midAttempt())
    for (const origin of ENTRY_ORIGINS) {
      const s = await openFrom(origin, CLASS_A)
      expect(s.phase, origin).toBe('predict')
      expect(s.apparatus.medium, origin).toBe('saltWater')
      expect(s.attempt, origin).toBe(1)
    }
  })

  it('resolving and reopening never starts a new attempt or changes saved work', async () => {
    await saveExperimentSession(CLASS_A, midAttempt())
    const before = JSON.stringify((await loadExperimentSession(CLASS_A, def)).state)
    for (const origin of ENTRY_ORIGINS) await openFrom(origin, CLASS_A)
    expect(JSON.stringify((await loadExperimentSession(CLASS_A, def)).state)).toBe(before)
  })

  it("one class learner's attempt is invisible to another learner and to Explore", async () => {
    await saveExperimentSession(CLASS_A, midAttempt())
    expect((await openFrom('town', CLASS_B)).phase).toBe('setup')
    expect((await openFrom('town', 'explore')).phase).toBe('setup')
  })

  it('every investigation opens directly with no prior progress (no story lock)', async () => {
    for (const experimentId of OFFICIAL_EXPERIMENT_IDS) {
      const r = resolveInvestigation({ target: { experimentId }, scope: 'explore', origin: 'landing' })
      expect(r?.href, experimentId).toContain(`#/experiment/${experimentId}`)
    }
  })
})
