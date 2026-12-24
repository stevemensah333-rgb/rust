// Exp1 rules version 2 (owner ruling, 23 Dec 2026): a learner note at the
// 15–20-minute look, written before the guide example. New trials are stamped
// with the rules version; trials saved before the change carry no stamp and
// keep the old rules. These tests drive the real definitions through the real
// reducer. "Old" sessions are made with the definition as it was before the
// change (no 15–20-minute note, no rules version), so they are exactly what a
// learner's device holds today. No science is asserted.
import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../content/experimentDefs'
import type { ExperimentDefinition } from '../content/types'
import { completeOfficially, passExplanation, runCondition } from '../test/completionKit'
import {
  attemptRulesVersion,
  evaluateCompletion,
  explanationOpen,
  guideExampleOpen,
  hiddenGuideChannels,
  missedLookNote,
  noteBeforeExampleChannel,
  pendingLookNote,
} from './completion'
import {
  experimentReducer,
  fromSessionCheckpoint,
  initialExperimentState,
  toSessionCheckpoint,
  type ExperimentAction,
  type ExperimentSessionState,
} from './experiment'

const exp1 = experimentDefs.find((d) => d.experimentId === 'corrosion-exposure')!
const NOTE = 'fifteen-twenty-look'

/** Exp1 exactly as it was before rules version 2. */
const oldExp1: ExperimentDefinition = {
  ...exp1,
  channels: exp1.channels.filter((c) => c.id !== NOTE),
  completion: {
    ...exp1.completion,
    rulesVersion: undefined,
    conditions: exp1.completion.conditions.map((c) => ({ ...c, evidence: c.evidence.filter((e) => e.channelId !== NOTE) })),
  },
}

const run = (def: ExperimentDefinition, s: ExperimentSessionState, actions: ExperimentAction[]) =>
  actions.reduce((acc, a) => experimentReducer(acc, a, def), s)
const condition = (id: string) => exp1.completion.conditions.find((c) => c.id === id)!
const stamps = (s: ExperimentSessionState) => s.checkpoints.filter((c) => c.kind === 'trial').map((c) => c.rulesVersion)
/** Saved, then loaded back with the current definition, the way a learner's device reloads. */
const reload = (s: ExperimentSessionState, version = 5) =>
  fromSessionCheckpoint({ ...JSON.parse(JSON.stringify(toSessionCheckpoint(s))), version }, exp1)!

/** One trial for a liquid on the current rules, notes at the initial and 5-minute looks, then the clock to `minutes`. */
function newTrial(s: ExperimentSessionState, medium: string, minutes: number, lateNote?: string): ExperimentSessionState {
  s = run(exp1, s, [
    { type: 'setVariable', id: 'medium', value: medium },
    { type: 'next' },
    { type: 'predict', choiceId: 'peroxideSalt' },
    { type: 'next' },
    { type: 'recordObservation', channelId: 'initial-look', text: 'TEST NOTE', certainty: 'observed' },
    { type: 'advanceTime', minutes: 5 },
    { type: 'recordObservation', channelId: 'five-minute-look', text: 'TEST NOTE', certainty: 'observed' },
    { type: 'advanceTime', minutes },
  ])
  if (lateNote !== undefined) {
    s = run(exp1, s, [{ type: 'recordObservation', channelId: NOTE, text: lateNote, certainty: lateNote === '' ? 'not-observed' : 'observed' }])
  }
  return run(exp1, s, [{ type: 'next' }])
}

