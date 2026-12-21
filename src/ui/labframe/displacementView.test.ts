// Presentation-mapping tests for the Exp2 bench: recorded checkpoint codes →
// beaker traits. Fixtures are synthetic checkpoint summaries in the domain's
// recorded shape; the point under test is attribution and trait vocabulary,
// never a chemistry outcome (the domain owns those).
import { describe, expect, it } from 'vitest'
import type { EvidenceCheckpoint, ExperimentSessionState, ObservationSummary } from '../../sim/experiment'
import { recordedDisplacements, displacementTraits, displacementTraitsFor, displacementChips, activityOrderFromDef, DISPLACEMENT_METALS } from './displacementView'
import type { ExperimentDefinition } from '../../content/types'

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
  const CLEAN = { deposit: 'none', bubbles: false, blueFaded: false, cloudy: false, film: 'none' }

  it('untested and lead-style codes draw a plain specimen in blue solution', () => {
    expect(displacementTraits(undefined)).toEqual(CLEAN)
    expect(displacementTraits('pb-little-change')).toEqual(CLEAN)
    expect(displacementTraits('no-displacement')).toEqual(CLEAN)
    expect(displacementTraits('some-unknown-code')).toEqual(CLEAN)
  })

  it('magnesium draws bubbles over a copper deposit; aluminium draws the faded blue with its film breached', () => {
    expect(displacementTraits('mg-rapid-deposit-bubbles')).toEqual({ deposit: 'copper', bubbles: true, blueFaded: false, cloudy: false, film: 'none' })
    expect(displacementTraits('al-delayed-deposit-fade')).toEqual({ deposit: 'copper', bubbles: false, blueFaded: true, cloudy: false, film: 'breached' })
  })

  it('zinc draws the dark copper deposit, iron the same patterned copper (never rust), tin only the cloudiness', () => {
    expect(displacementTraits('zn-dark-red-deposit')).toEqual({ deposit: 'copperDark', bubbles: false, blueFaded: false, cloudy: false, film: 'none' })
    expect(displacementTraits('fe-red-copper-deposit')).toEqual({ deposit: 'copper', bubbles: false, blueFaded: false, cloudy: false, film: 'none' })
    expect(displacementTraits('sn-slow-cloudy')).toEqual({ deposit: 'none', bubbles: false, blueFaded: false, cloudy: true, film: 'none' })
  })

  it('aluminium carries its oxide film intact before any trial and breached after its recorded outcome', () => {
    expect(displacementTraitsFor('Al', undefined).film).toBe('intact')
    expect(displacementTraitsFor('Al', 'al-delayed-deposit-fade').film).toBe('breached')
    expect(displacementTraitsFor('Mg', undefined).film).toBe('none')
    expect(displacementTraitsFor('Pb', 'pb-little-change').film).toBe('none')
  })
})

describe('displacementChips tags outcomes in words, derived from traits', () => {
  it('maps each recorded outcome to its short tags', () => {
    expect(displacementChips('mg-rapid-deposit-bubbles', displacementTraits('mg-rapid-deposit-bubbles'))).toEqual(['deposit', 'bubbles'])
    expect(displacementChips('al-delayed-deposit-fade', displacementTraits('al-delayed-deposit-fade'))).toEqual(['deposit', 'fading'])
    expect(displacementChips('zn-dark-red-deposit', displacementTraits('zn-dark-red-deposit'))).toEqual(['darkDeposit'])
    expect(displacementChips('fe-red-copper-deposit', displacementTraits('fe-red-copper-deposit'))).toEqual(['deposit'])
    expect(displacementChips('sn-slow-cloudy', displacementTraits('sn-slow-cloudy'))).toEqual(['cloudy'])
    expect(displacementChips('pb-little-change', displacementTraits('pb-little-change'))).toEqual(['littleChange'])
    expect(displacementChips(undefined, displacementTraits(undefined))).toEqual([])
  })
})

describe('activityOrderFromDef reads the assessed sequence, never a hardcoded copy', () => {
  const defWith = (correctOrder: string[]): ExperimentDefinition =>
    ({ explanation: [{ id: 'displacement-order', kind: 'sequence', correctOrder }] }) as unknown as ExperimentDefinition

  it('returns the sequence item’s correct order as metal ids', () => {
    expect(activityOrderFromDef(defWith(['mg', 'al', 'zn', 'fe', 'sn', 'pb']))).toEqual(['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb'])
  })

  it('falls back to bench order when the item is missing or malformed', () => {
    expect(activityOrderFromDef({ explanation: [] } as unknown as ExperimentDefinition)).toEqual([...DISPLACEMENT_METALS])
    expect(activityOrderFromDef(defWith(['mg', 'al']))).toEqual([...DISPLACEMENT_METALS])
  })
})
