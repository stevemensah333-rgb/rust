// Presentation-mapping tests for the Exp4 bench: recorded codes attributed
// to the exact sample × environment trial, and code → trait vocabulary.
// Fixtures use the domain's recorded checkpoint shape; outcomes themselves
// belong to the domain tests.
import { describe, expect, it } from 'vitest'
import type { EvidenceCheckpoint, ExperimentSessionState, ObservationSummary } from '../../sim/experiment'
import { polyCoatTraits, recordedPolyCoatCount, recordedPolyCoatLooks } from './polyCoatView'

const summary = (value: string | null): ObservationSummary => ({
  channelId: 'reaction-observation',
  status: value === null ? 'unavailable' : 'reading',
  value,
  unit: '—',
  reason: value === null ? 'missing-apparatus' : null,
  source: 'fixture',
  placeholder: false,
})

const checkpoint = (seq: number, code: string | null, minutes = 0): EvidenceCheckpoint => ({
  seq,
  attempt: 1,
  phase: 'run',
  kind: 'trial',
  simulatedMinutes: minutes,
  observations: [summary(code)],
})

const stateWith = (checkpoints: EvidenceCheckpoint[]): ExperimentSessionState =>
  ({ checkpoints }) as unknown as ExperimentSessionState

describe('recordedPolyCoatLooks attributes codes to their exact trial', () => {
  it('starts pristine with no checkpoints', () => {
    expect(recordedPolyCoatLooks(stateWith([]))).toEqual({ lined: {}, bare: {}, damaged: {} })
  })

  it('keeps lined and bare evidence separate per environment, watching latest win', () => {
    const looks = recordedPolyCoatLooks(stateWith([
      checkpoint(1, 'can-lined-water'),
      checkpoint(2, 'can-bare-strong-acid'),
      checkpoint(3, 'can-lined-strong-acid'),
      checkpoint(4, 'can-bare-copper-salt'),
      checkpoint(5, 'can-bare-water'),
    ]))
    expect(looks.damaged).toEqual({})
    expect(looks.lined).toEqual({
      water: { code: 'can-lined-water', minutes: 0 },
      strongAcid: { code: 'can-lined-strong-acid', minutes: 0 },
    })
    expect(looks.bare).toEqual({
      strongAcid: { code: 'can-bare-strong-acid', minutes: 0 },
      copperSulfateSalt: { code: 'can-bare-copper-salt', minutes: 0 },
      water: { code: 'can-bare-water', minutes: 0 },
    })
  })

  it('keeps the simulated checkpoint time of the latest recording, and counts recorded trials', () => {
    const looks = recordedPolyCoatLooks(stateWith([
      checkpoint(1, 'can-bare-cola', 60),
      checkpoint(2, 'can-bare-cola', 1440),
      checkpoint(3, 'can-lined-strong-base', 30),
    ]))
    expect(looks.bare.cola).toEqual({ code: 'can-bare-cola', minutes: 1440 })
    expect(looks.lined.strongBase).toEqual({ code: 'can-lined-strong-base', minutes: 30 })
    expect(recordedPolyCoatCount(looks)).toBe(2)
    expect(recordedPolyCoatCount(recordedPolyCoatLooks(stateWith([])))).toBe(0)
  })

  it('ignores unavailable and unknown codes', () => {
    const looks = recordedPolyCoatLooks(stateWith([checkpoint(1, null), checkpoint(2, 'can-bare-typo')]))
    expect(looks).toEqual({ lined: {}, bare: {}, damaged: {} })
  })
})

describe('polyCoatTraits maps codes to drawing traits only', () => {
  const clean = { shielded: false, dull: false, vigorous: false, heat: false, linerRemains: false, copperDeposit: false, scratch: false }

  it('maps each guide code to exactly its indicated appearance', () => {
    expect(polyCoatTraits('can-bare-water')).toEqual(clean)
    expect(polyCoatTraits('can-bare-cola')).toEqual({ ...clean, dull: true })
    expect(polyCoatTraits('can-bare-vinegar')).toEqual({ ...clean, dull: true })
    expect(polyCoatTraits('can-bare-strong-acid')).toEqual({ ...clean, vigorous: true, heat: true })
    expect(polyCoatTraits('can-bare-strong-base')).toEqual({ ...clean, vigorous: true, heat: true })
    expect(polyCoatTraits('can-bare-copper-salt')).toEqual({ ...clean, dull: true, copperDeposit: true })
    expect(polyCoatTraits('can-lined-water')).toEqual({ ...clean, shielded: true })
    expect(polyCoatTraits('can-lined-copper-salt')).toEqual({ ...clean, shielded: true })
    expect(polyCoatTraits('can-lined-strong-base')).toEqual({ ...clean, vigorous: true, heat: true, linerRemains: true })
    // Damaged extension codes: scratch break plus the exposed-metal outcome at the break.
    expect(polyCoatTraits('can-damaged-water')).toEqual({ ...clean, scratch: true })
    expect(polyCoatTraits('can-damaged-cola')).toEqual({ ...clean, dull: true, scratch: true })
    expect(polyCoatTraits('can-damaged-strong-acid')).toEqual({ ...clean, vigorous: true, heat: true, linerRemains: true, scratch: true })
    expect(polyCoatTraits('can-damaged-copper-salt')).toEqual({ ...clean, copperDeposit: true, scratch: true })
  })

  it('keeps copper deposition a separate trait from any rust-like appearance', () => {
    const copper = polyCoatTraits('can-bare-copper-salt')
    expect(copper.copperDeposit).toBe(true)
    expect(copper.vigorous).toBe(false)
    expect(copper.linerRemains).toBe(false)
  })

  it('draws unrecorded and unknown codes pristine', () => {
    expect(polyCoatTraits(undefined)).toEqual(clean)
    expect(polyCoatTraits('can-lined-rust')).toEqual(clean)
  })
})
