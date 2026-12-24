import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../content/experimentDefs'
import type { ExperimentDefinition } from '../content/types'
import { completeOfficially, correctAnswer, passExplanation, runCondition } from '../test/completionKit'
import { evaluateCompletion, explanationOpen, lookAt } from './completion'
import {
  completionSummary,
  experimentReducer,
  fromSessionCheckpoint,
  initialExperimentState,
  toSessionCheckpoint,
  type ExperimentAction,
  type ExperimentSessionState,
} from './experiment'

const defOf = (id: string): ExperimentDefinition => experimentDefs.find((d) => d.experimentId === id)!
const exp1 = defOf('corrosion-exposure')
const run = (def: ExperimentDefinition, s: ExperimentSessionState, actions: ExperimentAction[]) =>
  actions.reduce((acc, a) => experimentReducer(acc, a, def), s)

describe('completion requirements are data, traceable to the source', () => {
  it('every official experiment declares required conditions with evidence and a source', () => {
    expect(experimentDefs).toHaveLength(6)
    for (const def of experimentDefs) {
      expect(def.completion.source.trim()).not.toBe('')
      expect(def.completion.conditions.filter((c) => !c.optional).length).toBeGreaterThan(0)
      for (const c of def.completion.conditions) {
        expect(c.evidence.length).toBeGreaterThan(0)
        for (const e of c.evidence) {
          const channel = def.channels.find((ch) => ch.id === e.channelId)
          expect(channel, `${def.experimentId}/${c.id}/${e.channelId}`).toBeDefined()
          expect(channel!.derivation === 'learner-recorded').toBe(e.kind === 'learner-note')
          if (e.kind === 'reading' && e.lookId) expect(def.looks?.some((l) => l.id === e.lookId)).toBe(true)
        }
        for (const [varId, value] of Object.entries(c.match)) {
          const v = def.variables.find((x) => x.id === varId)
          expect(v, `${def.experimentId}/${c.id}/${varId}`).toBeDefined()
          for (const one of Array.isArray(value) ? value : [value]) {
            if (v!.kind === 'option' || v!.kind === 'metal') expect(v!.options).toContain(one)
          }
        }
      }
    }
  })

  it('covers each guide condition: Exp1 four liquids, Exp2 six metals, Exp3 six pairs + glass, Exp4 six solutions, Exp5 contact + control, Exp6 correct wiring', () => {
    const required = (id: string) => defOf(id).completion.conditions.filter((c) => !c.optional).map((c) => c.id)
    expect(required('corrosion-exposure')).toEqual(['water', 'saltWater', 'peroxide', 'peroxideSalt'])
    // Alphabetical by metal name: the requirement list never spells out the
    // activity (Exp2) or guide-voltage (Exp3) order before it is discovered.
    expect(required('mr-copper-miss-sulfate')).toEqual(['al', 'fe', 'pb', 'mg', 'sn', 'zn'])
    expect(required('fruit-juice-objective')).toEqual(['al', 'fe', 'pb', 'mg', 'sn', 'zn', 'glass'])
    for (const id of ['mr-copper-miss-sulfate', 'fruit-juice-objective']) {
      expect(required(id).slice(0, 6), id).not.toEqual(['mg', 'al', 'zn', 'fe', 'sn', 'pb'])
      expect(defOf(id).variables[0]!.options!.slice(0, 6), id).not.toEqual(['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb'])
    }
    expect(required('poly-coat')).toEqual(['water', 'cola', 'vinegar', 'strongAcid', 'strongBase', 'copperSulfateSalt'])
    expect(required('quick-silver')).toEqual(['contact', 'noncontact'])
    expect(required('silver-pennies')).toEqual(['correct'])
  })

  it('Exp1 looks follow the cKit procedure: initial, 5 min, 15–20 min required; 24 h optional; no reference at initial or 5 min', () => {
    expect(exp1.looks!.map((l) => [l.id, l.minutes, l.maxMinutes ?? l.minutes, l.optional === true, l.noReference === true])).toEqual([
      ['initial', 0, 0, false, true],
      ['five-minutes', 5, 5, false, true],
      ['fifteen-twenty', 15, 20, false, false],
      ['overnight', 1440, 1440, true, false],
    ])
    expect(lookAt(exp1, 17)?.id).toBe('fifteen-twenty')
    expect(lookAt(exp1, 60)).toBeNull()
  })
})

