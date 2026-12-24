// Domain tests for experiment sessions, written before any presentation.
// The FIXTURE definition below is synthetic: it exists to prove the machine
// is generic (different variable ids, same derivations). It is not a physical
// experiment, its learner notes in tests are invented text, and nothing here
// claims a measurement was taken.
import { describe, expect, it } from 'vitest'
import { completeOfficially, correctAnswer, runCondition } from '../test/completionKit'
import { experimentDefs } from '../content/experimentDefs'
import { simulation } from '../content/simulation'
import type { ExperimentDefinition, MetalId } from '../content/types'
import {
  apparatusStatus,
  completionSummary,
  deriveAllObservations,
  deriveChannel,
  experimentReducer,
  guideDisplacementOutcome,
  SILVER_PENNY_STANDARD_MINUTES,
  SILVER_PENNY_PROLONGED_MINUTES,
  fromSessionCheckpoint,
  initialExperimentState,
  toSessionCheckpoint,
  type ApparatusValue,
  type ExperimentAction,
  type ExperimentSessionState,
  type Observation,
} from './experiment'


const FIXTURE_SOURCE = 'FIXTURE: synthetic definition for domain tests only — not sourced science, not a measurement.'
const fixtureDef: ExperimentDefinition = {
  experimentId: 'fixture-two-metal-cell',
  variables: [
    { id: 'leftMetal', label: 'Left metal (fixture)', kind: 'metal', required: true, options: ['Fe', 'Cu', 'Zn'], source: FIXTURE_SOURCE },
    { id: 'rightMetal', label: 'Right metal (fixture)', kind: 'metal', required: true, options: ['Fe', 'Cu', 'Zn'], source: FIXTURE_SOURCE },
    { id: 'switch', label: 'Switch (fixture)', kind: 'boolean', required: true, source: FIXTURE_SOURCE },
  ],
  channels: [
    { id: 'pd', label: 'Potential difference (fixture)', derivation: 'potential-difference', unit: 'V', reads: ['leftMetal', 'rightMetal', 'switch'], source: FIXTURE_SOURCE },
    { id: 'roles', label: 'Roles (fixture)', derivation: 'galvanic-roles', unit: '—', reads: ['leftMetal', 'rightMetal', 'switch'], source: FIXTURE_SOURCE },
    { id: 'notes', label: 'Notes (fixture)', derivation: 'learner-recorded', unit: '—', reads: ['leftMetal'], source: FIXTURE_SOURCE },
  ],
  prediction: {
    id: 'fixture-anode',
    prompt: 'Which side is the anode?',
    choices: [
      { id: 'A', text: 'Left' },
      { id: 'B', text: 'Right' },
    ],
    grading: { kind: 'galvanic-anode', metalVars: ['leftMetal', 'rightMetal'] },
    source: FIXTURE_SOURCE,
  },
  explanation: [
    {
      id: 'fixture-why',
      kind: 'single',
      prompt: 'Why?',
      choices: [
        { id: 'potentials', text: 'Different potentials' },
        { id: 'magic', text: 'Magic' },
      ],
      correctChoiceId: 'potentials',
      hint: 'Fixture hint.',
      source: FIXTURE_SOURCE,
    },
  ],
  sources: [FIXTURE_SOURCE],
  assumptions: ['FIXTURE: proves genericity with different variable ids.'],
  // No official conditions: this fixture tests the generic flow, where the explanation completes it.
  completion: { conditions: [], explanation: 'required', source: FIXTURE_SOURCE },
}

const defOf = (id: string): ExperimentDefinition => {
  const d = experimentDefs.find((x) => x.experimentId === id)
  if (!d) throw new Error(`missing def ${id}`)
  return d
}
const channelOf = (def: ExperimentDefinition, id: string) => {
  const c = def.channels.find((x) => x.id === id)
  if (!c) throw new Error(`missing channel ${id}`)
  return c
}
const run = (def: ExperimentDefinition, actions: ExperimentAction[], start: ExperimentSessionState = initialExperimentState(def)) =>
  actions.reduce((s, a) => experimentReducer(s, a, def), start)
const setVars = (entries: [string, ApparatusValue][]) =>
  entries.map(([id, value]) => ({ type: 'setVariable', id, value }) as ExperimentAction)

/** Local def with a governing/dependent requires pair, for cascade tests
 *  (no shipped def carries a requires pair after Exp4's redesign). */
const cascadeDef: ExperimentDefinition = {
  ...fixtureDef,
  experimentId: 'fixture-cascade',
  variables: [
    ...fixtureDef.variables.map((v) => ({ ...v, required: false })),
    { id: 'governor', label: 'Governor (fixture)', kind: 'option', required: true, options: ['on', 'off'], source: FIXTURE_SOURCE },
    {
      id: 'dependent',
      label: 'Dependent (fixture)',
      kind: 'option',
      required: true,
      options: ['yes'],
      requires: { varId: 'governor', equals: 'on' },
      source: FIXTURE_SOURCE,
    },
  ],
}

const exp3 = defOf('fruit-juice-objective')
const exp3Apparatus = (over: Record<string, ApparatusValue> = {}) => ({
  sampleStrip: 'Fe',
  clipsAttached: true,
  leadOrientation: 'guide',
  ...over,
})

describe('apparatus validity', () => {
  it('reports every required variable that is missing, in definition order', () => {
    expect(apparatusStatus(exp3, {}).problems).toEqual(['missing:sampleStrip', 'missing:clipsAttached', 'missing:leadOrientation'])
  })

  it('is ready once all required variables are set validly', () => {
    expect(apparatusStatus(exp3, exp3Apparatus())).toEqual({ ready: true, problems: [] })
  })

  it('rejects invalid setVariable actions without changing state', () => {
    const s0 = initialExperimentState(exp3)
    for (const a of [
      { type: 'setVariable', id: 'nope', value: 'Fe' },
      { type: 'setVariable', id: 'sampleStrip', value: 'Unobtainium' },
      { type: 'setVariable', id: 'temperatureC', value: 40 },
      { type: 'setVariable', id: 'temperatureC', value: Number.NaN },
      { type: 'setVariable', id: 'clipsAttached', value: 'yes' },
    ] as ExperimentAction[]) {
      expect(experimentReducer(s0, a, exp3)).toBe(s0)
    }
  })

  it('a variable that requires another cannot persist while the requirement fails', () => {
    const def = cascadeDef
    // apparatusStatus still reports a hand-built inapplicable apparatus...
    expect(apparatusStatus(def, { governor: 'off', dependent: 'yes' }).problems).toEqual(['inapplicable:dependent'])
    // ...but the reducer cascade-clears it, so it never persists via actions.
    const s = run(def, setVars([
      ['governor', 'off'],
      ['dependent', 'yes'],
    ]))
    expect(s.apparatus.dependent).toBeUndefined()
    expect(apparatusStatus(def, s.apparatus)).toEqual({ ready: true, problems: [] })
  })
})

describe('Exp 3 fruit cell: guide values, glass control, lead reversal (H5/H6)', () => {
  const pd = (apparatus: Record<string, ApparatusValue>) => deriveChannel(exp3, apparatus, channelOf(exp3, 'potential-difference'))
  const roles = (apparatus: Record<string, ApparatusValue>) => deriveChannel(exp3, apparatus, channelOf(exp3, 'galvanic-roles'))

  it('each guide sample metal against copper reads its guide-textbook potential difference', () => {
    for (const [metal, v] of [
      ['Mg', 1.8],
      ['Al', 0.92],
      ['Zn', 0.82],
      ['Fe', 0.55],
      ['Sn', 0.4],
      ['Pb', 0.28],
    ] as const) {
      const o = pd(exp3Apparatus({ sampleStrip: metal }))
      expect(o.status).toBe('reading')
      if (o.status === 'reading') {
        expect(o.value).toBeCloseTo(v, 9)
        expect(o.unit).toBe('V')
        expect(o.provenance.placeholder).toBe(false)
      }
    }
    expect(simulation.fruitCellGuideV.Mg.value).toBeCloseTo(1.8, 9)
    expect(simulation.fruitCellGuideV.Pb.value).toBeCloseTo(0.28, 9)
  })

  it('reversing the leads flips the sign of the same guide value', () => {
    const forward = pd(exp3Apparatus())
    const reversed = pd(exp3Apparatus({ leadOrientation: 'reversed' }))
    expect(forward.status).toBe('reading')
    expect(reversed.status).toBe('reading')
    if (forward.status === 'reading' && reversed.status === 'reading') {
      expect(forward.value).toBeCloseTo(0.55, 9)
      expect(reversed.value).toBeCloseTo(-0.55, 9)
    }
  })

  it('unclipped leads are unavailable/disconnected, never a 0 V reading', () => {
    const o = pd(exp3Apparatus({ clipsAttached: false }))
    expect(o.status).toBe('unavailable')
    expect(o.status === 'unavailable' && o.reason).toBe('disconnected')
  })

  it('copper against copper is a true 0.000 V reading, with below-threshold roles', () => {
    const o = pd(exp3Apparatus({ sampleStrip: 'Cu' }))
    expect(o.status).toBe('reading')
    if (o.status === 'reading') {
      expect(o.value).toBe(0)
      expect(o.range).toEqual([0, 0])
    }
    const r = roles(exp3Apparatus({ sampleStrip: 'Cu' }))
    expect(r.status === 'unavailable' && r.reason).toBe('below-threshold')
  })

  it('the glass control strip completes no circuit: nonconductive on both channels, never a zero reading', () => {
    const d = pd(exp3Apparatus({ sampleStrip: 'glass' }))
    expect(d.status === 'unavailable' && d.reason).toBe('nonconductive')
    const r = roles(exp3Apparatus({ sampleStrip: 'glass' }))
    expect(r.status === 'unavailable' && r.reason).toBe('nonconductive')
  })

  it('guide roles: the sample is the anode, copper the cathode, either lead way', () => {
    const r = roles(exp3Apparatus({ sampleStrip: 'Zn' }))
    expect(r.status === 'reading' && r.anode).toBe('Zn')
    expect(r.status === 'reading' && r.cathode).toBe('Cu')
    const rr = roles(exp3Apparatus({ sampleStrip: 'Zn', leadOrientation: 'reversed' }))
    expect(rr.status === 'reading' && rr.anode).toBe('Zn')
    expect(rr.status === 'reading' && rr.cathode).toBe('Cu')
  })

  it('missing sample is missing-apparatus; derivations are deterministic', () => {
    expect(pd(exp3Apparatus({ sampleStrip: undefined as unknown as ApparatusValue })).status).toBe('unavailable')
    const app = exp3Apparatus({ sampleStrip: 'Zn' })
    expect(deriveChannel(exp3, app, channelOf(exp3, 'potential-difference'))).toEqual(
      deriveChannel(exp3, app, channelOf(exp3, 'potential-difference')),
    )
  })
})