describe('stamping: only new Exp1 trials carry the rules version', () => {
  it('a new trial is stamped at every look it reaches, and nothing else is', () => {
    const s = completeOfficially(exp1)
    expect(stamps(s).length).toBeGreaterThan(0)
    expect(stamps(s).every((v) => v === 2)).toBe(true)
    expect(s.checkpoints.filter((c) => c.kind !== 'trial').every((c) => c.rulesVersion === undefined)).toBe(true)
  })

  it('a trial started under the old rules stays unstamped to its last look', () => {
    // Old device: the trial ran and reached the 5-minute look before the update.
    let s = run(oldExp1, initialExperimentState(oldExp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 5 },
    ])
    s = reload(s)
    // After the update the same trial moves on to 15 minutes: it keeps the old rules.
    s = run(exp1, s, [{ type: 'advanceTime', minutes: 15 }])
    expect(stamps(s)).toEqual([undefined, undefined, undefined])
    expect(attemptRulesVersion(exp1, s, 1)).toBe(1)
    // The next trial is new, so it is stamped.
    s = run(exp1, s, [{ type: 'next' }, { type: 'retry' }])
    expect(attemptRulesVersion(exp1, s, 2)).toBe(2)
    s = newTrial(s, 'saltWater', 15)
    expect(stamps(s).slice(3)).toEqual([2, 2, 2])
  })

  it('loading, migrating or restoring never writes a stamp onto saved trials', () => {
    const old = completeOfficially(oldExp1)
    for (const version of [5, 4]) expect(stamps(reload(old, version)).every((v) => v === undefined)).toBe(true)
    const v3 = { ...JSON.parse(JSON.stringify(toSessionCheckpoint(old))), version: 3 }
    for (const k of ['explainAttempts', 'lastFeedback', 'reflection']) delete v3.state[k]
    const fromV3 = fromSessionCheckpoint(v3, exp1)!
    expect(fromV3).not.toBeNull()
    expect(stamps(fromV3).every((v) => v === undefined)).toBe(true)
  })

  it('a stamp round-trips through save and load unchanged, and a damaged stamp is refused', () => {
    const s = completeOfficially(exp1)
    expect(reload(s)).toEqual(s)
    for (const bad of [0, 1.5, '2', null]) {
      const raw = JSON.parse(JSON.stringify(toSessionCheckpoint(s)))
      raw.state.checkpoints[0].rulesVersion = bad
      expect(fromSessionCheckpoint(raw, exp1), String(bad)).toBeNull()
    }
  })
})

