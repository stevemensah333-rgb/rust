// Presentation-mapping tests for the Exp2 bench: recorded checkpoint codes →
// beaker traits. Fixtures are synthetic checkpoint summaries in the domain's
// recorded shape; the point under test is attribution and trait vocabulary,
// never a chemistry outcome (the domain owns those).
import { describe, expect, it } from 'vitest'
import type { EvidenceCheckpoint, ExperimentSessionState, ObservationSummary } from '../../sim/experiment'
import { recordedDisplacements, displacementTraits, DISPLACEMENT_METALS } from './displacementView'

const summary = (channelId: string, value: string | null): ObservationSummary => ({
  channelId,
  status: value === null ? 'unavailable' : 'reading',
  value,
  unit: '—',
  reason: value === null ? 'missing-apparatus' : null,
  source: 'fixture',
  placeholder: false,
})

const checkpoint = (seq: number, kind: EvidenceCheckpoint['kind'], code: string | null): EvidenceCheckpoint => ({
  seq,
  attempt: 1,
  phase: kind === 'trial' ? 'run' : kind === 'explanation' ? 'explain' : 'complete',
  kind,
  simulatedMinutes: 0,
  observations: [summary('displacement', code)],
})

const stateWith = (checkpoints: EvidenceCheckpoint[]): ExperimentSessionState =>
  ({ checkpoints }) as unknown as ExperimentSessionState

describe('recordedDisplacements attributes each recorded code to its specimen metal', () => {
  it('starts untouched: no checkpoints, nothing recorded for any metal', () => {
    const recorded = recordedDisplacements(stateWith([]))
    for (const m of DISPLACEMENT_METALS) expect(recorded[m]).toBeUndefined()
  })

  it('attributes distinct trials to distinct metals via their unique codes', () => {
    const recorded = recordedDisplacements(stateWith([
      checkpoint(1, 'trial', 'mg-rapid-deposit-bubbles'),
      checkpoint(2, 'trial', 'al-delayed-deposit-fade'),
      checkpoint(3, 'trial', 'sn-slow-cloudy'),
    ]))
    expect(recorded.Mg).toBe('mg-rapid-deposit-bubbles')
    expect(recorded.Al).toBe('al-delayed-deposit-fade')
    expect(recorded.Sn).toBe('sn-slow-cloudy')
    expect(recorded.Zn).toBeUndefined()
    expect(recorded.Fe).toBeUndefined()
    expect(recorded.Pb).toBeUndefined()
  })

  it('keeps the latest recorded code per metal across attempts and ignores repetition checkpoints', () => {
    const recorded = recordedDisplacements(stateWith([
      checkpoint(1, 'trial', 'zn-dark-red-deposit'),
      checkpoint(2, 'explanation', 'zn-dark-red-deposit'),
      checkpoint(3, 'completion', 'zn-dark-red-deposit'),
      checkpoint(4, 'trial', 'fe-red-copper-deposit'),
    ]))
    expect(recorded.Zn).toBe('zn-dark-red-deposit')
    expect(recorded.Fe).toBe('fe-red-copper-deposit')
  })

  it('never attributes a checkpoint whose displacement reading is unavailable', () => {
    const recorded = recordedDisplacements(stateWith([checkpoint(1, 'trial', null)]))
    for (const m of DISPLACEMENT_METALS) expect(recorded[m]).toBeUndefined()
  })
})

describe('displacementTraits draws only what the guide observation recorded', () => {
  const CLEAN = { deposit: 'none', bubbles: false, blueFaded: false, cloudy: false }

  it('untested and lead-style codes draw a plain specimen in blue solution', () => {
    expect(displacementTraits(undefined)).toEqual(CLEAN)
    expect(displacementTraits('pb-little-change')).toEqual(CLEAN)
    expect(displacementTraits('no-displacement')).toEqual(CLEAN)
    expect(displacementTraits('some-unknown-code')).toEqual(CLEAN)
  })

  it('magnesium draws bubbles over a reddish deposit; aluminium draws the faded blue', () => {
    expect(displacementTraits('mg-rapid-deposit-bubbles')).toEqual({ deposit: 'reddish', bubbles: true, blueFaded: false, cloudy: false })
    expect(displacementTraits('al-delayed-deposit-fade')).toEqual({ deposit: 'reddish', bubbles: false, blueFaded: true, cloudy: false })
  })

  it('zinc draws the dark deposit, iron the reddish one, tin only the cloudiness', () => {
    expect(displacementTraits('zn-dark-red-deposit')).toEqual({ deposit: 'dark', bubbles: false, blueFaded: false, cloudy: false })
    expect(displacementTraits('fe-red-copper-deposit')).toEqual({ deposit: 'reddish', bubbles: false, blueFaded: false, cloudy: false })
    expect(displacementTraits('sn-slow-cloudy')).toEqual({ deposit: 'none', bubbles: false, blueFaded: false, cloudy: true })
  })
})
