// V3.2 Task 8: the town's look is a pure function of one learner's evidence.
import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { PIER_DECISION, SHIPYARD_DECISION } from '../content/challenges'
import type { OfficialExperimentId } from '../content/investigations'
import { completeOfficially } from '../test/completionKit'
import type { TaskEvidenceInput } from '../tasks/projection'
import { db } from '../data/db'
import { saveExperimentSession } from '../data/experimentSessions'
import { loadTaskEvidence } from '../data/tasks'
import { saveTownChallenge } from '../data/townChallenges'
import { PIER_PROTECTION_CHALLENGE_ID, SHIPYARD_ANODE_CHALLENGE_ID, type TownChallengeRecord } from './challenge'
import { completingPlan, DEFAULT_TOWN_VISUAL, townVisualKey, townVisualState } from './restoration'

const done = (id: OfficialExperimentId) => completeOfficially(experimentDefFor(id)!)
const partial = (id: OfficialExperimentId) => {
  const d = experimentDefFor(id)!
  return completeOfficially(d, { only: [d.completion.conditions[0]!.id] })
}
const input = (over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput => ({ scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over })
const pier = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1, challengeId: 'pier-protection', completed: true, firstTryComplete: true, choiceId: 'galvanise', justificationId: 'zinc-corrodes-instead', attempts: 1, updatedAt: 1, ...over,
})
const shipyard = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1, challengeId: 'shipyard-anode', completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1, ...over,
})
const look = (over: Partial<TaskEvidenceInput> = {}) => townVisualState(input(over))