describe('Exp 2 activity series (H5): guide outcomes, Al delayed, Sn/Pb observations', () => {
  it('the guide activity order maps to displacement outcomes', () => {
    expect(guideDisplacementOutcome('Mg')).toBe('deposit')
    expect(guideDisplacementOutcome('Al')).toBe('deposit')
    expect(guideDisplacementOutcome('Zn')).toBe('deposit')
    expect(guideDisplacementOutcome('Fe')).toBe('deposit')
    expect(guideDisplacementOutcome('Sn')).toBe('slow')
    expect(guideDisplacementOutcome('Pb')).toBe('nothing')
    expect(guideDisplacementOutcome('Cu')).toBe('nothing')
  })

  it('channel values carry the guide observations (Al delayed, Sn slow, Pb little)', () => {
    const channel = channelOf(defOf('mr-copper-miss-sulfate'), 'displacement')
    const valueAt = (metal: string) => {
      const o = deriveChannel(defOf('mr-copper-miss-sulfate'), { specimenMetal: metal }, channel)
      return o.status === 'reading' ? o.value : undefined
    }
    expect(valueAt('Mg')).toBe('mg-rapid-deposit-bubbles')
    expect(valueAt('Al')).toBe('al-delayed-deposit-fade')
    expect(valueAt('Zn')).toBe('zn-dark-red-deposit')
    expect(valueAt('Fe')).toBe('fe-red-copper-deposit')
    expect(valueAt('Sn')).toBe('sn-slow-cloudy')
    expect(valueAt('Pb')).toBe('pb-little-change')
    expect(valueAt('Cu')).toBe('no-displacement')
  })

  it('a full Mg session completes: setup → predict → run → observe → eight explain items → complete', () => {
    const def = defOf('mr-copper-miss-sulfate')
    let s = run(def, [
      { type: 'setVariable', id: 'specimenMetal', value: 'Mg' },
      { type: 'next' },
      { type: 'predict', choiceId: 'deposit' },
      { type: 'next' },
    ])
    expect(s.phase).toBe('run')
    expect(s.prediction).toMatchObject({ questionId: 'displacement-outcome', choiceId: 'deposit', grade: 'right' })
    expect(s.observations?.find((o) => o.channelId === 'displacement')).toMatchObject({ status: 'reading', value: 'mg-rapid-deposit-bubbles' })

    s = run(def, [
      { type: 'recordObservation', channelId: 'observed-change', text: 'Reddish coating on the magnesium and bubbles rising.' },
      { type: 'next' },
      { type: 'setReflection', text: 'The magnesium dissolved while copper appeared on it.' },
      { type: 'next' },
    ], s)
    // C07: the explanation ranks all six metals, so it stays shut after one.
    expect(s.phase).toBe('observe')
    for (const c of def.completion.conditions.filter((c) => !c.optional && c.id !== 'mg')) {
      s = runCondition(def, run(def, [{ type: 'retry' }], s), c, { predict: 'deposit' })
    }
    s = run(def, [{ type: 'next' }], s)
    expect(s.phase).toBe('explain')

    const answers: string[][] = [
      ['order'],
      ['both-change'],
      ['ions-leave'],
      ['film-delays'],
      ['copper-not-rust'],
      ['near-copper-rate'],
      ['mg', 'al', 'zn', 'fe', 'sn', 'pb'],
      ['different-ranking'],
    ]
    expect(def.explanation.map((item) => item.id)).toEqual([
      'displacement-why',
      'displacement-redox',
      'displacement-blue-fade',
      'displacement-al-delay',
      'displacement-fe-not-rust',
      'displacement-sn-pb-boundary',
      'displacement-order',
      'displacement-not-seawater',
    ])
    for (const answer of answers) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
    // Six metals plus the explanation complete the investigation.
    expect(s.explainDone).toBe(true)
    expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(6)
    expect(s.checkpoints.some((c) => c.kind === 'explanation')).toBe(true)
    expect(s.phase).toBe('complete')
    expect(completionSummary(def, completeOfficially(def, { predict: 'deposit' }))).toMatchObject({
      status: 'mastered',
      attempts: 6,
      predictionFirstTry: { questionId: 'displacement-outcome', choiceId: 'deposit', grade: 'right', attempt: 1 },
      explanationFirstTryAll: true,
      learnerObservations: 6,
      explanationAttempts: 8,
    })
  })

  it('prediction grading follows the guide outcome per specimen (Pb deposit guess is wrong)', () => {
    const def = defOf('mr-copper-miss-sulfate')
    const gradeFor = (metal: string, choiceId: string) =>
      run(def, [
        { type: 'setVariable', id: 'specimenMetal', value: metal },
        { type: 'next' },
        { type: 'predict', choiceId },
        { type: 'next' },
      ]).prediction?.grade
    expect(gradeFor('Mg', 'deposit')).toBe('right')
    expect(gradeFor('Al', 'deposit')).toBe('right')
    expect(gradeFor('Zn', 'deposit')).toBe('right')
    expect(gradeFor('Fe', 'deposit')).toBe('right')
    expect(gradeFor('Sn', 'slow')).toBe('right')
    expect(gradeFor('Pb', 'nothing')).toBe('right')
    expect(gradeFor('Pb', 'deposit')).toBe('wrong')
    expect(gradeFor('Sn', 'deposit')).toBe('wrong')
    expect(gradeFor('Mg', 'nothing')).toBe('wrong')
  })
})

