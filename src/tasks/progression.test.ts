// V3.2 G03-G05: marks, achievements and ranks are pure functions of existing
// evidence. No grants are stored, nothing here can change the official 6/6.
import { describe, expect, it } from 'vitest'
import { achievements, ACHIEVEMENT_IDS } from '../content/achievements'
import { nextRankAfter, rankForCompleted, ranks } from '../content/ranks'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { experimentReducer, initialExperimentState, type ExperimentSessionState } from '../sim/experiment'
import { completeOfficially, correctAnswer, runCondition, wrongAnswer } from '../test/completionKit'
import type { TownChallengeRecord } from '../town/challenge'
import type { FieldObservationRecord } from './fieldObservation'
import { achievementsFor, marksFor, rankFor } from './progression'
import { projectTasks, type TaskEvidenceInput } from './projection'
import { appliedExperiments, routeStates } from '../town/route'

const def = (id: OfficialExperimentId) => experimentDefFor(id)!
const input = (over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput => ({ scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over })
const done = (id: OfficialExperimentId, opts = {}) => completeOfficially(def(id), opts)
const withLabs = (ids: OfficialExperimentId[]): TaskEvidenceInput =>
  input({ labSessions: Object.fromEntries(ids.map((id) => [id, done(id)])) })
const ids = (e: TaskEvidenceInput) => [...achievementsFor(e)].sort()

const obs = (over: Partial<FieldObservationRecord> = {}): FieldObservationRecord => ({
  version: 2, id: 'o1', profileId: 'explore', taskId: 'field:visible-corrosion', tags: ['visible-corrosion'],
  provenance: 'field-manual', description: 'TEST', confirmed: true, relatedExperimentId: 'corrosion-exposure',
  photo: null, classification: null, createdAt: 1, ...over,
})
const challenge = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1, challengeId: 'shipyard-anode', completed: true, firstTryComplete: false, choiceId: 'zinc-anode',
  justificationId: 'zinc-more-reactive', attempts: 2, updatedAt: 1, ...over,
})

/** A session that answered one explanation item (correct or not), reached through the real reducer. */
function answered(id: OfficialExperimentId, itemId: string, wrongFirst: boolean): ExperimentSessionState {
  const d = def(id)
  let s = initialExperimentState(d)
  s = runCondition(d, s, d.completion.conditions[0]!)
  s = experimentReducer(s, { type: 'next' }, d) // observe -> explain
  for (const item of d.explanation) {
    if (item.id === itemId) {
      if (wrongFirst) s = experimentReducer(s, { type: 'answerExplain', answer: wrongAnswer(item) }, d)
      s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(item) }, d)
      return s
    }
    s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(item) }, d)
  }
  throw new Error('item not found ' + itemId)
}
/** Same, but the target item is answered only wrongly (never correct). */
function onlyWrong(id: OfficialExperimentId, itemId: string): ExperimentSessionState {
  const d = def(id)
  let s = initialExperimentState(d)
  s = runCondition(d, s, d.completion.conditions[0]!)
  s = experimentReducer(s, { type: 'next' }, d)
  for (const item of d.explanation) {
    if (item.id === itemId) return experimentReducer(s, { type: 'answerExplain', answer: wrongAnswer(item) }, d)
    s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(item) }, d)
  }
  throw new Error('item not found')
}

describe('content', () => {
  it('has the eight achievements and six ranks, with plain text', () => {
    expect(achievements.map((a) => a.id)).toEqual([...ACHIEVEMENT_IDS])
    expect(achievements).toHaveLength(8)
    expect(ranks.map((r) => r.title)).toEqual(['Coastal Observer', 'Junior Investigator', 'Harbour Detective', 'Materials Explorer', 'Coast Guardian', 'Master of the Coast'])
    for (const a of achievements) expect(a.howToEarn.length).toBeGreaterThan(10)
  })
  it('every explanation item the rules name exists', () => {
    const all = OFFICIAL_EXPERIMENT_IDS.flatMap((id) => def(id).explanation.map((i) => i.id))
    for (const i of ['exposure-protect-choice', 'polycoat-protect-panel', 'fruit-juice-transfer-shipyard', 'exposure-observation-first', 'polycoat-observation-first']) expect(all).toContain(i)
  })
})