describe('townVisualState', () => {
  it('a learner with no evidence sees the default, rusty town', () => {
    expect(look()).toEqual(DEFAULT_TOWN_VISUAL)
    expect(DEFAULT_TOWN_VISUAL).toEqual({ pier: 'corroded', pierPlanUnknown: false, shipyardAnode: false, workshopSamples: false, marketCoatingStall: false })
  })

  it('uses the real challenge ids', () => {
    expect(PIER_PROTECTION_CHALLENGE_ID).toBe('pier-protection')
    expect(SHIPYARD_ANODE_CHALLENGE_ID).toBe('shipyard-anode')
  })

  it('draws each accepted pier plan, with each of its reasons', () => {
    const expected = { 'paint-coat': 'painted', galvanise: 'galvanised', 'zinc-anodes': 'anode' } as const
    for (const [plan, accepted] of Object.entries(PIER_DECISION.accepted)) {
      for (const reason of accepted!.reasons) {
        const v = look({ applications: { 'pier-protection': pier({ choiceId: plan, justificationId: reason }) } })
        expect(v.pier, `${plan} + ${reason}`).toBe(expected[plan as keyof typeof expected])
        expect(v.pierPlanUnknown).toBe(false)
      }
    }
  })

  it('draws the protection chosen in the Exp1 game, ahead of an older pier decision', () => {
    expect(look({ hullPlan: 'paint' }).pier).toBe('painted')
    expect(look({ hullPlan: 'zinc' }).pier).toBe('anode')
    expect(look({ hullPlan: 'current' }).pier).toBe('powered')
    const both = look({ hullPlan: 'paint', applications: { 'pier-protection': pier({ choiceId: 'seawater-rinse', attempts: 3 }) } })
    expect([both.pier, both.pierPlanUnknown]).toEqual(['painted', false])
  })

  it('keeps the pier rusty until the decision is done', () => {
    // Checked but not done: a wrong reason, or the seawater distractor.
    expect(look({ applications: { 'pier-protection': pier({ completed: false, firstTryComplete: false, choiceId: 'paint-coat', justificationId: 'harder-surface' }) } }).pier).toBe('corroded')
    expect(look({ applications: { 'pier-protection': pier({ completed: false, firstTryComplete: false, choiceId: 'seawater-rinse', justificationId: 'keeps-water-off' }) } }).pier).toBe('corroded')
    // Saved before checking anything.
    expect(look({ applications: { 'pier-protection': pier({ completed: false, firstTryComplete: false, choiceId: null, justificationId: null, attempts: 0 }) } })).toEqual(DEFAULT_TOWN_VISUAL)
  })

  it('a record saved before the keep-the-winning-plan ruling, done but with a later wrong pair, never draws that wrong plan', () => {
    // Done with galvanise, then checked again with zinc blocks for the wrong reason.
    const wrongReason = look({ applications: { 'pier-protection': pier({ choiceId: 'zinc-anodes', justificationId: 'keeps-water-off', attempts: 2 }) } })
    expect(wrongReason.pier).toBe('corroded')
    expect(wrongReason.pierPlanUnknown).toBe(true)
    // Then the seawater distractor.
    const distractor = look({ applications: { 'pier-protection': pier({ choiceId: 'seawater-rinse', justificationId: 'harder-surface', attempts: 3 }) } })
    expect(distractor.pier).toBe('corroded')
    expect(distractor.pierPlanUnknown).toBe(true)
    // Checking a plan that fits again shows it.
    expect(look({ applications: { 'pier-protection': pier({ choiceId: 'paint-coat', justificationId: 'keeps-water-off', attempts: 4 }) } }).pier).toBe('painted')
  })

  it('draws the shipyard anode only when the done decision chose the anode', () => {
    expect(look().shipyardAnode).toBe(false)
    expect(look({ applications: { 'shipyard-anode': shipyard() } }).shipyardAnode).toBe(true)
    // Not done: the anode with the wrong reason, or another plan.
    expect(look({ applications: { 'shipyard-anode': shipyard({ completed: false, firstTryComplete: false, justificationId: 'zinc-stronger' }) } }).shipyardAnode).toBe(false)
    expect(look({ applications: { 'shipyard-anode': shipyard({ completed: false, firstTryComplete: false, choiceId: 'copper-plate' }) } }).shipyardAnode).toBe(false)
    // Done, then a later wrong check: the anode is the only plan that can have completed it, so it stays.
    expect(Object.keys(SHIPYARD_DECISION.accepted)).toEqual(['zinc-anode'])
    expect(look({ applications: { 'shipyard-anode': shipyard({ choiceId: 'copper-plate', justificationId: 'seals-out-water', attempts: 2 }) } }).shipyardAnode).toBe(true)
  })

  it('the shipyard and the pier never draw each other', () => {
    const v = look({ applications: { 'shipyard-anode': shipyard() } })
    expect(v.pier).toBe('corroded')
    const w = look({ applications: { 'pier-protection': pier({ choiceId: 'zinc-anodes', justificationId: 'zinc-corrodes-instead' }) } })
    expect(w.pier).toBe('anode')
    expect(w.shipyardAnode).toBe(false)
  })

  it('shows the workshop display only after Exp2 is officially complete', () => {
    expect(look({ labSessions: { 'mr-copper-miss-sulfate': partial('mr-copper-miss-sulfate') } }).workshopSamples).toBe(false)
    expect(look({ labSessions: { 'mr-copper-miss-sulfate': done('mr-copper-miss-sulfate') } }).workshopSamples).toBe(true)
    // Another lab never shows it.
    expect(look({ labSessions: { 'poly-coat': done('poly-coat') } }).workshopSamples).toBe(false)
  })

  it('shows the market coating stall only after Exp4 is officially complete', () => {
    expect(look({ labSessions: { 'poly-coat': partial('poly-coat') } }).marketCoatingStall).toBe(false)
    expect(look({ labSessions: { 'poly-coat': done('poly-coat') } }).marketCoatingStall).toBe(true)
    expect(look({ labSessions: { 'mr-copper-miss-sulfate': done('mr-copper-miss-sulfate') } }).marketCoatingStall).toBe(false)
  })

  it('completing Exp1 or Exp3 alone changes no structure (the decision does)', () => {
    expect(look({ labSessions: { 'corrosion-exposure': done('corrosion-exposure'), 'fruit-juice-objective': done('fruit-juice-objective') } })).toEqual(DEFAULT_TOWN_VISUAL)
  })

  it('is deterministic, and its key changes only when the look does', () => {
    const ev = input({ labSessions: { 'poly-coat': done('poly-coat') }, applications: { 'pier-protection': pier() } })
    expect(townVisualState(ev)).toEqual(townVisualState(ev))
    expect(townVisualKey(townVisualState(ev))).toBe(townVisualKey(townVisualState(ev)))
    expect(townVisualKey(townVisualState(ev))).not.toBe(townVisualKey(DEFAULT_TOWN_VISUAL))
    const keys = new Set(
      (['corroded', 'painted', 'galvanised', 'anode', 'powered'] as const).map((p) => townVisualKey({ ...DEFAULT_TOWN_VISUAL, pier: p })),
    )
    expect(keys.size).toBe(5)
    // Words-only changes never rebuild the 3D town.
    expect(townVisualKey({ ...DEFAULT_TOWN_VISUAL, pierPlanUnknown: true })).toBe(townVisualKey(DEFAULT_TOWN_VISUAL))
  })

  it('completingPlan: null when not done or unknown', () => {
    expect(completingPlan('pier-protection', null)).toBeNull()
    expect(completingPlan('pier-protection', pier({ completed: false }))).toBeNull()
    expect(completingPlan('pier-protection', pier({ choiceId: 'seawater-rinse', attempts: 2 }))).toBeNull()
    expect(completingPlan('pier-protection', pier())).toBe('galvanise')
    expect(completingPlan('shipyard-anode', shipyard({ choiceId: 'paint-over-rust', attempts: 2 }))).toBe('zinc-anode')
  })
})

describe('townVisualState from saved records: scope isolation', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('one learner’s decisions and labs never change another learner’s town', async () => {
    const classScope = 'student:class-a:ada'
    await saveTownChallenge('explore', pier({ choiceId: 'paint-coat', justificationId: 'keeps-water-off' }))
    await saveTownChallenge(classScope, shipyard())
    await saveExperimentSession(classScope, done('poly-coat'))

    const explore = townVisualState(await loadTaskEvidence('explore'))
    const klass = townVisualState(await loadTaskEvidence(classScope))
    const other = townVisualState(await loadTaskEvidence('student:class-a:kofi'))

    expect(explore).toEqual({ ...DEFAULT_TOWN_VISUAL, pier: 'painted' })
    expect(klass).toEqual({ ...DEFAULT_TOWN_VISUAL, shipyardAnode: true, marketCoatingStall: true })
    expect(other).toEqual(DEFAULT_TOWN_VISUAL)
  })
})