describe('grandfathering: no existing record goes down, and nothing new is awarded', () => {
  it('old completed work stays completed, and old mastered work stays mastered', () => {
    const mastered = reload(completeOfficially(oldExp1))
    expect(mastered.learnerObservations.some((o) => o.channelId === NOTE)).toBe(false)
    expect(evaluateCompletion(exp1, mastered)).toMatchObject({ complete: true, status: 'mastered', missing: [] })
    expect(mastered.phase).toBe('complete')

    const completed = reload(completeOfficially(oldExp1, { missFirst: [exp1.explanation[0]!.id] }))
    expect(evaluateCompletion(exp1, completed)).toMatchObject({ complete: true, status: 'completed' })
    expect(completed.phase).toBe('complete')
  })

  it('every old record keeps the status the old rules gave it', () => {
    const fixtures: ExperimentSessionState[] = [
      initialExperimentState(oldExp1),
      completeOfficially(oldExp1, { only: ['water'] }),
      completeOfficially(oldExp1, { only: ['water', 'saltWater', 'peroxide'], skipExplanation: true }),
      completeOfficially(oldExp1, { skipExplanation: true }),
      completeOfficially(oldExp1),
      completeOfficially(oldExp1, { includeOptional: true, missFirst: [exp1.explanation[1]!.id] }),
      // One liquid only up to the 5-minute look: the old rule did not count it, and neither does the new one.
      run(oldExp1, initialExperimentState(oldExp1), [
        { type: 'setVariable', id: 'medium', value: 'water' },
        { type: 'next' },
        { type: 'predict', choiceId: 'water' },
        { type: 'next' },
        { type: 'advanceTime', minutes: 5 },
        { type: 'next' },
      ]),
    ]
    for (const [i, s] of fixtures.entries()) {
      const before = evaluateCompletion(oldExp1, s)
      const after = evaluateCompletion(exp1, reload(s))
      expect([after.status, after.complete], `fixture ${i}`).toEqual([before.status, before.complete])
      // Every requirement the old rules had keeps its result.
      for (const r of before.requirements) expect(after.requirements.find((x) => x.id === r.id)?.met, `fixture ${i} ${r.id}`).toBe(r.met)
    }
  })

  it('old in-progress work keeps the old rule for its old trials, while new trials need the note', () => {
    // Old device: water and salt water done to the 15–20-minute look, no 15–20 note (none was asked for).
    let s = reload(completeOfficially(oldExp1, { only: ['water', 'saltWater'], skipExplanation: true }))
    expect(evaluateCompletion(exp1, s).missing.map((r) => r.id)).toEqual([
      'peroxide:learner-note:initial-look',
      'peroxide:learner-note:five-minute-look',
      `peroxide:learner-note:${NOTE}`,
      'peroxide:reading:early-observation',
      'peroxideSalt:learner-note:initial-look',
      'peroxideSalt:learner-note:five-minute-look',
      `peroxideSalt:learner-note:${NOTE}`,
      'peroxideSalt:reading:early-observation',
    ])
    // After the update: the two new trials skip the 15–20 note. Neither may move on or open the explanation.
    s = run(exp1, s, [{ type: 'next' }, { type: 'retry' }])
    s = newTrial(s, 'peroxide', 15)
    expect(s.phase).toBe('run')
    s = run(exp1, s, [{ type: 'retry' }])
    s = newTrial(s, 'peroxideSalt', 20)
    expect(run(exp1, s, [{ type: 'next' }])).toBe(s)
    expect(evaluateCompletion(exp1, s).missing.map((r) => r.id)).toEqual([`peroxide:learner-note:${NOTE}`, `peroxideSalt:learner-note:${NOTE}`])
    expect(evaluateCompletion(exp1, s).complete).toBe(false)
    // Repeating them with the note (an honest "could not tell" counts) completes the investigation.
    s = run(exp1, s, [{ type: 'retry' }])
    s = newTrial(s, 'peroxide', 15, 'TEST NOTE')
    s = run(exp1, s, [{ type: 'retry' }])
    s = newTrial(s, 'peroxideSalt', 15, '')
    s = passExplanation(exp1, s)
    expect(evaluateCompletion(exp1, s).complete).toBe(true)
    expect(s.phase).toBe('complete')
  })

  it('an old trial that never reached 15–20 minutes cannot excuse a new trial without the note', () => {
    let s = run(oldExp1, initialExperimentState(oldExp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 5 },
      { type: 'next' },
      { type: 'retry' },
    ])
    s = newTrial(reload(s), 'water', 15)
    const water = evaluateCompletion(exp1, s).requirements.filter((r) => r.conditionId === 'water')
    expect(water.find((r) => r.evidence.channelId === NOTE)?.met).toBe(false)
    expect(water.find((r) => r.evidence.channelId === 'early-observation')?.met).toBe(true)
  })
})

describe('a new stamped attempt needs its own 15–20-minute note', () => {
  it('is incomplete without the note and complete with it', () => {
    const without = completeOfficially(exp1, { skipExplanation: true })
    // completionKit makes every note; take the 15–20 notes out of one liquid's trial to see the gap.
    const waterAttempt = without.checkpoints.find((c) => c.kind === 'trial' && c.apparatus?.medium === 'water')!.attempt
    const gap = { ...without, learnerObservations: without.learnerObservations.filter((o) => !(o.channelId === NOTE && o.attempt === waterAttempt)) }
    expect(evaluateCompletion(exp1, passExplanation(exp1, gap)).missing.map((r) => r.id)).toEqual([`water:learner-note:${NOTE}`])
    const done = completeOfficially(exp1)
    expect(evaluateCompletion(exp1, done)).toMatchObject({ complete: true, status: 'mastered' })
  })

  it('a note recorded in another attempt does not count for this liquid', () => {
    let s = newTrial(initialExperimentState(exp1), 'water', 15, 'TEST NOTE')
    s = run(exp1, s, [{ type: 'retry' }])
    s = newTrial(s, 'saltWater', 15)
    const met = (id: string) => evaluateCompletion(exp1, s).requirements.find((r) => r.id === id)?.met
    expect(met(`water:learner-note:${NOTE}`)).toBe(true)
    expect(met(`saltWater:learner-note:${NOTE}`)).toBe(false)
  })

  it('the note can only be written at the 15–20-minute look', () => {
    let s = runCondition(exp1, initialExperimentState(exp1), condition('water'))
    const early = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 5 },
    ])
    expect(run(exp1, early, [{ type: 'recordObservation', channelId: NOTE, text: 'TEST' }])).toBe(early)
    s = run(exp1, s, [{ type: 'retry' }])
    const overnight = newTrial(s, 'saltWater', 1440)
    expect(run(exp1, overnight, [{ type: 'recordObservation', channelId: NOTE, text: 'TEST' }])).toBe(overnight)
  })
})