describe('rankFor', () => {
  it.each([[0, 'Coastal Observer'], [1, 'Junior Investigator'], [2, 'Harbour Detective'], [3, 'Materials Explorer'], [4, 'Materials Explorer'], [5, 'Coast Guardian'], [6, 'Master of the Coast']])(
    '%i completed -> %s', (n, title) => {
      expect(rankFor(withLabs(OFFICIAL_EXPERIMENT_IDS.slice(0, n) as OfficialExperimentId[])).title).toBe(title)
    })
  it('is not changed by visits, partial labs, achievements or the town application', () => {
    const partial = completeOfficially(def('corrosion-exposure'), { skipExplanation: true })
    const e = input({ labSessions: { 'corrosion-exposure': partial }, fieldObservations: [obs()], applications: { 'shipyard-anode': challenge() } })
    expect(rankFor(e).title).toBe('Coastal Observer')
  })
  it('rankForCompleted agrees with rankFor for every count; nextRankAfter walks the ladder and stops at the top', () => {
    for (let n = 0; n <= 6; n++) expect(rankForCompleted(n)).toBe(rankFor(withLabs(OFFICIAL_EXPERIMENT_IDS.slice(0, n) as OfficialExperimentId[])))
    expect(ranks.map((r) => nextRankAfter(r)?.id ?? null)).toEqual([...ranks.slice(1).map((r) => r.id), null])
  })
})

describe('marksFor', () => {
  it('has one entry per official lab; applied is null where no application exists', () => {
    const m = marksFor(input())
    expect(Object.keys(m)).toEqual([...OFFICIAL_EXPERIMENT_IDS])
    for (const id of OFFICIAL_EXPERIMENT_IDS) expect(m[id].completed).toBe(false)
    expect(m['fruit-juice-objective'].applied).toBe(false)
    for (const id of OFFICIAL_EXPERIMENT_IDS.filter((x) => x !== 'fruit-juice-objective' && x !== 'corrosion-exposure')) expect(m[id].applied).toBeNull()
  })
  it('completed follows the validator; applied follows the application record', () => {
    const m = marksFor(input({ labSessions: { 'fruit-juice-objective': done('fruit-juice-objective') }, applications: { 'shipyard-anode': challenge() } }))
    expect(m['fruit-juice-objective']).toEqual({ completed: true, applied: true })
  })
  it('an application alone never completes the lab and never changes the official count', () => {
    const e = input({ applications: { 'shipyard-anode': challenge() } })
    expect(marksFor(e)['fruit-juice-objective']).toEqual({ completed: false, applied: true })
    expect(projectTasks(e).official.completed).toBe(0)
    expect(rankFor(e).title).toBe('Coastal Observer')
  })
  it('an incomplete application is not applied', () => {
    expect(marksFor(input({ applications: { 'shipyard-anode': challenge({ completed: false, attempts: 1, choiceId: 'copper-plate', justificationId: 'zinc-stronger' }) } }))['fruit-juice-objective'].applied).toBe(false)
  })
  it('a lab that is only attempted is not completed', () => {
    const partial = completeOfficially(def('corrosion-exposure'), { skipExplanation: true })
    expect(marksFor(input({ labSessions: { 'corrosion-exposure': partial } }))['corrosion-exposure'].completed).toBe(false)
  })
})