describe.each(experimentDefs.map((d) => [d.experimentId, d] as const))('%s official completion', (_id, def) => {
  it('completes after every required condition and the explanation, and survives a save round trip', () => {
    const s = completeOfficially(def)
    const evaluation = evaluateCompletion(def, s)
    expect(evaluation.missing).toEqual([])
    expect(evaluation.complete).toBe(true)
    expect(evaluation.status).toBe('mastered')
    expect(s.phase).toBe('complete')
    expect(completionSummary(def, s)?.status).toBe('mastered')
    const back = fromSessionCheckpoint(JSON.parse(JSON.stringify(toSessionCheckpoint(s))), def)!
    expect(evaluateCompletion(def, back).status).toBe('mastered')
    expect(back.phase).toBe('complete')
  })

  it('is not complete when any one required condition is missing', () => {
    const required = def.completion.conditions.filter((c) => !c.optional)
    for (const skipped of required) {
      const s = completeOfficially(def, { only: required.filter((c) => c !== skipped).map((c) => c.id) })
      const evaluation = evaluateCompletion(def, s)
      expect(evaluation.complete, `without ${skipped.id}`).toBe(false)
      expect(['not-started', 'attempted']).toContain(evaluation.status)
      expect(s.phase).not.toBe('complete')
      expect(completionSummary(def, s)).toBeNull()
      expect(evaluation.missing.every((r) => r.conditionId === skipped.id)).toBe(true)
    }
  })

  it('is not complete with every condition but no passed explanation', () => {
    const s = completeOfficially(def, { skipExplanation: true })
    const evaluation = evaluateCompletion(def, s)
    expect(evaluation.missing).toEqual([])
    expect(evaluation.explanationPassed).toBe(false)
    expect(evaluation.complete).toBe(false)
  })

  it('a first-try explanation miss is completed, not mastered', () => {
    const s = completeOfficially(def, { missFirst: [def.explanation[0]!.id] })
    expect(evaluateCompletion(def, s).status).toBe('completed')
    expect(completionSummary(def, s)?.status).toBe('completed')
  })

  it('asks the explanation once per investigation, not once per condition', () => {
    const s = completeOfficially(def)
    expect(s.checkpoints.filter((c) => c.kind === 'explanation')).toHaveLength(1)
  })
})