describe('the guide example for the 15–20-minute look waits for the note (one-cup bench)', () => {
  it('is hidden for a new attempt until its note, and shown for an old unstamped attempt', () => {
    let s = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
    ])
    expect(guideExampleOpen(exp1, s, 1, 'fifteen-twenty')).toBe(false)
    expect([...hiddenGuideChannels(exp1, s, 1)]).toEqual(['early-observation'])
    // Still hidden at 24 hours if the trial skipped its 15–20-minute note.
    expect([...hiddenGuideChannels(exp1, run(exp1, s, [{ type: 'advanceTime', minutes: 1440 }]), 1)]).toEqual(['early-observation'])
    s = run(exp1, s, [{ type: 'recordObservation', channelId: NOTE, text: '', certainty: 'not-observed' }])
    expect(guideExampleOpen(exp1, s, 1, 'fifteen-twenty')).toBe(true)
    expect(hiddenGuideChannels(exp1, s, 1).size).toBe(0)
    // Looks with no note first are never held back.
    expect(guideExampleOpen(exp1, initialExperimentState(exp1), 1, 'overnight')).toBe(true)
    const old = reload(completeOfficially(oldExp1, { only: ['water'] }))
    expect(guideExampleOpen(exp1, old, 1, 'fifteen-twenty')).toBe(true)
  })
})

describe('the 15–20-minute note is locked once saved (Round 2B: saving it shows the guide example)', () => {
  it('a second 15–20-minute note in the same trial is refused, so the saved note is the one the learner locked', () => {
    let s = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
    ])
    expect(guideExampleOpen(exp1, s, 1, 'fifteen-twenty')).toBe(false)
    s = run(exp1, s, [{ type: 'recordObservation', channelId: NOTE, text: 'TEST: first look', certainty: 'observed' }])
    expect(guideExampleOpen(exp1, s, 1, 'fifteen-twenty')).toBe(true)
    // After the reveal the note cannot be rewritten in this trial.
    expect(run(exp1, s, [{ type: 'recordObservation', channelId: NOTE, text: 'TEST: copied from the guide', certainty: 'observed' }])).toBe(s)
    expect(s.learnerObservations.filter((o) => o.channelId === NOTE).map((o) => o.text)).toEqual(['TEST: first look'])
    // A new trial gets its own note.
    s = run(exp1, s, [{ type: 'next' }, { type: 'retry' }])
    s = newTrial(s, 'saltWater', 15, 'TEST: second trial')
    expect(s.learnerObservations.filter((o) => o.channelId === NOTE).map((o) => o.attempt)).toEqual([1, 2])
  })

  it('other look notes keep accepting more than one note, as before', () => {
    let s = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 5 },
      { type: 'recordObservation', channelId: 'five-minute-look', text: 'TEST: one' },
      { type: 'recordObservation', channelId: 'five-minute-look', text: 'TEST: two' },
    ])
    expect(s.learnerObservations.filter((o) => o.channelId === 'five-minute-look')).toHaveLength(2)
  })
})