describe('achievements', () => {
  it('none for no evidence', () => expect(ids(input())).toEqual([]))

  it('Keen observer: a met learner-note requirement; not a trial with no note', () => {
    expect(ids(withLabs(['corrosion-exposure']))).toContain('keen-observer')
    const d = def('corrosion-exposure')
    const noNote = experimentReducer(initialExperimentState(d), { type: 'setVariable', id: d.variables[0]!.id, value: true }, d)
    expect(ids(input({ labSessions: { 'corrosion-exposure': noNote } }))).not.toContain('keen-observer')
  })
  it.each([
    ['corrosion-detective', 'corrosion-exposure'],
    ['metal-master', 'mr-copper-miss-sulfate'],
    ['circuit-explorer', 'fruit-juice-objective'],
  ] as const)('%s: only when its lab is completed', (ach, lab) => {
    expect(ids(withLabs([lab]))).toContain(ach)
    expect(ids(input({ labSessions: { [lab]: completeOfficially(def(lab), { skipExplanation: true }) } }))).not.toContain(ach)
    const others = OFFICIAL_EXPERIMENT_IDS.filter((x) => x !== lab)
    expect(ids(withLabs(others as OfficialExperimentId[]))).not.toContain(ach)
  })

  it('Protection specialist: protection item answered correctly (even after a wrong first answer)', () => {
    expect(ids(input({ labSessions: { 'corrosion-exposure': answered('corrosion-exposure', 'exposure-protect-choice', false) } }))).toContain('protection-specialist')
    expect(ids(input({ labSessions: { 'corrosion-exposure': answered('corrosion-exposure', 'exposure-protect-choice', true) } }))).toContain('protection-specialist')
    expect(ids(input({ labSessions: { 'poly-coat': answered('poly-coat', 'polycoat-protect-panel', false) } }))).toContain('protection-specialist')
    expect(ids(input({ labSessions: { 'fruit-juice-objective': answered('fruit-juice-objective', 'fruit-juice-transfer-shipyard', false) } }))).toContain('protection-specialist')
  })
  it('Protection specialist: a completed application earns it; wrong-only answer or an unfinished decision does not', () => {
    expect(ids(input({ applications: { 'shipyard-anode': challenge() } }))).toContain('protection-specialist')
    expect(ids(input({ applications: { 'shipyard-anode': challenge({ completed: false, attempts: 1, choiceId: 'copper-plate', justificationId: 'zinc-stronger' }) } }))).not.toContain('protection-specialist')
    expect(ids(input({ labSessions: { 'corrosion-exposure': onlyWrong('corrosion-exposure', 'exposure-protect-choice') } }))).not.toContain('protection-specialist')
  })

  it('Field researcher: own confirmed observation (manual or photo); not curated, unconfirmed or none', () => {
    expect(ids(input({ fieldObservations: [obs()] }))).toContain('field-researcher')
    expect(ids(input({ fieldObservations: [obs({ provenance: 'field-photo' })] }))).toContain('field-researcher')
    expect(ids(input({ fieldObservations: [obs({ provenance: 'curated-example' })] }))).not.toContain('field-researcher')
    expect(ids(input({ fieldObservations: [obs({ confirmed: false })] }))).not.toContain('field-researcher')
    expect(ids(input())).not.toContain('field-researcher')
  })

  it('Field researcher: another learner\'s confirmed observation in the list does not earn it', () => {
    const foreign = obs({ id: 'o-other', profileId: 'student:other' })
    expect(ids(input({ scope: 'explore', fieldObservations: [foreign] }))).not.toContain('field-researcher')
    expect(ids(input({ scope: 'student:other', fieldObservations: [foreign] }))).toContain('field-researcher')
  })

  it('Scientific thinker: a graded prediction and the observation-first item correct in one session', () => {
    expect(ids(input({ labSessions: { 'corrosion-exposure': answered('corrosion-exposure', 'exposure-observation-first', false) } }))).toContain('scientific-thinker')
    expect(ids(input({ labSessions: { 'poly-coat': answered('poly-coat', 'polycoat-observation-first', true) } }))).toContain('scientific-thinker')
  })
  it('Scientific thinker: wrong prediction still counts; item wrong-only or no prediction does not', () => {
    const wrongPrediction = answered('corrosion-exposure', 'exposure-observation-first', false)
    const wrongPred = { ...wrongPrediction, predictionHistory: wrongPrediction.predictionHistory.map((p) => ({ ...p, grade: 'wrong' as const })) }
    expect(ids(input({ labSessions: { 'corrosion-exposure': wrongPred } }))).toContain('scientific-thinker')
    expect(ids(input({ labSessions: { 'corrosion-exposure': onlyWrong('corrosion-exposure', 'exposure-observation-first') } }))).not.toContain('scientific-thinker')
    const noPred = { ...wrongPrediction, predictionHistory: [], prediction: null }
    expect(ids(input({ labSessions: { 'corrosion-exposure': noPred } }))).not.toContain('scientific-thinker')
  })

  it('Harbour protector: not earned by the shipyard, or by the labs alone', () => {
    expect(ids(input({ applications: { 'shipyard-anode': challenge() } }))).not.toContain('harbour-protector')
    expect(ids(withLabs([...OFFICIAL_EXPERIMENT_IDS]))).not.toContain('harbour-protector')
  })

  it('a wrong first answer then correct (completion with misses) still earns lab achievements', () => {
    const e = input({ labSessions: { 'corrosion-exposure': done('corrosion-exposure', { missFirst: ['exposure-protect-choice', 'exposure-observation-first'] }) } })
    expect(ids(e)).toEqual(expect.arrayContaining(['corrosion-detective', 'protection-specialist', 'scientific-thinker', 'keen-observer']))
  })
  it('is idempotent, and a replayed or re-imported (cloned) evidence gives identical sets', () => {
    const e = input({ labSessions: { 'corrosion-exposure': done('corrosion-exposure') }, fieldObservations: [obs()], applications: { 'shipyard-anode': challenge() } })
    const clone = structuredClone(e)
    expect(ids(e)).toEqual(ids(e))
    expect(ids(clone)).toEqual(ids(e))
    expect(ids({ ...clone, fieldObservations: [...clone.fieldObservations, ...clone.fieldObservations] })).toEqual(ids(e))
    expect(marksFor(clone)).toEqual(marksFor(e))
    expect(rankFor(clone)).toEqual(rankFor(e))
  })
  it('isolates learners: evidence in one scope does not appear in another', () => {
    const explore = input({ scope: 'explore', labSessions: { 'corrosion-exposure': done('corrosion-exposure') }, fieldObservations: [obs()] })
    const student = input({ scope: 'student:amy' })
    expect(ids(student)).toEqual([])
    expect(rankFor(student).title).toBe('Coastal Observer')
    expect(ids(explore).length).toBeGreaterThan(0)
  })
  it('does not use the canonical first-try mastered status', () => {
    const missed = ids(withLabs(['corrosion-exposure']))
    const first = ids(input({ labSessions: { 'corrosion-exposure': done('corrosion-exposure', { missFirst: ['exposure-protect-choice'] }) } }))
    expect(first).toEqual(expect.arrayContaining(['corrosion-detective']))
    expect(missed).toContain('corrosion-detective')
  })
})