describe('Exp1 timed looks and learner notes', () => {
  const start = () =>
    run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
    ])

  it('starts every trial at the initial look: setup time is not settable, time only moves forward to defined looks', () => {
    const setup = run(exp1, initialExperimentState(exp1), [{ type: 'setSimulatedMinutes', minutes: 15 }])
    expect(setup.simulatedMinutes).toBe(0)
    let s = start()
    expect(s.simulatedMinutes).toBe(0)
    expect(run(exp1, s, [{ type: 'advanceTime', minutes: 7 }])).toBe(s) // not a look
    s = run(exp1, s, [{ type: 'advanceTime', minutes: 15 }])
    expect(s.simulatedMinutes).toBe(15)
    expect(run(exp1, s, [{ type: 'advanceTime', minutes: 5 }])).toBe(s) // never backwards
    const last = s.checkpoints[s.checkpoints.length - 1]!
    expect(last.kind).toBe('trial')
    expect(last.simulatedMinutes).toBe(15)
    expect(last.apparatus).toEqual({ medium: 'water' })
    expect(last.observations.find((o) => o.channelId === 'early-observation')?.status).toBe('reading')
  })

  it('shows no model reading at the initial or 5-minute look (the guide has no example there)', () => {
    let s = start()
    expect(s.observations!.every((o) => o.status === 'unavailable')).toBe(true)
    s = run(exp1, s, [{ type: 'advanceTime', minutes: 5 }])
    expect(s.observations!.every((o) => o.status === 'unavailable' && o.reason === 'too-early')).toBe(true)
  })

  it('a look note can only be recorded at its own look', () => {
    let s = start()
    const early = run(exp1, s, [{ type: 'recordObservation', channelId: 'five-minute-look', text: 'TEST NOTE' }])
    expect(early).toBe(s)
    s = run(exp1, s, [{ type: 'recordObservation', channelId: 'initial-look', text: 'TEST NOTE', certainty: 'observed' }])
    expect(s.learnerObservations.at(-1)).toMatchObject({ channelId: 'initial-look', simulatedMinutes: 0, certainty: 'observed' })
    s = run(exp1, s, [{ type: 'advanceTime', minutes: 5 }])
    expect(run(exp1, s, [{ type: 'recordObservation', channelId: 'initial-look', text: 'late' }])).toBe(s)
  })

  it('lets a learner say they could not make the look, without inventing a description', () => {
    let s = start()
    s = run(exp1, s, [{ type: 'advanceTime', minutes: 5 }])
    expect(run(exp1, s, [{ type: 'recordObservation', channelId: 'five-minute-look', text: '  ' }])).toBe(s)
    s = run(exp1, s, [{ type: 'recordObservation', channelId: 'five-minute-look', text: '', certainty: 'not-observed' }])
    expect(s.learnerObservations.at(-1)).toMatchObject({ text: '', certainty: 'not-observed' })
    s = run(exp1, s, [{ type: 'recordObservation', channelId: 'five-minute-look', text: 'Maybe a little cloudy', certainty: 'unsure' }])
    expect(s.learnerObservations.at(-1)?.certainty).toBe('unsure')
  })

  it('an honest "could not tell" at 5 minutes still lets the investigation complete', () => {
    let s = initialExperimentState(exp1)
    exp1.completion.conditions.forEach((condition, i) => {
      if (i > 0) s = run(exp1, s, [{ type: 'retry' }])
      s = run(exp1, s, [
        { type: 'setVariable', id: 'medium', value: condition.match.medium as string },
        { type: 'next' },
        { type: 'predict', choiceId: 'peroxideSalt' },
        { type: 'next' },
        { type: 'recordObservation', channelId: 'initial-look', text: 'TEST NOTE', certainty: 'observed' },
        { type: 'advanceTime', minutes: 5 },
        { type: 'recordObservation', channelId: 'five-minute-look', text: '', certainty: 'not-observed' },
        { type: 'advanceTime', minutes: 20 },
        { type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST NOTE', certainty: 'observed' },
        { type: 'next' },
      ])
      if (!s.explainDone) s = passExplanation(exp1, s)
      else s = run(exp1, s, [{ type: 'next' }])
    })
    expect(evaluateCompletion(exp1, s).complete).toBe(true)
    expect(s.phase).toBe('complete')
  })

  it('a 24-hour look alone does not count as the 15–20-minute look', () => {
    // Skip straight from 5 minutes to the optional overnight look for one liquid.
    let s = completeOfficially(exp1, { only: ['saltWater', 'peroxide', 'peroxideSalt'] })
    s = run(exp1, s, [
      { type: 'retry' },
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'recordObservation', channelId: 'initial-look', text: 'TEST NOTE' },
      { type: 'advanceTime', minutes: 5 },
      { type: 'recordObservation', channelId: 'five-minute-look', text: 'TEST NOTE' },
      { type: 'advanceTime', minutes: 1440 },
      { type: 'next' },
      { type: 'next' },
    ])
    const evaluation = evaluateCompletion(exp1, s)
    expect(evaluation.complete).toBe(false)
    // Skipping the 15–20-minute look also skips its note (a new, stamped trial needs it).
    expect(evaluation.missing.map((r) => r.id)).toEqual(['water:learner-note:fifteen-twenty-look', 'water:reading:early-observation'])
  })

  it('the optional 24-hour look is recorded as optional evidence, never required', () => {
    const s = completeOfficially(exp1, { includeOptional: true })
    const overnight = evaluateCompletion(exp1, s).requirements.filter((r) => r.evidence.channelId === 'late-observation')
    expect(overnight).toHaveLength(4)
    expect(overnight.every((r) => r.optional && r.met)).toBe(true)
  })
})