describe('Round 3: a trial that owes its 15–20-minute note cannot reveal the guide outcome another way', () => {
  const at = (minutes: number) =>
    run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      ...(minutes > 0 ? [{ type: 'advanceTime', minutes } as ExperimentAction] : []),
    ])

  it('Continue, the explanation and the 24-hour look all wait for the note; moving within the look is fine', () => {
    const s = at(15)
    expect(pendingLookNote(exp1, s)?.id).toBe('fifteen-twenty')
    expect(run(exp1, s, [{ type: 'next' }])).toBe(s) // run → observe refused
    expect(run(exp1, s, [{ type: 'advanceTime', minutes: 1440 }])).toBe(s) // past the look refused
    expect(run(exp1, s, [{ type: 'advanceTime', minutes: 20 }]).simulatedMinutes).toBe(20) // still the same look
    // Skipping straight from the 5-minute look past 15–20 is refused too.
    expect(run(exp1, at(5), [{ type: 'advanceTime', minutes: 1440 }]).simulatedMinutes).toBe(5)
    // A session already in observe (for example from an earlier build) cannot open the explanation.
    const observing = { ...s, phase: 'observe' as const }
    expect(explanationOpen(exp1, observing)).toBe(false)
    expect(run(exp1, observing, [{ type: 'next' }])).toBe(observing)
  })

  it('once the note is saved (the reveal), Continue, the explanation and the 24-hour look open', () => {
    const s = run(exp1, at(15), [{ type: 'recordObservation', channelId: NOTE, text: 'TEST NOTE', certainty: 'observed' }])
    expect(pendingLookNote(exp1, s)).toBeUndefined()
    expect(run(exp1, s, [{ type: 'advanceTime', minutes: 1440 }]).simulatedMinutes).toBe(1440)
    const observing = run(exp1, s, [{ type: 'next' }])
    expect(observing.phase).toBe('observe')
    expect(explanationOpen(exp1, observing)).toBe(true)
    expect(run(exp1, observing, [{ type: 'next' }]).phase).toBe('explain')
  })

  it('an older, unstamped trial owes nothing, and neither do the other five experiments', () => {
    const old = reload(run(oldExp1, initialExperimentState(oldExp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
    ]))
    expect(pendingLookNote(exp1, old)).toBeUndefined()
    expect(run(exp1, old, [{ type: 'next' }]).phase).toBe('observe')
    for (const def of experimentDefs.filter((d) => d.experimentId !== exp1.experimentId)) {
      const s = runCondition(def, initialExperimentState(def), def.completion.conditions[0]!)
      expect(pendingLookNote(def, s), def.experimentId).toBeUndefined()
      expect(pendingLookNote(def, { ...s, phase: 'run' }), def.experimentId).toBeUndefined()
    }
  })
})