describe('Exp1’s protection decision: in its game, or a pier decision saved before v3', () => {
  const pier = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
    version: 1, challengeId: 'pier-protection', completed: true, firstTryComplete: false,
    choiceId: 'zinc-anodes', justificationId: 'zinc-corrodes-instead', attempts: 2, updatedAt: 1, ...over,
  })

  it('Harbour protector: earned by a completed pier decision, with any defensible plan', () => {
    const lab = { 'corrosion-exposure': done('corrosion-exposure') }
    expect(ids(input({ labSessions: lab, applications: { 'pier-protection': pier() } }))).toContain('harbour-protector')
    expect(ids(input({ labSessions: lab, applications: { 'pier-protection': pier({ choiceId: 'paint-coat', justificationId: 'keeps-water-off' }) } }))).toContain('harbour-protector')
    // An unfinished decision does not earn it; extra attempts never cost it.
    expect(ids(input({ labSessions: lab, applications: { 'pier-protection': pier({ completed: false }) } }))).not.toContain('harbour-protector')
    expect(ids(input({ labSessions: lab, applications: { 'pier-protection': pier({ attempts: 9 }) } }))).toContain('harbour-protector')
    // It is also a protection decision.
    expect(ids(input({ applications: { 'pier-protection': pier() } }))).toContain('protection-specialist')
  })

  it('a plan that reached harbour in the game earns the same mark and achievements', () => {
    const e = input({ labSessions: { 'corrosion-exposure': done('corrosion-exposure') }, hullPlan: 'paint' })
    expect(ids(e)).toContain('harbour-protector')
    expect(ids(input({ hullPlan: 'current' }))).toEqual(expect.arrayContaining(['harbour-protector', 'protection-specialist']))
    expect(marksFor(e)['corrosion-exposure']).toEqual({ completed: true, applied: true })
  })

  it('Exp1 marks: Completed and Applied in town; the route reads Mastered only with both', () => {
    const lab = { 'corrosion-exposure': done('corrosion-exposure') }
    expect(marksFor(input())['corrosion-exposure']).toEqual({ completed: false, applied: false })
    expect(marksFor(input({ labSessions: lab }))['corrosion-exposure']).toEqual({ completed: true, applied: false })
    const both = input({ labSessions: lab, applications: { 'pier-protection': pier() } })
    expect(marksFor(both)['corrosion-exposure']).toEqual({ completed: true, applied: true })
    const route = (e: TaskEvidenceInput) => {
      const p = projectTasks(e)
      return routeStates(p, { applied: appliedExperiments(p) })[0]!.state
    }
    expect(route(input({ labSessions: lab }))).toBe('completed')
    expect(route(both)).toBe('mastered')
    // Labs without an application still top out at Completed.
    expect(marksFor(both)['poly-coat'].applied).toBeNull()
  })

  it('never changes 6/6 or the rank', () => {
    const lab = { 'corrosion-exposure': done('corrosion-exposure') }
    const without = input({ labSessions: lab })
    const withPier = input({ labSessions: lab, applications: { 'pier-protection': pier() } })
    expect(projectTasks(withPier).official).toEqual(projectTasks(without).official)
    expect(rankFor(withPier)).toEqual(rankFor(without))
  })

})

describe('gating the shipyard (owner ruling, 24 Dec) leaves earned work alone', () => {
  it('a saved shipyard decision still gives its Applied mark, Protection specialist and Mastered with Exp3', () => {
    const e = input({ labSessions: { 'fruit-juice-objective': done('fruit-juice-objective') }, applications: { 'shipyard-anode': challenge() } })
    expect(marksFor(e)['fruit-juice-objective']).toEqual({ completed: true, applied: true })
    expect(ids(e)).toContain('protection-specialist')
    const p = projectTasks(e)
    expect(routeStates(p, { applied: appliedExperiments(p) })[2]!.state).toBe('mastered')
    // Saved before Exp3 was completed: still counted as applied.
    expect(marksFor(input({ applications: { 'shipyard-anode': challenge() } }))['fruit-juice-objective'].applied).toBe(true)
  })
})
