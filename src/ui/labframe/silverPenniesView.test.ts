// Presentation-mapping tests for the Exp6 bench: recorded checkpoint codes →
// penny-appearance traits. Fixtures are synthetic checkpoint summaries in the
// domain's recorded shape; the point under test is attribution and trait
// vocabulary, never a chemistry outcome (the domain owns those).
import { describe, expect, it } from 'vitest'
import type {
  EvidenceCheckpoint,
  ExperimentSessionState,
  Observation,
  ObservationSummary,
} from '../../sim/experiment'
import {
  currentSilverCode,
  currentSilverTraits,
  latestSilverByMode,
  recordedSilverTrials,
  silverCoverageTrait,
  silverDurationBand,
  silverLeadFeedback,
  silverLeadsForMode,
  silverModeForLeads,
  silverTraits,
} from './silverPenniesView'

const summary = (channelId: string, value: string | null): ObservationSummary => ({
  channelId,
  status: value === null ? 'unavailable' : 'reading',
  value,
  unit: '—',
  reason: value === null ? 'disconnected' : null,
  source: 'fixture',
  placeholder: false,
})

const checkpoint = (
  seq: number,
  kind: EvidenceCheckpoint['kind'],
  code: string | null,
  minutes = 60,
): EvidenceCheckpoint => ({
  seq,
  attempt: seq,
  phase: kind === 'trial' ? 'run' : kind === 'explanation' ? 'explain' : 'complete',
  kind,
  simulatedMinutes: minutes,
  observations: [summary('penny-appearance', code)],
})

const stateWith = (
  checkpoints: EvidenceCheckpoint[],
  observations: Observation[] = [],
): ExperimentSessionState =>
  ({ checkpoints, observations }) as unknown as ExperimentSessionState

const reading = (value: string): Observation => ({
  status: 'reading',
  channelId: 'penny-appearance',
  value,
  unit: '—',
  provenance: { kind: 'sourced-model', source: 'fixture', placeholder: false },
})

describe('silverTraits draws only what the recorded appearance code says', () => {
  const CLEAN = { coating: 'none', bubblesMayOccur: false, mode: null, band: 'none' }

  it('untested and unknown codes draw a clean copper penny', () => {
    expect(silverTraits(undefined)).toEqual(CLEAN)
    expect(silverTraits('some-unknown-code')).toEqual(CLEAN)
  })

  it('bright correct runs draw a bright zinc coating with possible hydrogen bubbles', () => {
    expect(silverTraits('silver-penny-brief-bright')).toEqual({
      coating: 'bright',
      bubblesMayOccur: true,
      mode: 'correct',
      band: 'brief',
    })
    expect(silverTraits('silver-penny-standard-bright')).toEqual({
      coating: 'bright',
      bubblesMayOccur: true,
      mode: 'correct',
      band: 'standard',
    })
  })

  it('prolonged correct runs draw the duller zinc coating', () => {
    expect(silverTraits('silver-penny-prolonged-duller')).toEqual({
      coating: 'duller',
      bubblesMayOccur: true,
      mode: 'correct',
      band: 'prolonged',
    })
  })

  it('controls draw no coating, each attributed to its own mode', () => {
    expect(silverTraits('silver-penny-not-applied')).toMatchObject({ coating: 'none', mode: 'correct', band: 'none' })
    expect(silverTraits('silver-penny-reversed')).toMatchObject({ coating: 'none', bubblesMayOccur: false, mode: 'reversed' })
    expect(silverTraits('silver-penny-no-power')).toMatchObject({ coating: 'none', bubblesMayOccur: false, mode: 'no-power' })
    expect(silverTraits('silver-penny-disconnected')).toMatchObject({ coating: 'none', bubblesMayOccur: false, mode: 'disconnected' })
  })
})

describe('currentSilverTraits follows the current attempt only', () => {
  it('is clean before a trial and clean after a retry resets observations', () => {
    expect(currentSilverTraits(stateWith([]))).toEqual({ coating: 'none', bubblesMayOccur: false, mode: null, band: 'none' })
    expect(currentSilverCode(stateWith([]))).toBeUndefined()
  })

  it('reads the current attempt’s recorded appearance', () => {
    const s = stateWith([], [reading('silver-penny-prolonged-duller')])
    expect(currentSilverTraits(s).coating).toBe('duller')
    expect(currentSilverCode(s)).toBe('silver-penny-prolonged-duller')
  })
})

