// The fixture definition here is synthetic (test-only ids), proving the
// mapping follows definition structure, not lab-specific chemistry.
import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { experimentReducer, initialExperimentState } from '../../sim/experiment'
import type { ExperimentDefinition } from '../../content/types'
import { galvanicBenchFor, galvanicReading } from './benchMapping'

const fixtureDef: ExperimentDefinition = {
  experimentId: 'fixture-bench-mapping',
  variables: [
    { id: 'leftCore', label: 'Left (fixture)', kind: 'metal', required: true, options: ['Fe', 'Cu'], source: 'FIXTURE: test only.' },
    { id: 'rightCore', label: 'Right (fixture)', kind: 'metal', required: true, options: ['Fe', 'Cu'], source: 'FIXTURE: test only.' },
    { id: 'joined', label: 'Joined (fixture)', kind: 'boolean', required: true, source: 'FIXTURE: test only.' },
  ],
  channels: [
    {
      id: 'gap',
      label: 'Gap (fixture)',
      derivation: 'potential-difference',
      unit: 'V',
      reads: ['leftCore', 'rightCore', 'joined'],
      source: 'FIXTURE: test only.',
    },
  ],
  prediction: {
    id: 'fixture-p',
    prompt: 'Which?',
    choices: [{ id: 'A', text: 'Left' }],
    grading: { kind: 'not-graded' },
    source: 'FIXTURE: test only.',
  },
  explanation: [],
  sources: ['FIXTURE: test only.'],
  assumptions: ['FIXTURE: test only.'],
  completion: { conditions: [], explanation: 'required', source: 'FIXTURE: test only.' },
}

describe('galvanicBenchFor', () => {
  it('maps two metal variables and the connected boolean onto bench slots and clips', () => {
    const m = galvanicBenchFor(fixtureDef, { leftCore: 'Fe', rightCore: 'Cu', joined: true })
    expect(m?.channelId).toBe('gap')
    expect(m?.bench).toEqual({ slots: ['Fe', 'Cu'], clips: [true, true], held: null })
  })

  it('clips stay off when disconnected or the slot is empty', () => {
    expect(galvanicBenchFor(fixtureDef, { leftCore: 'Fe', rightCore: 'Cu', joined: false })?.bench.clips).toEqual([false, false])
    expect(galvanicBenchFor(fixtureDef, { leftCore: 'Fe', joined: true })?.bench).toEqual({
      slots: ['Fe', null],
      clips: [true, false],
      held: null,
    })
  })

  it('returns null for a definition with no galvanic channel (generic schematic bench instead)', () => {
    const def = experimentDefFor('corrosion-exposure')!
    expect(galvanicBenchFor(def, { specimenMetal: 'Fe', environment: 'seawater' })).toBeNull()
  })

  it('the meter reading is the domain frozen observation — null before the run, never a stand-in zero', () => {
    const def = experimentDefFor('fruit-juice-objective')!
    let s = initialExperimentState(def)
    s = experimentReducer(s, { type: 'setVariable', id: 'sampleStrip', value: 'Fe' }, def)
    s = experimentReducer(s, { type: 'setVariable', id: 'clipsAttached', value: true }, def)
    s = experimentReducer(s, { type: 'setVariable', id: 'leadOrientation', value: 'guide' }, def)
    expect(galvanicReading(def, s)).toBeNull()
    s = experimentReducer(s, { type: 'next' }, def)
    s = experimentReducer(s, { type: 'predict', choiceId: 'sample' }, def)
    s = experimentReducer(s, { type: 'next' }, def)
    expect(s.phase).toBe('run')
    // Fe against Cu in the guide fruit cell reads the guide value 0.550 V.
    expect(galvanicReading(def, s)).toBeCloseTo(0.55, 9)
  })

  it('the fruit cell maps the sample strip against the fixed copper strip, in one cell', () => {
    const def = experimentDefFor('fruit-juice-objective')!
    const m = galvanicBenchFor(def, { sampleStrip: 'Mg', clipsAttached: true, leadOrientation: 'guide' })
    expect(m?.fruitCell).toBe(true)
    expect(m?.bench.slots).toEqual(['Mg', 'Cu'])
    expect(m?.bench.clips).toEqual([true, true])
    expect(m?.glassLeft).toBe(false)
    expect(m?.bench.reversed).toBe(false)
  })

  it('the glass control draws on the left but its reading stays null, never a stand-in zero', () => {
    const def = experimentDefFor('fruit-juice-objective')!
    const m = galvanicBenchFor(def, { sampleStrip: 'glass', clipsAttached: true, leadOrientation: 'guide' })
    expect(m?.glassLeft).toBe(true)
    expect(m?.bench.slots).toEqual([null, 'Cu'])
    let s = initialExperimentState(def)
    for (const a of [
      { type: 'setVariable', id: 'sampleStrip', value: 'glass' },
      { type: 'setVariable', id: 'clipsAttached', value: true },
      { type: 'setVariable', id: 'leadOrientation', value: 'guide' },
      { type: 'next' },
      { type: 'predict', choiceId: 'sample' },
      { type: 'next' },
    ] as const) {
      s = experimentReducer(s, a, def)
    }
    expect(s.phase).toBe('run')
    expect(galvanicReading(def, s)).toBeNull()
  })

  it('reversed leads carry through to the bench state', () => {
    const def = experimentDefFor('fruit-juice-objective')!
    const m = galvanicBenchFor(def, { sampleStrip: 'Zn', clipsAttached: true, leadOrientation: 'reversed' })
    expect(m?.bench.reversed).toBe(true)
    expect(m?.bench.slots).toEqual(['Zn', 'Cu'])
  })

  it('copper against copper reads a true zero from the domain (0, not null)', () => {
    const def = experimentDefFor('fruit-juice-objective')!
    let s = initialExperimentState(def)
    for (const a of [
      { type: 'setVariable', id: 'sampleStrip', value: 'Cu' },
      { type: 'setVariable', id: 'clipsAttached', value: true },
      { type: 'setVariable', id: 'leadOrientation', value: 'guide' },
      { type: 'next' },
      { type: 'predict', choiceId: 'sample' },
      { type: 'next' },
    ] as const) {
      s = experimentReducer(s, a, def)
    }
    expect(galvanicReading(def, s)).toBe(0)
  })
})