describe('other experiments derivations (sourced or honestly qualitative)', () => {
  it('displacement follows series order, with disputed pairs unconfirmed', () => {
    const def = defOf('mr-copper-miss-sulfate')
    const ch = channelOf(def, 'displacement')
    const value = (m: MetalId) => {
      const o = deriveChannel(def, { specimenMetal: m }, ch)
      return o.status === 'reading' ? String(o.value) : o.reason
    }
    expect(value('Zn')).toBe('zn-dark-red-deposit')
    expect(value('Cu')).toBe('no-displacement')
    expect(value('Sn')).toBe('sn-slow-cloudy')
    expect(value('Pb')).toBe('pb-little-change')
    expect(guideDisplacementOutcome('Fe')).toBe('deposit')
  })

  it('poly-coat observations are qualitative guide outcomes for every sample × environment', () => {
    const def = defOf('poly-coat')
    const ch = channelOf(def, 'reaction-observation')
    const at = (sample: string, environment: string) => deriveChannel(def, { sample, environment }, ch)
    const code = (sample: string, environment: string) => {
      const o = at(sample, environment)
      return o.status === 'reading' ? String(o.value) : o.reason
    }
    // Bare aluminium: the guide's six representative outcomes.
    expect(code('bare', 'water')).toBe('can-bare-water')
    expect(code('bare', 'cola')).toBe('can-bare-cola')
    expect(code('bare', 'vinegar')).toBe('can-bare-vinegar')
    expect(code('bare', 'strongAcid')).toBe('can-bare-strong-acid')
    expect(code('bare', 'strongBase')).toBe('can-bare-strong-base')
    expect(code('bare', 'copperSulfateSalt')).toBe('can-bare-copper-salt')
    // With the polymer liner: shielded in mild environments, liner left behind in strong ones.
    expect(code('lined', 'water')).toBe('can-lined-water')
    expect(code('lined', 'cola')).toBe('can-lined-cola')
    expect(code('lined', 'vinegar')).toBe('can-lined-vinegar')
    expect(code('lined', 'copperSulfateSalt')).toBe('can-lined-copper-salt')
    expect(code('lined', 'strongAcid')).toBe('can-lined-strong-acid')
    expect(code('lined', 'strongBase')).toBe('can-lined-strong-base')
    // Damaged-liner extension: exposed only at the break.
    expect(code('damaged', 'water')).toBe('can-damaged-water')
    expect(code('damaged', 'cola')).toBe('can-damaged-cola')
    expect(code('damaged', 'vinegar')).toBe('can-damaged-vinegar')
    expect(code('damaged', 'strongAcid')).toBe('can-damaged-strong-acid')
    expect(code('damaged', 'strongBase')).toBe('can-damaged-strong-base')
    expect(code('damaged', 'copperSulfateSalt')).toBe('can-damaged-copper-salt')
    // No numbers anywhere: string codes, qualitative unit, guide provenance.
    const o = at('bare', 'strongAcid')
    expect(o.unit).toBe('—')
    expect(o.status === 'reading' && typeof o.value).toBe('string')
    expect(o.status === 'reading' && o.provenance.placeholder).toBe(false)
    expect(o.status === 'reading' && o.provenance.source).toContain('cKit Experiment 4')
    // Missing or unknown conditions are unavailable, never a guessed outcome.
    expect(deriveChannel(def, {}, ch).status).toBe('unavailable')
    expect(code('bare', 'orangeJuice')).toBe('invalid')
    expect(code('scratched', 'water')).toBe('invalid')
  })

  it('quick-silver contact in electrolyte lifts tarnish qualitatively; path/electrolyte validity controls hold it', () => {
    const qs = defOf('quick-silver')
    const rev = channelOf(qs, 'reversal')
    const appearance = channelOf(qs, 'silver-appearance')
    const at = (channel: typeof rev, arrangement: string, minutes = 10) =>
      deriveChannel(qs, { arrangement }, channel, simulation, minutes)
    const code = (channel: typeof rev, arrangement: string, minutes = 10) => {
      const o = at(channel, arrangement, minutes)
      return o.status === 'reading' ? String(o.value) : o.reason
    }
    // Guide arrangement: touching aluminium + electrolyte + soak time -> tarnish lifts.
    expect(code(rev, 'contact')).toBe('tarnish-lifts')
    expect(code(appearance, 'contact')).toBe('quick-silver-lifted-bright')
    const lifted = at(appearance, 'contact')
    expect(lifted.unit).toBe('—')
    expect(lifted.status === 'reading' && lifted.provenance.source).toContain('cKit Experiment 5')
    // No soak time yet: still tarnished, never a guessed brightening.
    expect(code(rev, 'contact', 0)).toBe('tarnish-stays')
    expect(code(appearance, 'contact', 0)).toBe('quick-silver-not-applied')
    // Guide noncontact control and dry validity control: tarnish stays, distinct codes.
    expect(code(rev, 'noncontact')).toBe('tarnish-stays')
    expect(code(appearance, 'noncontact')).toBe('quick-silver-noncontact')
    expect(code(rev, 'dry')).toBe('tarnish-stays')
    expect(code(appearance, 'dry')).toBe('quick-silver-dry')
    // Longer virtual soak changes no code: time/finish stay qualitative, never a rate.
    expect(code(appearance, 'contact', 10)).toBe(code(appearance, 'contact', 600))
    expect(code(rev, 'contact', 10)).toBe(code(rev, 'contact', 600))
    // Missing and unknown arrangements are unavailable, never a guessed outcome.
    expect(deriveChannel(qs, {}, rev).status).toBe('unavailable')
    expect(code(rev, 'half-touching')).toBe('invalid')
    expect(code(appearance, 'half-touching')).toBe('invalid')
  })

  it('quick-silver prediction grading follows contact, controls and soak time', () => {
    const qs = defOf('quick-silver')
    const gradeFor = (arrangement: string, minutes: number, choiceId: string) =>
      run(qs, [
        { type: 'setVariable', id: 'arrangement', value: arrangement },
        { type: 'setSimulatedMinutes', minutes },
        { type: 'next' },
        { type: 'predict', choiceId },
        { type: 'next' },
      ]).prediction?.grade
    expect(gradeFor('contact', 10, 'tarnish-lifts')).toBe('right')
    expect(gradeFor('contact', 10, 'tarnish-stays')).toBe('wrong')
    expect(gradeFor('contact', 0, 'tarnish-stays')).toBe('right')
    expect(gradeFor('noncontact', 10, 'tarnish-stays')).toBe('right')
    expect(gradeFor('noncontact', 10, 'tarnish-lifts')).toBe('wrong')
    expect(gradeFor('dry', 10, 'tarnish-stays')).toBe('right')
  })

  it('quick-silver derivations are deterministic and complete through the five explanation items', () => {
    const qs = defOf('quick-silver')
    const apparatus = { arrangement: 'contact' }
    expect(deriveAllObservations(qs, apparatus, simulation, 10)).toEqual(
      deriveAllObservations(qs, apparatus, simulation, 10),
    )
    expect(qs.explanation.map((e) => e.id)).toEqual([
      'quick-silver-contact-path',
      'quick-silver-reduction',
      'quick-silver-aluminium-oxidation',
      'quick-silver-control',
      'quick-silver-limits',
    ])
    const done = run(qs, [
      { type: 'setVariable', id: 'arrangement', value: 'contact' },
      { type: 'setSimulatedMinutes', minutes: 10 },
      { type: 'next' },
      { type: 'predict', choiceId: 'tarnish-lifts' },
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
      { type: 'answerExplain', answer: ['path-complete'] },
      { type: 'answerExplain', answer: ['compound-reduced'] },
      { type: 'answerExplain', answer: ['aluminium-oxidised'] },
      { type: 'answerExplain', answer: ['control-shows-path-needed'] },
      { type: 'answerExplain', answer: ['professional-assessment'] },
    ])
    // C04: the contact trial alone is not complete (the noncontact control is required too).
    expect(done.phase).toBe('observe')
    expect(done.explainDone).toBe(true)
    expect(done.prediction).toMatchObject({ questionId: 'quick-silver-lift', choiceId: 'tarnish-lifts', grade: 'right' })
  })
})