describe('recordedSilverTrials attributes trial checkpoints by appearance code', () => {
  it('keeps trial checkpoints in order and skips explanation/completion repeats', () => {
    const trials = recordedSilverTrials(stateWith([
      checkpoint(1, 'trial', 'silver-penny-standard-bright', 60),
      checkpoint(2, 'explanation', 'silver-penny-standard-bright', 60),
      checkpoint(3, 'completion', 'silver-penny-standard-bright', 60),
      checkpoint(4, 'trial', 'silver-penny-reversed', 60),
      checkpoint(5, 'trial', 'silver-penny-prolonged-duller', 240),
    ]))
    expect(trials.map((t) => t.code)).toEqual([
      'silver-penny-standard-bright',
      'silver-penny-reversed',
      'silver-penny-prolonged-duller',
    ])
    expect(trials.map((t) => t.mode)).toEqual(['correct', 'reversed', 'correct'])
    expect(trials.map((t) => t.minutes)).toEqual([60, 60, 240])
  })

  it('latestSilverByMode keeps the newest trial per arrangement', () => {
    const trials = recordedSilverTrials(stateWith([
      checkpoint(1, 'trial', 'silver-penny-brief-bright', 10),
      checkpoint(2, 'trial', 'silver-penny-no-power', 60),
      checkpoint(3, 'trial', 'silver-penny-prolonged-duller', 240),
    ]))
    const latest = latestSilverByMode(trials)
    expect(latest.correct?.code).toBe('silver-penny-prolonged-duller')
    expect(latest['no-power']?.code).toBe('silver-penny-no-power')
    expect(latest.reversed).toBeUndefined()
    expect(latest.disconnected).toBeUndefined()
  })

  it('ignores unavailable and unknown appearances', () => {
    expect(recordedSilverTrials(stateWith([
      checkpoint(1, 'trial', null),
      checkpoint(2, 'trial', 'mystery-code'),
    ]))).toEqual([])
  })
})

describe('silverDurationBand mirrors the domain comparison bands', () => {
  it('maps simulated minutes to none/brief/standard/prolonged', () => {
    expect(silverDurationBand(0)).toBe('none')
    expect(silverDurationBand(-5)).toBe('none')
    expect(silverDurationBand(1)).toBe('brief')
    expect(silverDurationBand(59)).toBe('brief')
    expect(silverDurationBand(60)).toBe('standard')
    expect(silverDurationBand(179)).toBe('standard')
    expect(silverDurationBand(180)).toBe('prolonged')
    expect(silverDurationBand(1440)).toBe('prolonged')
  })
})


describe('close-up lead selection maps onto the existing circuitMode outcomes', () => {
  it('places zinc as anode and penny as cathode for the correct powered arrangement', () => {
    const leads = silverLeadsForMode('correct')
    expect(leads).toEqual({ positive: 'zinc', negative: 'penny', sourceOn: true })
    expect(silverModeForLeads(leads)).toBe('correct')
    expect(silverLeadFeedback(leads)).toBe('correct')
  })

  it('reports reversed polarity when the penny takes the positive lead', () => {
    const leads = { positive: 'penny', negative: 'zinc', sourceOn: true } as const
    expect(silverModeForLeads(leads)).toBe('reversed')
    expect(silverLeadFeedback(leads)).toBe('reversed')
  })

  it('keeps source-off as the no-power control even with leads connected', () => {
    const leads = { positive: 'zinc', negative: 'penny', sourceOn: false } as const
    expect(silverModeForLeads(leads)).toBe('no-power')
    expect(silverLeadFeedback(leads)).toBe('no-power')
  })

  it('treats a missing lead and a same-electrode pair as incomplete, with distinct feedback', () => {
    const missing = { positive: 'zinc', negative: 'unconnected', sourceOn: true } as const
    const same = { positive: 'zinc', negative: 'zinc', sourceOn: true } as const
    expect(silverModeForLeads(missing)).toBe('disconnected')
    expect(silverModeForLeads(same)).toBe('disconnected')
    expect(silverLeadFeedback(missing)).toBe('incomplete-missing')
    expect(silverLeadFeedback(same)).toBe('incomplete-same-electrode')
  })

  it('starts unset before any lead is placed', () => {
    expect(silverLeadsForMode(undefined)).toEqual({
      positive: 'unconnected',
      negative: 'unconnected',
      sourceOn: false,
    })
    expect(silverLeadFeedback(silverLeadsForMode(undefined))).toBe('unset')
  })

  it('derives coverage texture from the recorded band only', () => {
    expect(silverCoverageTrait('silver-penny-brief-bright')).toBe('patchy')
    expect(silverCoverageTrait('silver-penny-standard-bright')).toBe('broad')
    expect(silverCoverageTrait('silver-penny-prolonged-duller')).toBe('broad')
    expect(silverCoverageTrait('silver-penny-reversed')).toBe('none')
    expect(silverCoverageTrait(undefined)).toBe('none')
  })
})
