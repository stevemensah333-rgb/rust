// Presentation-mapping tests for the Exp1 bench: recorded checkpoint codes →
// vessel traits. Fixtures are synthetic checkpoint summaries in the domain's
// recorded shape; the point under test is attribution and trait vocabulary,
// never a chemistry outcome (the domain owns those).
import { describe, expect, it } from 'vitest'
import type { EvidenceCheckpoint, ExperimentSessionState, ObservationSummary } from '../../sim/experiment'
import { recordedSteelWoolLooks, steelWoolEarlyTextOpen, steelWoolTraits, STEEL_WOOL_MEDIA } from './steelWoolView'

const summary = (channelId: string, value: string | null): ObservationSummary => ({
  channelId,
  status: value === null ? 'unavailable' : 'reading',
  value,
  unit: '—',
  reason: value === null ? 'too-early' : null,
  source: 'fixture',
  placeholder: false,
})

const checkpoint = (seq: number, kind: EvidenceCheckpoint['kind'], early: string | null, late: string | null): EvidenceCheckpoint => ({
  seq,
  attempt: 1,
  phase: kind === 'trial' ? 'run' : kind === 'explanation' ? 'explain' : 'complete',
  kind,
  simulatedMinutes: 1440,
  observations: [summary('early-observation', early), summary('late-observation', late)],
})

const stateWith = (checkpoints: EvidenceCheckpoint[]): ExperimentSessionState =>
  ({ checkpoints }) as unknown as ExperimentSessionState

describe('recordedSteelWoolLooks attributes recorded codes to the liquid actually run', () => {
  it('starts pristine: no checkpoints, no recorded looks', () => {
    const looks = recordedSteelWoolLooks(stateWith([]))
    for (const m of STEEL_WOOL_MEDIA) expect(looks[m]).toEqual({})
  })

  it('attributes a 24 h trial to its liquid via the early code, separating water from salt water', () => {
    const looks = recordedSteelWoolLooks(stateWith([
      checkpoint(1, 'trial', 'wool-little-early-change', 'wool-rust-late'),
      checkpoint(2, 'trial', 'wool-murky-early', 'wool-rust-late'),
    ]))
    expect(looks.water).toEqual({ early: 'wool-little-early-change', late: 'wool-rust-late' })
    expect(looks.saltWater).toEqual({ early: 'wool-murky-early', late: 'wool-rust-late' })
    expect(looks.peroxide).toEqual({})
    expect(looks.peroxideSalt).toEqual({})
  })

  it('keeps the latest recorded look per liquid across attempts and ignores repetition checkpoints', () => {
    const looks = recordedSteelWoolLooks(stateWith([
      checkpoint(1, 'trial', 'wool-extensive-early', null),
      checkpoint(2, 'explanation', 'wool-extensive-early', null),
      checkpoint(3, 'completion', 'wool-extensive-early', null),
      checkpoint(4, 'trial', 'wool-extensive-early', 'wool-darkened-late'),
    ]))
    expect(looks.peroxideSalt).toEqual({ early: 'wool-extensive-early', late: 'wool-darkened-late' })
  })

  it('never attributes a checkpoint whose early look is unavailable', () => {
    const looks = recordedSteelWoolLooks(stateWith([
      checkpoint(1, 'trial', null, null),
      checkpoint(2, 'trial', null, 'wool-rust-late'),
    ]))
    for (const m of STEEL_WOOL_MEDIA) expect(looks[m]).toEqual({})
  })
})

describe('steelWoolEarlyTextOpen holds back a liquid’s 15–20-minute guide text until a trial of it is open', () => {
  it('opens a liquid only when one of its trials is open', () => {
    const cps = [
      { ...checkpoint(1, 'trial', 'wool-little-early-change', null), attempt: 1 },
      { ...checkpoint(2, 'trial', 'wool-murky-early', null), attempt: 2 },
      { ...checkpoint(3, 'trial', 'wool-murky-early', null), attempt: 3 },
    ]
    const open = steelWoolEarlyTextOpen(stateWith(cps), (attempt) => attempt === 3)
    expect(open).toEqual({ water: false, saltWater: true, peroxide: false, peroxideSalt: false })
    expect(steelWoolEarlyTextOpen(stateWith(cps), () => true)).toEqual({ water: true, saltWater: true, peroxide: false, peroxideSalt: false })
  })
})

describe('steelWoolTraits maps recorded codes to visual vocabulary only', () => {
  it('maps each guide code to exactly its indicated appearance', () => {
    const clean = { rust: false, rustSpots: false, rustLiquid: false, murk: false, bubbles: false, darkened: false, disintegrated: false }
    expect(steelWoolTraits('wool-little-early-change')).toEqual(clean)
    // cKit p. 4, cup 2 at 15–20 min: murky solution, minute rust spots on the wool.
    expect(steelWoolTraits('wool-murky-early')).toEqual({ ...clean, murk: true, rustSpots: true })
    // cKit p. 4, cup 4 at 15–20 min: wool and solution rust coloured, disintegrating; p. 5: oxygen bubbles.
    expect(steelWoolTraits('wool-extensive-early')).toEqual({ ...clean, rust: true, rustLiquid: true, bubbles: true, disintegrated: true })
    expect(steelWoolTraits('wool-rust-late')).toEqual({ ...clean, rust: true })
    expect(steelWoolTraits('wool-darkened-late')).toEqual({ ...clean, darkened: true, disintegrated: true })
  })

  it('never draws the peroxide-alone sample as rusty, darkened, or fizzing', () => {
    for (const code of ['wool-peroxide-early', 'wool-peroxide-late']) {
      const traits = steelWoolTraits(code)
      expect(traits.rust).toBe(false)
      expect(traits.rustSpots).toBe(false)
      expect(traits.rustLiquid).toBe(false)
      expect(traits.darkened).toBe(false)
      expect(traits.bubbles).toBe(false)
      expect(traits.murk).toBe(false)
      expect(traits.disintegrated).toBe(false)
    }
  })

  it('draws unrecorded and unknown codes as clean pristine wool', () => {
    const clean = { rust: false, rustSpots: false, rustLiquid: false, murk: false, bubbles: false, darkened: false, disintegrated: false }
    expect(steelWoolTraits(undefined)).toEqual(clean)
    expect(steelWoolTraits('wool-rust-late-typo')).toEqual(clean)
  })
})