describe('Exp6 Silver Pennies: polarity, controls and powered duration', () => {
  const def = defOf('silver-pennies')
  const plating = channelOf(def, 'plating')
  const appearance = channelOf(def, 'penny-appearance')
  const at = (channel: typeof plating, mode: string, minutes = 60) =>
    deriveChannel(def, { circuitMode: mode }, channel, simulation, minutes)
  const code = (channel: typeof plating, mode: string, minutes = 60) => {
    const o = at(channel, mode, minutes)
    return o.status === 'reading' ? o.value : o.reason
  }

  it('correct polarity names zinc as the positive anode and the penny as the negative cathode', () => {
    expect(at(plating, 'correct')).toMatchObject({ status: 'reading', value: 'zinc-coating-on-penny', anode: 'Zn', cathode: 'Cu', unit: '—' })
    expect(at(plating, 'correct').status === 'reading' && at(plating, 'correct').provenance.source).toContain('cKit Experiment 6')
  })

  it('reversed polarity swaps the anode/cathode roles and prevents the intended penny coating', () => {
    expect(at(plating, 'reversed')).toMatchObject({ status: 'reading', value: 'no-zinc-coating-on-penny', anode: 'Cu', cathode: 'Zn' })
    expect(code(appearance, 'reversed')).toBe('silver-penny-reversed')
  })

  it('no-power and disconnected controls prevent the intended coating, with distinct appearance codes', () => {
    expect(code(plating, 'no-power')).toBe('no-zinc-coating-on-penny')
    expect(code(plating, 'disconnected')).toBe('no-zinc-coating-on-penny')
    expect(code(appearance, 'no-power')).toBe('silver-penny-no-power')
    expect(code(appearance, 'disconnected')).toBe('silver-penny-disconnected')
  })

  it('powered-duration bands are deterministic and never a thickness value', () => {
    expect(SILVER_PENNY_STANDARD_MINUTES).toBe(60)
    expect(SILVER_PENNY_PROLONGED_MINUTES).toBe(180)
    expect(code(plating, 'correct', 0)).toBe('no-zinc-coating-on-penny')
    expect(code(appearance, 'correct', 0)).toBe('silver-penny-not-applied')
    expect(code(appearance, 'correct', 1)).toBe('silver-penny-brief-bright')
    expect(code(appearance, 'correct', 59)).toBe('silver-penny-brief-bright')
    expect(code(appearance, 'correct', 60)).toBe('silver-penny-standard-bright')
    expect(code(appearance, 'correct', 179)).toBe('silver-penny-standard-bright')
    expect(code(appearance, 'correct', 180)).toBe('silver-penny-prolonged-duller')
    expect(code(appearance, 'correct', 240)).toBe('silver-penny-prolonged-duller')
    for (const minutes of [0, 1, 60, 180]) {
      const o = at(appearance, 'correct', minutes)
      expect(o.unit).toBe('—')
      expect(o.status === 'reading' && typeof o.value).toBe('string')
    }
  })

  it('missing and unknown circuit modes are unavailable, never a guessed outcome', () => {
    expect(deriveChannel(def, {}, plating).status).toBe('unavailable')
    expect(code(plating, 'half-connected')).toBe('invalid')
    expect(code(appearance, 'half-connected')).toBe('invalid')
  })

  it('prediction grading follows polarity, controls and powered time', () => {
    const gradeFor = (mode: string, minutes: number, choiceId: string) =>
      run(def, [
        { type: 'setVariable', id: 'circuitMode', value: mode },
        { type: 'setSimulatedMinutes', minutes },
        { type: 'next' },
        { type: 'predict', choiceId },
        { type: 'next' },
      ]).prediction?.grade
    expect(gradeFor('correct', 60, 'zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('correct', 240, 'zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('correct', 0, 'no-zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('correct', 0, 'zinc-coating-on-penny')).toBe('wrong')
    expect(gradeFor('reversed', 60, 'no-zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('reversed', 60, 'zinc-coating-on-penny')).toBe('wrong')
    expect(gradeFor('no-power', 60, 'no-zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('disconnected', 60, 'no-zinc-coating-on-penny')).toBe('right')
    expect(gradeFor('correct', 60, 'coating-on-zinc-electrode')).toBe('wrong')
  })

  it('derivations are deterministic for the prolonged powered run', () => {
    const apparatus = { circuitMode: 'correct' }
    expect(deriveAllObservations(def, apparatus, simulation, 240)).toEqual(
      deriveAllObservations(def, apparatus, simulation, 240),
    )
  })

  it('a full correct-polarity session completes with evidence and eight explanation items', () => {
    let s = run(def, [
      { type: 'setVariable', id: 'circuitMode', value: 'correct' },
      { type: 'setSimulatedMinutes', minutes: SILVER_PENNY_STANDARD_MINUTES },
      { type: 'next' },
      { type: 'predict', choiceId: 'zinc-coating-on-penny' },
      { type: 'next' },
    ])
    expect(s.phase).toBe('run')
    expect(s.prediction).toMatchObject({ questionId: 'silver-pennies-outcome', choiceId: 'zinc-coating-on-penny', grade: 'right' })
    expect(s.observations?.find((o) => o.channelId === 'penny-appearance')).toMatchObject({
      status: 'reading',
      value: 'silver-penny-standard-bright',
    })

    s = run(def, [
      { type: 'recordObservation', channelId: 'coating-observed', text: 'A silver-coloured coating covers the copper penny.' },
      { type: 'next' },
      { type: 'setReflection', text: 'The coating is zinc on copper, not silver all the way through.' },
      { type: 'next' },
    ], s)
    expect(s.phase).toBe('explain')

    const answers: string[][] = [
      ['zn-anode-penny-cathode'],
      ['zinc-ions-reduced'],
      ['zinc-oxidised'],
      ['source-drives-electrolysis'],
      ['reversed-arrangement', 'no-power-control', 'incomplete-circuit'],
      ['zinc-coating-copper-underneath'],
      ['guide-example-duller-not-thickness'],
      ['hydrogen-may-occur'],
    ]
    expect(def.explanation.map((item) => item.id)).toEqual([
      'silver-pennies-polarity',
      'silver-pennies-cathode',
      'silver-pennies-anode',
      'silver-pennies-external-drive',
      'silver-pennies-controls',
      'silver-pennies-not-silver',
      'silver-pennies-duration',
      'silver-pennies-bubbles',
    ])
    for (const answer of answers) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
    expect(s.phase).toBe('complete')
    expect(s.checkpoints.map((c) => c.kind)).toEqual(['trial', 'explanation', 'completion'])
    expect(s.checkpoints[0]?.simulatedMinutes).toBe(SILVER_PENNY_STANDARD_MINUTES)
    expect(completionSummary(def, s)).toEqual({
      status: 'mastered',
      attempts: 1,
      predictionFirstTry: { questionId: 'silver-pennies-outcome', choiceId: 'zinc-coating-on-penny', grade: 'right', attempt: 1 },
      predictionFirstTryRight: true,
      explanationFirstTryAll: true,
      evidenceCheckpoints: 3,
      learnerObservations: 1,
      simulatedMinutes: SILVER_PENNY_STANDARD_MINUTES,
      explanationAttempts: 8,
      reflectionPresent: true,
    })
  })
})

describe('session state transitions (fixture definition)', () => {
  const happy: ExperimentAction[] = [
    ...setVars([
      ['leftMetal', 'Fe'],
      ['rightMetal', 'Cu'],
      ['switch', true],
    ]),
    { type: 'next' },
    { type: 'predict', choiceId: 'A' },
    { type: 'next' },
  ]

  it('runs the full path: setup → predict → run → observe → explain → complete', () => {
    let s = run(fixtureDef, happy)
    expect(s.phase).toBe('run')
    expect(s.prediction?.grade).toBe('right')
    expect(s.predictionHistory).toHaveLength(1)
    expect(s.observations?.map((o) => o.channelId)).toEqual(['pd', 'roles'])
    expect(s.checkpoints.map((c) => [c.seq, c.kind])).toEqual([[1, 'trial']])
    expect(s.checkpoints[0]!.observations).toHaveLength(2)
    expect(completionSummary(fixtureDef, s)).toBeNull()

    s = run(fixtureDef, [
      { type: 'recordObservation', channelId: 'notes', text: 'Invented fixture note (not a measurement).' },
      { type: 'next' },
      { type: 'next' },
      { type: 'answerExplain', answer: ['magic'] },
    ], s)
    expect(s.phase).toBe('explain')
    expect(s.hint).toBe('Fixture hint.')
    expect(s.explainFirstTry).toEqual([false])
    expect(s.learnerObservations).toHaveLength(1)
    expect(s.learnerObservations[0]!.unit).toBe('—')

    s = experimentReducer(s, { type: 'answerExplain', answer: ['potentials'] }, fixtureDef)
    expect(s.phase).toBe('complete')
    expect(s.checkpoints.map((c) => c.kind)).toEqual(['trial', 'explanation', 'completion'])
    expect(completionSummary(fixtureDef, s)).toEqual({
      status: 'completed',
      attempts: 1,
      predictionFirstTry: { questionId: 'fixture-anode', choiceId: 'A', grade: 'right', attempt: 1 },
      predictionFirstTryRight: true,
      explanationFirstTryAll: false,
      evidenceCheckpoints: 3,
      learnerObservations: 1,
      simulatedMinutes: 0,
      explanationAttempts: 2,
      reflectionPresent: false,
    })
  })

  it('guards phases and choices: invalid actions leave the state untouched', () => {
    const s0 = initialExperimentState(fixtureDef)
    expect(experimentReducer(s0, { type: 'next' }, fixtureDef)).toBe(s0) // apparatus not ready
    expect(experimentReducer(s0, { type: 'predict', choiceId: 'A' }, fixtureDef)).toBe(s0) // wrong phase
    expect(experimentReducer(s0, { type: 'retry' }, fixtureDef)).toBe(s0) // nothing to retry yet
    const predicting = run(fixtureDef, [...setVars([['leftMetal', 'Fe'], ['rightMetal', 'Cu'], ['switch', true]]), { type: 'next' }])
    expect(experimentReducer(predicting, { type: 'setVariable', id: 'leftMetal', value: 'Zn' }, fixtureDef)).toBe(predicting) // apparatus locked
    expect(experimentReducer(predicting, { type: 'predict', choiceId: 'LEFT' }, fixtureDef)).toBe(predicting) // unknown choice
    expect(experimentReducer(predicting, { type: 'next' }, fixtureDef)).toBe(predicting) // no prediction yet
    const running = run(fixtureDef, happy)
    expect(experimentReducer(running, { type: 'recordObservation', channelId: 'pd', text: 'derived channels are not learner-recorded' }, fixtureDef)).toBe(running)
    expect(experimentReducer(running, { type: 'recordObservation', channelId: 'notes', text: '   ' }, fixtureDef)).toBe(running)
    expect(experimentReducer(running, { type: 'answerExplain', answer: ['potentials'] }, fixtureDef)).toBe(running)
  })

  it('retry keeps the evidence trail and first-try records, and freezes earlier checkpoints against later trials', () => {
    let s = run(fixtureDef, [...happy, { type: 'next' }, { type: 'next' }, { type: 'answerExplain', answer: ['potentials'] }])
    expect(s.phase).toBe('complete')
    const frozen = JSON.parse(JSON.stringify(s.checkpoints[0])) as unknown
    s = experimentReducer(s, { type: 'retry' }, fixtureDef)
    expect(s.phase).toBe('setup')
    expect(s.attempt).toBe(2)
    expect(s.apparatus).toEqual({})
    expect(s.predictionHistory).toHaveLength(1)
    s = run(fixtureDef, [
      ...setVars([['leftMetal', 'Zn'], ['rightMetal', 'Cu'], ['switch', true]]),
      { type: 'next' },
      { type: 'predict', choiceId: 'B' },
      { type: 'next' },
    ], s)
    expect(s.predictionHistory.map((p) => p.grade)).toEqual(['right', 'wrong'])
    expect(s.checkpoints[0]).toEqual(frozen)
    expect(s.checkpoints.map((c) => c.seq)).toEqual([1, 2, 3, 4])
  })

  it('replaying the same actions yields the identical state (determinism)', () => {
    const path: ExperimentAction[] = [
      ...happy,
      { type: 'recordObservation', channelId: 'notes', text: 'Replayed fixture note.' },
      { type: 'next' },
      { type: 'next' },
      { type: 'answerExplain', answer: ['potentials'] },
    ]
    expect(run(fixtureDef, path)).toEqual(run(fixtureDef, path))
  })

  it('restart returns a fresh session including records', () => {
    const s = run(fixtureDef, happy)
    expect(experimentReducer(s, { type: 'restart' }, fixtureDef)).toEqual(initialExperimentState(fixtureDef))
  })
})

describe('prediction grading at trial time', () => {
  it('a glass or copper-copper sample grades ungraded, never right or wrong', () => {
    const s = run(exp3, [
      ...setVars([
        ['sampleStrip', 'glass'],
        ['clipsAttached', true],
        ['leadOrientation', 'guide'],
      ]),
      { type: 'next' },
      { type: 'predict', choiceId: 'sample' },
      { type: 'next' },
    ])
    expect(s.prediction?.grade).toBe('ungraded')
    const cu = run(exp3, [
      ...setVars([
        ['sampleStrip', 'Cu'],
        ['clipsAttached', true],
        ['leadOrientation', 'guide'],
      ]),
      { type: 'next' },
      { type: 'predict', choiceId: 'sample' },
      { type: 'next' },
    ])
    expect(cu.prediction?.grade).toBe('ungraded')
  })

  it('the guide-anode prediction grades by the sample strip role', () => {
    const setup = [
      ...setVars([
        ['sampleStrip', 'Mg'],
        ['clipsAttached', true],
        ['leadOrientation', 'guide'],
      ]),
      { type: 'next' },
    ] as ExperimentAction[]
    const right = run(exp3, [...setup, { type: 'predict', choiceId: 'sample' }, { type: 'next' }])
    expect(right.prediction?.grade).toBe('right')
    const wrong = run(exp3, [...setup, { type: 'predict', choiceId: 'copper' }, { type: 'next' }])
    expect(wrong.prediction?.grade).toBe('wrong')
  })

})

describe('Experiment 4: Poly Coat sessions (six trials, grading, reset, completion)', () => {
  const def = defOf('poly-coat')
  const toRun = (sample: string, environment: string, choiceId: string) =>
    run(def, [
      { type: 'setVariable', id: 'sample', value: sample },
      { type: 'setVariable', id: 'environment', value: environment },
      { type: 'next' },
      { type: 'predict', choiceId },
      { type: 'next' },
    ])
  const obsOf = (state: ExperimentSessionState) => state.observations?.find((o) => o.channelId === 'reaction-observation')

  it('predicts before running and grades either strong environment as most vigorous', () => {
    expect(toRun('bare', 'strongAcid', 'strongAcid').prediction?.grade).toBe('right')
    expect(toRun('bare', 'strongBase', 'strongBase').prediction?.grade).toBe('right')
    expect(toRun('bare', 'water', 'cola').prediction?.grade).toBe('wrong')
    const headless = run(def, [
      { type: 'setVariable', id: 'sample', value: 'bare' },
      { type: 'setVariable', id: 'environment', value: 'water' },
      { type: 'next' },
      { type: 'next' },
    ])
    expect(headless.phase).toBe('predict')
    expect(headless.observations).toBeNull()
  })

  it('records each trial in the checkpoint trail and survives retry + round-trip', () => {
    const first = toRun('bare', 'strongBase', 'strongBase')
    expect(obsOf(first)).toMatchObject({ status: 'reading', value: 'can-bare-strong-base' })
    const retried = run(def, [{ type: 'retry' }], first)
    expect(retried.observations).toBeNull()
    expect(retried.checkpoints).toHaveLength(1)
    const second = run(def, [
      { type: 'setVariable', id: 'sample', value: 'lined' },
      { type: 'setVariable', id: 'environment', value: 'copperSulfateSalt' },
      { type: 'next' },
      { type: 'predict', choiceId: 'strongAcid' },
      { type: 'next' },
    ], retried)
    expect(obsOf(second)).toMatchObject({ status: 'reading', value: 'can-lined-copper-salt' })
    const restored = fromSessionCheckpoint(toSessionCheckpoint(second), def)
    expect(restored?.checkpoints).toHaveLength(2)
    expect(restored?.observations).toEqual(second.observations)
  })

  it('restart clears records back to a fresh session', () => {
    const running = toRun('bare', 'water', 'water')
    const fresh = run(def, [{ type: 'restart' }], running)
    expect(fresh.phase).toBe('setup')
    expect(fresh.checkpoints).toHaveLength(0)
    expect(fresh.apparatus).toEqual({})
  })

  it('completes only after the ten-item explanation, keeping first-try evidence', () => {
    const explaining = run(def, [{ type: 'next' }, { type: 'next' }], toRun('bare', 'copperSulfateSalt', 'strongAcid'))
    expect(explaining.phase).toBe('explain')
    expect(completionSummary(def, explaining)).toBeNull()
    const correct = [
      'oxide-film',
      'layers-differ',
      'obs-dulled',
      'slow-disturb',
      'amphoteric',
      'hydrogen',
      'polymer-resists',
      'copper-deposit',
      'ph-not-everything',
      'protect-intact-maintain',
    ]
    const done = run(def, correct.map((answer) => ({ type: 'answerExplain', answer: [answer] } as ExperimentAction)), explaining)
    // C04: one solution is not the six-solution investigation; the explanation is kept for the next trials.
    expect(done.phase).toBe('observe')
    expect(done.explainDone).toBe(true)
    expect(completionSummary(def, done)).toBeNull()
    const summary = completionSummary(def, completeOfficially(def, { predict: 'strongAcid' }))
    expect(summary?.predictionFirstTry?.grade).toBe('right')
    expect(summary?.explanationFirstTryAll).toBe(true)
  })
})

describe('Experiment 1: steel-wool guide observations (qualitative, checkpoint-gated)', () => {
  const def = defOf('corrosion-exposure')
  const earlyAt = (medium: string, minutes: number) =>
    deriveChannel(def, { medium }, channelOf(def, 'early-observation'), simulation, minutes)
  const lateAt = (medium: string, minutes: number) =>
    deriveChannel(def, { medium }, channelOf(def, 'late-observation'), simulation, minutes)
  const val = (o: Observation) => (o.status === 'reading' ? String(o.value) : o.reason)

  it('reproduces the guide example pattern at both checkpoints for all four liquids', () => {
    expect(val(earlyAt('water', 15))).toBe('wool-little-early-change')
    expect(val(earlyAt('saltWater', 20))).toBe('wool-murky-early')
    expect(val(earlyAt('peroxide', 15))).toBe('wool-peroxide-early')
    expect(val(earlyAt('peroxideSalt', 15))).toBe('wool-extensive-early')
    expect(val(lateAt('water', 1440))).toBe('wool-rust-late')
    expect(val(lateAt('saltWater', 1440))).toBe('wool-rust-late')
    expect(val(lateAt('peroxide', 1440))).toBe('wool-peroxide-late')
    expect(val(lateAt('peroxideSalt', 1440))).toBe('wool-darkened-late')
  })

  it('gates each look on simulated time: unavailable (too-early), never a number', () => {
    expect(val(earlyAt('water', 14))).toBe('too-early')
    expect(val(earlyAt('water', 15))).toBe('wool-little-early-change')
    expect(val(lateAt('peroxideSalt', 1439))).toBe('too-early')
    expect(val(lateAt('peroxideSalt', 1440))).toBe('wool-darkened-late')
    const o = earlyAt('water', 15)
    expect(o.unit).toBe('—')
    expect(o.status === 'reading' && typeof o.value).toBe('string')
  })

  it('keeps guide provenance (not placeholder) and refuses missing or unknown liquids', () => {
    const o = earlyAt('saltWater', 15)
    expect(o.status === 'reading' && o.provenance.placeholder).toBe(false)
    expect(o.status === 'reading' && o.provenance.source).toContain('cKit Experiment 1')
    const missing = deriveChannel(def, {}, channelOf(def, 'early-observation'), simulation, 1440)
    expect(missing.status).toBe('unavailable')
    if (missing.status === 'unavailable') expect(missing.reason).toBe('missing-apparatus')
    expect(val(earlyAt('vinegar', 1440))).toBe('invalid')
  })

  // C04: every Exp1 trial starts at the initial look and moves forward to a later look.
  const toRun = (medium: string, choiceId: string, minutes: number) =>
    run(def, [
      { type: 'setVariable', id: 'medium', value: medium },
      { type: 'next' },
      { type: 'predict', choiceId },
      { type: 'next' },
      // Rules version 2: a new trial writes its 15–20-minute note before it may pass that look.
      ...(minutes >= 15
        ? ([
            { type: 'advanceTime', minutes: Math.min(minutes, 20) },
            { type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST NOTE', certainty: 'observed' },
          ] as ExperimentAction[])
        : []),
      ...((minutes > 0 && minutes < 15) || minutes > 20 ? [{ type: 'advanceTime', minutes } as ExperimentAction] : []),
    ])
  const obsOf = (state: ExperimentSessionState, channelId: string) =>
    (state.observations ?? []).find((o) => o.channelId === channelId)

  it('runs a trial only after a prediction, freezing both checkpoint looks at each look', () => {
    const s = toRun('peroxideSalt', 'peroxideSalt', 20)
    expect(s.phase).toBe('run')
    expect(s.prediction?.grade).toBe('right')
    expect(val(obsOf(s, 'early-observation')!)).toBe('wool-extensive-early')
    expect(val(obsOf(s, 'late-observation')!)).toBe('too-early')
    // The initial look and the 20-minute look are both frozen.
    expect(s.checkpoints.map((c) => c.simulatedMinutes)).toEqual([0, 20])
    // No prediction: next cannot conjure a headless trial.
    const headless = run(def, [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'setSimulatedMinutes', minutes: 1440 },
      { type: 'next' },
      { type: 'next' },
    ])
    expect(headless.phase).toBe('predict')
    expect(headless.observations).toBeNull()
    expect(headless.checkpoints).toHaveLength(0)
  })

  it('grades the most-change prediction against the guide example', () => {
    expect(toRun('water', 'peroxideSalt', 1440).prediction?.grade).toBe('right')
    expect(toRun('water', 'water', 1440).prediction?.grade).toBe('wrong')
    expect(toRun('peroxideSalt', 'peroxide', 1440).prediction?.grade).toBe('wrong')
  })

  it('keeps the evidence trail across retry and checkpoint round-trip (compare flow)', () => {
    const first = toRun('peroxideSalt', 'peroxideSalt', 20)
    const retried = run(def, [{ type: 'retry' }], first)
    expect(retried.simulatedMinutes).toBe(0)
    expect(retried.observations).toBeNull()
    expect(retried.checkpoints).toHaveLength(2)
    expect(retried.checkpoints[1]?.simulatedMinutes).toBe(20)
    const second = run(def, [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
      { type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST NOTE', certainty: 'observed' },
      { type: 'advanceTime', minutes: 1440 },
    ], retried)
    expect(val(obsOf(second, 'late-observation')!)).toBe('wool-rust-late')
    const restored = fromSessionCheckpoint(toSessionCheckpoint(second), def)
    expect(restored?.checkpoints).toHaveLength(5)
    expect(restored?.simulatedMinutes).toBe(1440)
    expect(restored?.observations).toEqual(second.observations)
  })

  it('completes only after the ACME explanation, keeping first-try evidence for the teacher', () => {
    const running = toRun('saltWater', 'peroxideSalt', 1440)
    const explaining = run(def, [{ type: 'next' }, { type: 'next' }], running)
    expect(explaining.phase).toBe('explain')
    expect(completionSummary(def, explaining)).toBeNull()
    const correct = ['acme-correct', 'both-on-wool', 'obs-then-interp', 'pattern-correct', 'ions-conduct', 'bubbles-not-proof', 'protect-dry-barrier', 'qualitative']
    const done = run(def, correct.map((answer) => ({ type: 'answerExplain', answer: [answer] } as ExperimentAction)), explaining)
    // C04: one liquid is not complete; all four liquids at the initial, 5- and 15–20-minute looks are.
    expect(done.phase).toBe('observe')
    expect(completionSummary(def, done)).toBeNull()
    const summary = completionSummary(def, completeOfficially(def, { predict: 'peroxideSalt' }))
    expect(summary?.predictionFirstTry?.grade).toBe('right')
    expect(summary?.explanationFirstTryAll).toBe(true)
  })
})

describe('Exp 3 explanation: evidence-gated, misconception feedback, retries', () => {
  const toExplain = () => {
    let s = run(exp3, [
      ...setVars([
        ['sampleStrip', 'Mg'],
        ['clipsAttached', true],
        ['leadOrientation', 'guide'],
      ]),
      { type: 'next' },
      { type: 'predict', choiceId: 'sample' },
      { type: 'next' },
    ])
    for (let i = 0; i < 5 && s.phase !== 'explain'; i++) s = experimentReducer(s, { type: 'next' }, exp3)
    return s
  }
  const answer = (s: ExperimentSessionState, ans: string[]) => experimentReducer(s, { type: 'answerExplain', answer: ans }, exp3)
  const correctAnswers: string[][] = [
    ['different-potentials'],
    ['ions-loop'],
    ['anode-to-cathode'],
    ['anode-gives', 'wire-carries', 'cathode-receives'],
    ['sign-flips'],
    ['no-circuit'],
    ['ocv'],
    ['zinc-sacrifices'],
  ]

  it('the explanation cannot be answered before a trial has produced evidence', () => {
    const s0 = initialExperimentState(exp3)
    expect(exp3.explanation.length).toBeGreaterThanOrEqual(3)
    expect(experimentReducer(s0, { type: 'answerExplain', answer: ['different-potentials'] }, exp3)).toBe(s0)
    const explained = toExplain()
    expect(explained.phase).toBe('explain')
    expect(explained.observations).not.toBeNull()
  })

  it('a wrong distractor gets its own misconception feedback, not a generic message', () => {
    let s = toExplain()
    s = answer(s, ['different-potentials']) // item 0 correct
    const wrongPath = answer(s, ['electrons-through-juice'])
    expect(wrongPath.lastFeedback?.correct).toBe(false)
    expect(wrongPath.lastFeedback?.text).toContain('Electrons cannot travel through the juice')
    const wrongPath2 = answer(s, ['wire-both'])
    expect(wrongPath2.lastFeedback?.text).toContain('only electrons move along it')
    // still on the same item, retry allowed
    expect(wrongPath.explainIndex).toBe(1)
    const fixed = answer(wrongPath, ['ions-loop'])
    expect(fixed.lastFeedback?.correct).toBe(true)
    expect(fixed.explainIndex).toBe(2)
  })

  it('sequence items fall back to the item-level incorrect feedback', () => {
    let s = toExplain()
    for (const ans of correctAnswers.slice(0, 3)) s = answer(s, ans)
    const wrongSeq = answer(s, ['cathode-receives', 'anode-gives', 'wire-carries'])
    expect(wrongSeq.lastFeedback?.correct).toBe(false)
    expect(wrongSeq.lastFeedback?.text).toBe(exp3.explanation[3]?.feedbackIncorrect)
  })

  it('completing every item from trial evidence completes the session and reports first-try success', () => {
    let s = toExplain()
    for (const ans of correctAnswers) s = answer(s, ans)
    // C04: one metal pair is not complete; the explanation is passed and kept.
    expect(s.phase).toBe('observe')
    expect(s.explainDone).toBe(true)
    expect(completionSummary(exp3, s)).toBeNull()
    const summary = completionSummary(exp3, completeOfficially(exp3))
    expect(summary?.explanationFirstTryAll).toBe(true)
    expect(summary?.explanationAttempts).toBe(correctAnswers.length)
  })

  it('a wrong answer followed by a retry completes but is not first-try', () => {
    let s = toExplain()
    s = answer(s, ['juice-makes-voltage'])
    expect(s.lastFeedback?.text).toContain('copper against copper would still read a voltage')
    for (const ans of correctAnswers) s = answer(s, ans)
    expect(s.phase).toBe('observe')
    expect(s.explainFirstTry[0]).toBe(false)
    expect(s.explainAttempts).toHaveLength(correctAnswers.length + 1)
    const summary = completionSummary(exp3, completeOfficially(exp3, { missFirst: [exp3.explanation[0]!.id] }))
    expect(summary?.status).toBe('completed')
    expect(summary?.explanationFirstTryAll).toBe(false)
    expect(summary?.explanationAttempts).toBe(correctAnswers.length + 1)
  })
})

describe('checkpoint round-trip, damage and migration', () => {
  const completed = () =>
    run(fixtureDef, [
      ...setVars([
        ['leftMetal', 'Fe'],
        ['rightMetal', 'Cu'],
        ['switch', true],
      ]),
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
      { type: 'answerExplain', answer: ['potentials'] },
    ])

  it('a saved session resumes exactly, mid-flow and complete', () => {
    const mid = run(fixtureDef, [
      ...setVars([
        ['leftMetal', 'Fe'],
        ['rightMetal', 'Cu'],
        ['switch', true],
      ]),
      { type: 'next' },
    ])
    expect(fromSessionCheckpoint(toSessionCheckpoint(mid), fixtureDef)).toEqual(mid)
    const done = completed()
    expect(fromSessionCheckpoint(toSessionCheckpoint(done), fixtureDef)).toEqual(done)
  })

  it('tampered or foreign checkpoints load as damaged (null), not as guesses', () => {
    const good = toSessionCheckpoint(completed())
    const tampered = (mutate: (c: never) => void) => {
      const c = JSON.parse(JSON.stringify(good)) as never
      mutate(c)
      return fromSessionCheckpoint(c, fixtureDef)
    }
    expect(tampered((c: { experimentId: string }) => (c.experimentId = 'other'))).toBeNull()
    // (An unknown apparatus variable is content drift, not corruption: it is
    // dropped by repairState — covered in the drift tests below.)
    expect(tampered((c: { state: { explainDone: boolean } }) => (c.state.explainDone = false))).toBeNull()
    expect(tampered((c: { version: number }) => (c.version = 99))).toBeNull()
    expect(fromSessionCheckpoint(null, fixtureDef)).toBeNull()
    expect(fromSessionCheckpoint({ version: 2, experimentId: 'fruit-juice-objective', state: good.state }, fixtureDef)).toBeNull()
  })

  it('migrates the v1 fixture format (no history/learner/checkpoints) to v2', () => {
    const running = run(fixtureDef, [
      ...setVars([
        ['leftMetal', 'Fe'],
        ['rightMetal', 'Cu'],
        ['switch', true],
      ]),
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
    ])
    const v1 = {
      version: 1,
      experimentId: fixtureDef.experimentId,
      state: {
        experimentId: fixtureDef.experimentId,
        phase: 'observe',
        attempt: 1,
        apparatus: running.apparatus,
        prediction: running.prediction,
        observations: running.observations,
        explainIndex: 0,
        explainFirstTry: [true],
        explainDone: false,
        hint: null,
      },
    }
    const loaded = fromSessionCheckpoint(v1, fixtureDef)
    expect(loaded?.phase).toBe('observe')
    expect(loaded?.predictionHistory).toEqual([running.prediction])
    expect(loaded?.learnerObservations).toEqual([])
    expect(loaded?.checkpoints).toHaveLength(1)
    expect(loaded?.checkpoints[0]).toMatchObject({ seq: 1, attempt: 1, kind: 'trial', phase: 'observe' })
    expect(loaded?.checkpoints[0]?.observations).toHaveLength(2)
    // And the migrated state itself round-trips as v2.
    expect(fromSessionCheckpoint(toSessionCheckpoint(loaded!), fixtureDef)).toEqual(loaded)
  })

  it('learner-recorded channels never appear among derived observations', () => {
    const def = defOf('mr-copper-miss-sulfate')
    const derived = deriveAllObservations(def, { specimenMetal: 'Zn' })
    expect(derived.map((o: Observation) => o.channelId)).toEqual(['displacement'])
    const o = deriveChannel(def, { specimenMetal: 'Zn' }, channelOf(def, 'observed-change'))
    expect(o.status).toBe('unavailable')
    expect(o.provenance.kind).toBe('learner-recorded')
  })

  it('fixture learner channel provenance is marked fixture, never sourced-model', () => {
    const o = deriveChannel(fixtureDef, { leftMetal: 'Fe', rightMetal: 'Cu', switch: true }, channelOf(fixtureDef, 'notes'))
    expect(o.provenance.kind).toBe('fixture')
    expect(o.provenance.source).toContain('FIXTURE')
  })
})

describe('simulated time (a recorded trial condition, never real waiting)', () => {
  const toRun = (minutes: number) =>
    run(fixtureDef, [
      ...setVars([
        ['leftMetal', 'Fe'],
        ['rightMetal', 'Cu'],
        ['switch', true],
      ]),
      { type: 'setSimulatedMinutes', minutes },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
    ])

  it('records the set simulated time in the trial checkpoint and the completion summary', () => {
    const running = toRun(90)
    expect(running.checkpoints[0]?.simulatedMinutes).toBe(90)
    const done = run(fixtureDef, [{ type: 'next' }, { type: 'next' }, { type: 'answerExplain', answer: ['potentials'] }], running)
    expect(completionSummary(fixtureDef, done)?.simulatedMinutes).toBe(90)
  })

  it('rejects negative and non-finite times, and setting the clock outside setup', () => {
    const s0 = initialExperimentState(fixtureDef)
    expect(experimentReducer(s0, { type: 'setSimulatedMinutes', minutes: -5 }, fixtureDef)).toBe(s0)
    expect(experimentReducer(s0, { type: 'setSimulatedMinutes', minutes: Number.NaN }, fixtureDef)).toBe(s0)
    const predicting = run(fixtureDef, [...setVars([['leftMetal', 'Fe'], ['rightMetal', 'Cu'], ['switch', true]]), { type: 'next' }])
    expect(experimentReducer(predicting, { type: 'setSimulatedMinutes', minutes: 30 }, fixtureDef)).toBe(predicting)
  })

  it('retry resets the clock for the new attempt but the frozen checkpoint keeps its value', () => {
    const running = toRun(90)
    const retried = experimentReducer({ ...running, phase: 'observe' }, { type: 'retry' }, fixtureDef)
    expect(retried.simulatedMinutes).toBe(0)
    expect(retried.checkpoints[0]?.simulatedMinutes).toBe(90)
  })

  it('migrates a v2 checkpoint (no simulatedMinutes anywhere) to v3 with zeros', () => {
    const v3 = toSessionCheckpoint(toRun(45))
    const v2 = JSON.parse(JSON.stringify(v3)) as { version: number; state: { simulatedMinutes: number; checkpoints: { simulatedMinutes: number }[] } }
    v2.version = 2
    delete (v2.state as unknown as Record<string, unknown>).simulatedMinutes
    for (const c of v2.state.checkpoints) delete (c as unknown as Record<string, unknown>).simulatedMinutes
    const loaded = fromSessionCheckpoint(v2, fixtureDef)
    expect(loaded?.simulatedMinutes).toBe(0)
    expect(loaded?.checkpoints[0]?.simulatedMinutes).toBe(0)
    // The migrated state round-trips as the current version.
    expect(fromSessionCheckpoint(toSessionCheckpoint(loaded!), fixtureDef)?.simulatedMinutes).toBe(0)
  })
})

describe('formative assessment items (single / multiple / sequence)', () => {
  // Synthetic fixture definition (test-only, claims no science) exercising
  // all three item kinds deterministically.
  const formativeDef: ExperimentDefinition = {
    experimentId: 'fixture-formative',
    variables: [
      { id: 'specimen', label: 'Specimen (fixture)', kind: 'metal', required: true, options: ['Fe', 'Zn'], source: FIXTURE_SOURCE },
    ],
    channels: [
      { id: 'notes', label: 'Notes (fixture)', derivation: 'learner-recorded', unit: '—', reads: ['specimen'], source: FIXTURE_SOURCE },
    ],
    prediction: {
      id: 'fixture-p',
      prompt: 'Predict?',
      choices: [
        { id: 'A', text: 'A' },
        { id: 'B', text: 'B' },
      ],
      grading: { kind: 'not-graded' },
      source: FIXTURE_SOURCE,
    },
    explanation: [
      {
        id: 's1',
        kind: 'single',
        prompt: 'Pick one?',
        choices: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
        correctChoiceId: 'a',
        hint: 'H1',
        feedbackCorrect: 'FB-C1',
        feedbackIncorrect: 'FB-I1',
        source: FIXTURE_SOURCE,
      },
      {
        id: 'm1',
        kind: 'multiple',
        prompt: 'Pick all that apply?',
        choices: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
          { id: 'c', text: 'C' },
        ],
        correctChoiceIds: ['a', 'c'],
        hint: 'H2',
        feedbackCorrect: 'FB-C2',
        feedbackIncorrect: 'FB-I2',
        source: FIXTURE_SOURCE,
      },
      {
        id: 'q1',
        kind: 'sequence',
        prompt: 'Put in order?',
        choices: [
          { id: 'y', text: 'Y' },
          { id: 'x', text: 'X' },
          { id: 'z', text: 'Z' },
        ],
        correctOrder: ['x', 'y', 'z'],
        hint: 'H3',
        feedbackCorrect: 'FB-C3',
        feedbackIncorrect: 'FB-I3',
        source: FIXTURE_SOURCE,
      },
    ],
    sources: [FIXTURE_SOURCE],
    assumptions: ['FIXTURE: test only.'],
    completion: { conditions: [], explanation: 'required', source: FIXTURE_SOURCE },
  }

  const toExplain = () =>
    run(formativeDef, [
      { type: 'setVariable', id: 'specimen', value: 'Fe' },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
    ])

  it('grades single, multiple (exact set, any order) and sequence (exact order) with corrective feedback and attempt history', () => {
    let s = toExplain()
    expect(s.phase).toBe('explain')

    // Multiple-choice item after a correct single: a subset is wrong.
    s = experimentReducer(s, { type: 'answerExplain', answer: ['a'] }, formativeDef)
    expect(s.lastFeedback).toEqual({ itemId: 's1', correct: true, text: 'FB-C1' })
    expect(s.explainIndex).toBe(1)
    s = experimentReducer(s, { type: 'answerExplain', answer: ['a'] }, formativeDef)
    expect(s.phase).toBe('explain')
    expect(s.hint).toBe('H2')
    expect(s.lastFeedback).toEqual({ itemId: 'm1', correct: false, text: 'FB-I2' })
    expect(s.explainFirstTry).toEqual([true, false, true])
    // The exact set, submitted in a different order, is correct.
    s = experimentReducer(s, { type: 'answerExplain', answer: ['c', 'a'] }, formativeDef)
    expect(s.lastFeedback).toEqual({ itemId: 'm1', correct: true, text: 'FB-C2' })
    expect(s.explainAttempts.map((a) => [a.itemId, a.correct])).toEqual([
      ['s1', true],
      ['m1', false],
      ['m1', true],
    ])

    // Sequence: presented order [y,x,z] is wrong; exact order completes.
    s = experimentReducer(s, { type: 'answerExplain', answer: ['y', 'x', 'z'] }, formativeDef)
    expect(s.lastFeedback).toEqual({ itemId: 'q1', correct: false, text: 'FB-I3' })
    s = experimentReducer(s, { type: 'answerExplain', answer: ['x', 'y', 'z'] }, formativeDef)
    expect(s.phase).toBe('complete')
    const summary = completionSummary(formativeDef, s)
    expect(summary?.explanationAttempts).toBe(5)
    expect(summary?.explanationFirstTryAll).toBe(false)
  })

  it('rejects malformed answers without recording an attempt', () => {
    const s = toExplain()
    for (const answer of [[], ['nope'], ['a', 'a'], ['a', 'b']]) {
      expect(experimentReducer(s, { type: 'answerExplain', answer }, formativeDef)).toBe(s)
    }
    const atMultiple = experimentReducer(s, { type: 'answerExplain', answer: ['a'] }, formativeDef)
    expect(experimentReducer(atMultiple, { type: 'answerExplain', answer: ['a', 'a'] }, formativeDef)).toBe(atMultiple)
    expect(experimentReducer(atMultiple, { type: 'answerExplain', answer: ['x'] }, formativeDef)).toBe(atMultiple)
  })

  it('reflection is settable after observations begin, capped, unscored, and cleared by restart', () => {
    const running = run(formativeDef, [
      { type: 'setVariable', id: 'specimen', value: 'Fe' },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
    ])
    expect(experimentReducer(initialExperimentState(formativeDef), { type: 'setReflection', text: 'too early' }, formativeDef).reflection).toBe('')
    const noted = experimentReducer(running, { type: 'setReflection', text: 'I changed my mind about the order.' }, formativeDef)
    expect(noted.reflection).toBe('I changed my mind about the order.')
    expect(experimentReducer(noted, { type: 'setReflection', text: 'x'.repeat(1001) }, formativeDef)).toBe(noted)
    const restored = fromSessionCheckpoint(toSessionCheckpoint(noted), formativeDef)
    expect(restored?.reflection).toBe('I changed my mind about the order.')
    expect(experimentReducer(noted, { type: 'restart' }, formativeDef).reflection).toBe('')
  })

  it('migrates a v3 checkpoint (no formative fields) to v4 with empty defaults', () => {
    const v4 = toSessionCheckpoint(toExplain())
    const v3 = JSON.parse(JSON.stringify(v4)) as { version: number; state: Record<string, unknown> }
    v3.version = 3
    delete v3.state.explainAttempts
    delete v3.state.lastFeedback
    delete v3.state.reflection
    const loaded = fromSessionCheckpoint(v3, formativeDef)
    expect(loaded?.explainAttempts).toEqual([])
    expect(loaded?.lastFeedback).toBeNull()
    expect(loaded?.reflection).toBe('')
  })
})

describe('retry starts a genuine new attempt; the passed explanation belongs to the investigation (C04)', () => {
  it('after completing and retrying, attempt 2 records a new trial and completes without repeating the explanation', () => {
    const setup: ExperimentAction[] = [
      { type: 'setVariable', id: 'leftMetal', value: 'Fe' },
      { type: 'setVariable', id: 'rightMetal', value: 'Cu' },
      { type: 'setVariable', id: 'switch', value: true },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
    ]
    // Attempt 1: wrong first try, then correct.
    let s = run(fixtureDef, [...setup, { type: 'answerExplain', answer: ['magic'] }, { type: 'answerExplain', answer: ['potentials'] }])
    expect(s.phase).toBe('complete')
    expect(s.explainFirstTry).toEqual([false])

    const retried = experimentReducer(s, { type: 'retry' }, fixtureDef)
    expect(retried.phase).toBe('setup')
    expect(retried.attempt).toBe(2)
    // The explanation was passed in attempt 1: it is not asked again (no duplicate quiz).
    expect(retried.explainDone).toBe(true)
    // Evidence trail and attempt history survive the retry.
    expect(retried.predictionHistory).toHaveLength(1)
    expect(retried.explainAttempts).toHaveLength(2)
    expect(retried.checkpoints.length).toBeGreaterThan(0)

    // Attempt 2: a new trial, then observe → complete directly.
    const s2 = run(fixtureDef, setup, retried)
    expect(s2.phase).toBe('complete')
    expect(s2.predictionHistory).toHaveLength(2)
    const summary = completionSummary(fixtureDef, s2)
    expect(summary?.attempts).toBe(2)
    // First-try status stays the investigation's real first try (attempt 1 had a miss).
    expect(summary?.status).toBe('completed')
    expect(summary?.explanationAttempts).toBe(2)
    const midAttempt2 = run(fixtureDef, setup.slice(0, 6), retried)
    expect(fromSessionCheckpoint(toSessionCheckpoint(midAttempt2), fixtureDef)?.phase).toBe('run')
  })
})

describe('governing-variable changes cascade-clear inapplicable dependents (deadlock regression)', () => {
  it('changing or clearing the governing variable removes dependents instead of stranding setup', () => {
    const def = cascadeDef
    const s = run(def, setVars([
      ['governor', 'on'],
      ['dependent', 'yes'],
    ]))
    expect(apparatusStatus(def, s.apparatus).ready).toBe(true)
    const changed = experimentReducer(s, { type: 'setVariable', id: 'governor', value: 'off' }, def)
    expect(changed.apparatus.dependent).toBeUndefined()
    expect(apparatusStatus(def, changed.apparatus)).toEqual({ ready: true, problems: [] })
    const cleared = experimentReducer(s, { type: 'setVariable', id: 'governor', value: null }, def)
    expect(cleared.apparatus.dependent).toBeUndefined()
    expect(apparatusStatus(def, cleared.apparatus).problems).toEqual(['missing:governor'])
  })
})

describe('checkpoint repair across content drift (sessions survive def updates)', () => {
  const runningState = () =>
    run(fixtureDef, [
      { type: 'setVariable', id: 'leftMetal', value: 'Fe' },
      { type: 'setVariable', id: 'rightMetal', value: 'Cu' },
      { type: 'setVariable', id: 'switch', value: true },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
    ])

  it('an added explanation item pads explainFirstTry instead of wiping the session', () => {
    const drifted: ExperimentDefinition = {
      ...fixtureDef,
      explanation: [
        ...fixtureDef.explanation,
        { ...fixtureDef.explanation[0]!, id: 'fixture-extra' },
      ],
    }
    const loaded = fromSessionCheckpoint(toSessionCheckpoint(runningState()), drifted)
    expect(loaded).not.toBeNull()
    expect(loaded?.explainFirstTry).toEqual([true, true])
    expect(loaded?.apparatus.leftMetal).toBe('Fe')
  })

  it('renamed prediction choices drop the stale prediction but keep apparatus and observations', () => {
    const drifted: ExperimentDefinition = {
      ...fixtureDef,
      prediction: {
        ...fixtureDef.prediction,
        choices: fixtureDef.prediction.choices.map((c) => ({ ...c, id: `renamed-${c.id}` })),
      },
    }
    const loaded = fromSessionCheckpoint(toSessionCheckpoint(runningState()), drifted)
    expect(loaded).not.toBeNull()
    expect(loaded?.prediction).toBeNull()
    expect(loaded?.predictionHistory).toEqual([])
    expect(loaded?.apparatus.leftMetal).toBe('Fe')
    expect(loaded?.observations).toHaveLength(2)
  })

  it('unknown apparatus variables and stale attempt records are dropped, not fatal', () => {
    const checkpoint = JSON.parse(JSON.stringify(toSessionCheckpoint(runningState()))) as {
      state: Record<string, unknown> & { apparatus: Record<string, unknown>; explainAttempts: unknown[] }
    }
    checkpoint.state.apparatus.ghost = 'Fe'
    checkpoint.state.explainAttempts = [{ itemId: 'removed-item', answer: ['x'], correct: true, feedback: 'gone' }]
    const loaded = fromSessionCheckpoint(checkpoint, fixtureDef)
    expect(loaded).not.toBeNull()
    expect(loaded?.apparatus.ghost).toBeUndefined()
    expect(loaded?.explainAttempts).toEqual([])
  })

  it('structural corruption is still rejected after repair', () => {
    const checkpoint = JSON.parse(JSON.stringify(toSessionCheckpoint(runningState()))) as {
      state: Record<string, unknown>
    }
    checkpoint.state.phase = 'complete' // explainDone is false: cross-field violation
    expect(fromSessionCheckpoint(checkpoint, fixtureDef)).toBeNull()
  })
})

describe('C08: Exp2 ranking separates the evidence from the cKit reference order', () => {
  const exp2 = experimentDefs.find((d) => d.experimentId === 'mr-copper-miss-sulfate')!
  const item = exp2.explanation.find((i) => i.id === 'displacement-order')!
  if (item.kind !== 'sequence') throw new Error('expected a sequence item')
  // At the ranking question: every earlier item answered correctly.
  const atRanking = () => {
    let s = completeOfficially(exp2, { skipExplanation: true })
    s = experimentReducer(s, { type: 'next' }, exp2)
    for (const earlier of exp2.explanation.slice(0, exp2.explanation.indexOf(item))) {
      s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(earlier) }, exp2)
    }
    expect(s.explainIndex).toBe(exp2.explanation.indexOf(item))
    return s
  }
  const graded = (order: string[]) => experimentReducer(atRanking(), { type: 'answerExplain', answer: order }, exp2).explainAttempts.at(-1)!

  it('accepts the reference order, and tin/lead either way (the bench cannot separate them)', () => {
    expect(graded(['mg', 'al', 'zn', 'fe', 'sn', 'pb']).correct).toBe(true)
    expect(graded(['mg', 'al', 'zn', 'fe', 'pb', 'sn']).correct).toBe(true)
  })

  it('still requires everything the evidence and the oxide-film idea do separate', () => {
    expect(graded(['mg', 'zn', 'fe', 'al', 'sn', 'pb']).correct).toBe(false) // aluminium ranked by its delay
    expect(graded(['al', 'mg', 'zn', 'fe', 'sn', 'pb']).correct).toBe(false)
    expect(graded(['mg', 'al', 'zn', 'sn', 'fe', 'pb']).correct).toBe(false)
    // A repeated metal is not an answer at all: nothing is recorded.
    const s = atRanking()
    expect(experimentReducer(s, { type: 'answerExplain', answer: ['mg', 'al', 'zn', 'fe', 'sn', 'sn'] }, exp2)).toEqual(s)
  })

  it('feedback names the reference order as the guide’s, separate from the evidence', () => {
    expect(item.feedbackCorrect).toMatch(/cKit guide’s reference order is Mg, Al, Zn, Fe, Sn, Pb/)
    expect(item.feedbackCorrect).toMatch(/cannot separate them/)
    // The hint is a clue, not the order.
    expect(item.hint).not.toMatch(/Mg, Al|Aluminium follows|Tin and lead sit/)
  })
})