describe('Round 4: an old session already past the 15–20-minute look without the note is not stuck', () => {
  it('a stamped run-phase checkpoint at 24 hours: Continue and Try again work, the guide stays hidden, the trial earns no credit', () => {
    const note = (channelId: string): ExperimentAction => ({ type: 'recordObservation', channelId, text: `TEST NOTE ${channelId}`, certainty: 'observed' })
    const at15 = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      note('initial-look'),
      { type: 'advanceTime', minutes: 5 },
      note('five-minute-look'),
      { type: 'advanceTime', minutes: 15 },
    ])
    // The build before round 3 let the clock pass the owed note; the old definition stands in for it.
    const past = run(oldExp1, at15, [{ type: 'advanceTime', minutes: 1440 }])
    expect(past.simulatedMinutes).toBe(1440)
    const loaded = fromSessionCheckpoint(JSON.parse(JSON.stringify(toSessionCheckpoint(past))), exp1)!
    expect(loaded.phase).toBe('run')
    expect(loaded.simulatedMinutes).toBe(1440)
    expect(attemptRulesVersion(exp1, loaded, loaded.attempt)).toBe(2)
    expect(pendingLookNote(exp1, loaded)).toBeUndefined()
    expect(missedLookNote(exp1, loaded)?.id).toBe('fifteen-twenty')

    // The note cannot be written at 24 hours, and the guide example stays hidden.
    expect(run(exp1, loaded, [note(NOTE)]).learnerObservations).toHaveLength(loaded.learnerObservations.length)
    expect([...hiddenGuideChannels(exp1, loaded, loaded.attempt)]).toEqual(['early-observation'])

    // Continue reaches observe; the explanation stays closed for this trial.
    const observing = run(exp1, loaded, [{ type: 'next' }])
    expect(observing.phase).toBe('observe')
    expect(explanationOpen(exp1, observing)).toBe(false)
    expect(run(exp1, observing, [{ type: 'next' }]).phase).toBe('observe')
    expect([...hiddenGuideChannels(exp1, observing, observing.attempt)]).toEqual(['early-observation'])

    // No credit: water still needs exactly its 15–20-minute note.
    const water = evaluateCompletion(exp1, observing).missing.filter((m) => m.conditionId === 'water')
    expect(water.map((m) => m.evidence.channelId)).toEqual([NOTE])

    // Try again starts a fresh trial that owes nothing yet and can earn the credit.
    const again = run(exp1, observing, [{ type: 'retry' }])
    expect(again.phase).toBe('setup')
    expect(again.attempt).toBe(observing.attempt + 1)
    const redone = runCondition(exp1, again, exp1.completion.conditions.find((c) => c.id === 'water')!)
    expect(evaluateCompletion(exp1, redone).missing.filter((m) => m.conditionId === 'water')).toEqual([])
  })

  it('no new trial can reach that state: the clock never passes an owed look, from any earlier look', () => {
    for (const from of [0, 5, 15, 20]) {
      let s = run(exp1, initialExperimentState(exp1), [
        { type: 'setVariable', id: 'medium', value: 'water' },
        { type: 'next' },
        { type: 'predict', choiceId: 'water' },
        { type: 'next' },
      ])
      if (from > 0) s = run(exp1, s, [{ type: 'advanceTime', minutes: Math.min(from, 15) }, { type: 'advanceTime', minutes: from }])
      expect(run(exp1, s, [{ type: 'advanceTime', minutes: 1440 }]).simulatedMinutes, `from ${from}`).toBe(s.simulatedMinutes)
      expect(missedLookNote(exp1, s), `from ${from}`).toBeUndefined()
      expect(run(exp1, s, [{ type: 'setSimulatedMinutes', minutes: 1440 }]).simulatedMinutes, `from ${from}`).toBe(s.simulatedMinutes)
    }
  })
})

describe('the other five experiments are untouched', () => {
  const others = experimentDefs.filter((d) => d.experimentId !== exp1.experimentId)

  it('only Exp1 declares a rules version, a rules-version note or a note before a guide example', () => {
    expect(others).toHaveLength(5)
    for (const def of others) {
      expect(def.completion.rulesVersion, def.experimentId).toBeUndefined()
      expect(def.completion.conditions.flatMap((c) => c.evidence).some((e) => e.kind === 'learner-note' && e.fromRulesVersion !== undefined)).toBe(false)
      for (const look of def.looks ?? []) expect(noteBeforeExampleChannel(def, look.id), `${def.experimentId}/${look.id}`).toBeUndefined()
    }
  })

  it.each(others.map((d) => [d.experimentId, d] as const))('%s: new trials are not stamped, and a stamp is ignored', (_id, def) => {
    for (const s of [completeOfficially(def), completeOfficially(def, { skipExplanation: true }), completeOfficially(def, { only: [def.completion.conditions[0]!.id] })]) {
      expect(s.checkpoints.every((c) => c.rulesVersion === undefined)).toBe(true)
      const stamped = { ...s, checkpoints: s.checkpoints.map((c) => (c.kind === 'trial' ? { ...c, rulesVersion: 2 } : c)) }
      expect(evaluateCompletion(def, stamped)).toEqual(evaluateCompletion(def, s))
      const loaded = fromSessionCheckpoint(JSON.parse(JSON.stringify(toSessionCheckpoint(stamped))), def)!
      expect(loaded).toEqual(stamped)
      for (const look of def.looks ?? []) expect(guideExampleOpen(def, stamped, 1, look.id)).toBe(true)
      for (const c of stamped.checkpoints) expect(hiddenGuideChannels(def, stamped, c.attempt).size).toBe(0)
    }
  })
})