describe('legacy and imported sessions never gain completion they did not earn', () => {
  it('a pre-C04 session saved "complete" after one trial reloads at observe, attempted, evidence kept', () => {
    let s = run(exp1, initialExperimentState(exp1), [
      { type: 'setVariable', id: 'medium', value: 'peroxideSalt' },
      { type: 'next' },
      { type: 'predict', choiceId: 'peroxideSalt' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
      { type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST NOTE', certainty: 'observed' },
      { type: 'next' },
    ])
    s = passExplanation(exp1, s)
    // Forge the old rule's result: phase complete, checkpoints without apparatus, saved as v4.
    const legacy = {
      version: 4,
      experimentId: exp1.experimentId,
      state: {
        ...JSON.parse(JSON.stringify(s)),
        phase: 'complete',
        checkpoints: s.checkpoints.map(({ apparatus: _a, ...c }) => c),
        learnerObservations: [],
      },
    }
    const loaded = fromSessionCheckpoint(legacy, exp1)!
    expect(loaded).not.toBeNull()
    expect(loaded.phase).toBe('observe')
    expect(loaded.checkpoints).toHaveLength(s.checkpoints.length)
    expect(evaluateCompletion(exp1, loaded).status).toBe('attempted')
    expect(completionSummary(exp1, loaded)).toBeNull()
  })

  it('checkpoints without apparatus never count, even when their readings look right', () => {
    const done = completeOfficially(exp1)
    const stripped = { ...done, checkpoints: done.checkpoints.map(({ apparatus: _a, ...c }) => c) }
    expect(evaluateCompletion(exp1, stripped).complete).toBe(false)
  })

  it('rejects a checkpoint whose recorded apparatus is not a valid setup', () => {
    const done = completeOfficially(exp1)
    const raw = JSON.parse(JSON.stringify(toSessionCheckpoint(done)))
    raw.state.checkpoints[0].apparatus = { medium: 'lava' }
    const loaded = fromSessionCheckpoint(raw, exp1)!
    // Repair drops the unattributable apparatus instead of guessing; that liquid is no longer evidenced.
    expect(loaded.checkpoints[0]!.apparatus).toBeUndefined()
  })
})

describe('Exp3 control and Exp5/Exp6 durations', () => {
  it('Exp3 needs the glass-rod control, not only the six metal readings', () => {
    const def = defOf('fruit-juice-objective')
    const s = completeOfficially(def, { only: ['mg', 'al', 'zn', 'fe', 'sn', 'pb'] })
    expect(evaluateCompletion(def, s).missing.map((r) => r.id)).toEqual(['glass:no-reading:potential-difference'])
  })

  it('Exp5 contact needs the soak to have run (simulated minutes > 0)', () => {
    const def = defOf('quick-silver')
    let s = run(def, initialExperimentState(def), [
      { type: 'setVariable', id: 'arrangement', value: 'contact' },
      { type: 'next' },
      { type: 'predict', choiceId: 'tarnish-lifts' },
      { type: 'next' },
      { type: 'recordObservation', channelId: 'tarnish-observed', text: 'TEST NOTE' },
      { type: 'next' },
    ])
    s = passExplanation(def, s)
    const contact = evaluateCompletion(def, s).requirements.find((r) => r.id === 'contact:reading:reversal')!
    expect(contact.met).toBe(false)
  })

  it('a condition can be completed in any order and from a fresh condition after the explanation', () => {
    const def = defOf('silver-pennies')
    let s = runCondition(def, initialExperimentState(def), def.completion.conditions.find((c) => c.id === 'reversed')!)
    s = passExplanation(def, s)
    expect(s.phase).toBe('observe')
    expect(evaluateCompletion(def, s).complete).toBe(false)
    s = run(def, s, [{ type: 'retry' }])
    expect(s.explainDone).toBe(true)
    s = runCondition(def, s, def.completion.conditions.find((c) => c.id === 'correct')!)
    s = run(def, s, [{ type: 'next' }])
    expect(s.phase).toBe('complete')
    expect(evaluateCompletion(def, s).status).toBe('mastered')
  })
})

describe('C07: Exp2 explanation waits for every metal', () => {
  const exp2 = defOf('mr-copper-miss-sulfate')

  it('only Exp2 opts in, so other labs still explain after any trial', () => {
    expect(experimentDefs.filter((d) => d.explainAfterAllConditions).map((d) => d.experimentId)).toEqual([
      'mr-copper-miss-sulfate',
    ])
  })

  it('stays in observe after one metal; opens once all six are observed', () => {
    const [first, ...rest] = exp2.completion.conditions.filter((c) => !c.optional)
    let s = runCondition(exp2, initialExperimentState(exp2), first!)
    expect(explanationOpen(exp2, s)).toBe(false)
    s = run(exp2, s, [{ type: 'next' }])
    expect(s.phase).toBe('observe')
    // An answer sent while locked changes nothing.
    const item = exp2.explanation[0]!
    expect(run(exp2, s, [{ type: 'answerExplain', answer: correctAnswer(item) }])).toEqual(s)
    for (const c of rest) s = runCondition(exp2, run(exp2, s, [{ type: 'retry' }]), c)
    expect(explanationOpen(exp2, s)).toBe(true)
    expect(run(exp2, s, [{ type: 'next' }]).phase).toBe('explain')
  })

  it('still reaches official completion', () => {
    expect(evaluateCompletion(exp2, completeOfficially(exp2)).complete).toBe(true)
  })
})
