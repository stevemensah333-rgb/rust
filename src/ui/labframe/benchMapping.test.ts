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
    s = experimentReducer(s, { type: 'setVariable', id: 'metalA', value: 'Fe' }, def)
    s = experimentReducer(s, { type: 'setVariable', id: 'metalB', value: 'Cu' }, def)
    s = experimentReducer(s, { type: 'setVariable', id: 'electrolyte', value: 'seawater' }, def)
    s = experimentReducer(s, { type: 'setVariable', id: 'meterConnected', value: true }, def)
    expect(galvanicReading(def, s)).toBeNull()
    s = experimentReducer(s, { type: 'next' }, def)
    s = experimentReducer(s, { type: 'predict', choiceId: 'A' }, def)
    s = experimentReducer(s, { type: 'next' }, def)
    expect(s.phase).toBe('run')
    expect(galvanicReading(def, s)).toBeGreaterThan(0)
  })
})
