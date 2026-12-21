// Presentation-mapping tests for the Exp5 bench: recorded checkpoint codes →
// silver/aluminium traits. Fixtures are synthetic checkpoint summaries in the
// domain's recorded shape; the point under test is attribution and trait
// vocabulary, never a chemistry outcome (the domain owns those).
import { describe, expect, it } from 'vitest'
import type {
  EvidenceCheckpoint,
  ExperimentSessionState,
  Observation,
  ObservationSummary,
} from '../../sim/experiment'
import type { RecordedQuickTrial } from './quickSilverView'
import {
  currentQuickCode,
  currentQuickTraits,
  quickComparison,
  latestQuickByArrangement,
  quickDurationBand,
  quickFeedback,
  quickTraits,
  recordedQuickTrials,
} from './quickSilverView'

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
  minutes = 10,
): EvidenceCheckpoint => ({
  seq,
  attempt: seq,
  phase: kind === 'trial' ? 'run' : kind === 'explanation' ? 'explain' : 'complete',
  kind,
  simulatedMinutes: minutes,
  observations: [summary('silver-appearance', code)],
})

const stateWith = (
  checkpoints: EvidenceCheckpoint[],
  observations: Observation[] = [],
): ExperimentSessionState => ({ checkpoints, observations }) as unknown as ExperimentSessionState

const reading = (value: string): Observation => ({
  status: 'reading',
  channelId: 'silver-appearance',
  value,
  unit: '—',
  provenance: { kind: 'sourced-model', source: 'fixture', placeholder: false },
})

describe('quickTraits draws only what the recorded appearance code says', () => {
  const STARTING = { tarnish: 'strong', aluminium: 'bright', arrangement: null }

  it('untested and unknown codes draw the starting tarnished item', () => {
    expect(quickTraits(undefined)).toEqual(STARTING)
    expect(quickTraits('some-unknown-code')).toEqual(STARTING)
  })

  it('a recorded contact outcome lifts the tarnish and darkens the aluminium', () => {
    expect(quickTraits('quick-silver-lifted-bright')).toEqual({
      tarnish: 'lifted',
      aluminium: 'darkened',
      arrangement: 'contact',
    })
  })

  it('controls keep the tarnish strong, each attributed to its own arrangement', () => {
    expect(quickTraits('quick-silver-not-applied')).toMatchObject({ tarnish: 'strong', aluminium: 'bright', arrangement: 'contact' })
    expect(quickTraits('quick-silver-noncontact')).toMatchObject({ tarnish: 'strong', arrangement: 'noncontact' })
    expect(quickTraits('quick-silver-dry')).toMatchObject({ tarnish: 'strong', arrangement: 'dry' })
  })
})

describe('currentQuickTraits follows the current attempt only', () => {
  it('starts tarnished before a trial and after a retry resets observations', () => {
    expect(currentQuickTraits(stateWith([]))).toEqual({ tarnish: 'strong', aluminium: 'bright', arrangement: null })
    expect(currentQuickCode(stateWith([]))).toBeUndefined()
  })

  it('reads the current attempt’s recorded appearance', () => {
    const s = stateWith([], [reading('quick-silver-lifted-bright')])
    expect(currentQuickTraits(s)).toMatchObject({ tarnish: 'lifted', aluminium: 'darkened' })
    expect(currentQuickCode(s)).toBe('quick-silver-lifted-bright')
  })
})

describe('recordedQuickTrials attributes trial checkpoints by appearance code', () => {
  it('keeps trial checkpoints in order and skips explanation/completion repeats', () => {
    const trials = recordedQuickTrials(
      stateWith([
        checkpoint(1, 'trial', 'quick-silver-lifted-bright', 10),
        checkpoint(2, 'explanation', 'quick-silver-lifted-bright', 10),
        checkpoint(3, 'completion', 'quick-silver-lifted-bright', 10),
        checkpoint(4, 'trial', 'quick-silver-noncontact', 10),
        checkpoint(5, 'trial', 'quick-silver-dry', 30),
      ]),
    )
    expect(trials.map((t) => t.code)).toEqual([
      'quick-silver-lifted-bright',
      'quick-silver-noncontact',
      'quick-silver-dry',
    ])
    expect(trials.map((t) => t.arrangement)).toEqual(['contact', 'noncontact', 'dry'])
    expect(trials.map((t) => t.minutes)).toEqual([10, 10, 30])
  })

  it('latestQuickByArrangement keeps the newest trial per arrangement', () => {
    const trials = recordedQuickTrials(
      stateWith([
        checkpoint(1, 'trial', 'quick-silver-not-applied', 0),
        checkpoint(2, 'trial', 'quick-silver-lifted-bright', 10),
        checkpoint(3, 'trial', 'quick-silver-noncontact', 10),
      ]),
    )
    const latest = latestQuickByArrangement(trials)
    expect(latest.contact?.code).toBe('quick-silver-lifted-bright')
    expect(latest.noncontact?.code).toBe('quick-silver-noncontact')
    expect(latest.dry).toBeUndefined()
  })

  it('ignores unavailable and unknown appearances', () => {
    expect(
      recordedQuickTrials(
        stateWith([checkpoint(1, 'trial', null), checkpoint(2, 'trial', 'mystery-code')]),
      ),
    ).toEqual([])
  })
})

describe('quickDurationBand mirrors the virtual soak checkpoints', () => {
  it('maps simulated minutes to none/short/standard', () => {
    expect(quickDurationBand(0)).toBe('none')
    expect(quickDurationBand(-5)).toBe('none')
    expect(quickDurationBand(1)).toBe('short')
    expect(quickDurationBand(29)).toBe('short')
    expect(quickDurationBand(30)).toBe('standard')
    expect(quickDurationBand(600)).toBe('standard')
  })
})

describe('quickFeedback names path/electrolyte validity', () => {
  it('distinguishes unset, complete path, broken path and missing electrolyte', () => {
    expect(quickFeedback(undefined)).toBe('unset')
    expect(quickFeedback('contact')).toBe('contact')
    expect(quickFeedback('noncontact')).toBe('noncontact')
    expect(quickFeedback('dry')).toBe('dry')
  })
})

describe('quickComparison reads only the latest recorded contact + control trials', () => {
  const trial = (tarnish: 'strong' | 'lifted'): RecordedQuickTrial => ({
    seq: 1,
    attempt: 1,
    code: tarnish === 'lifted' ? 'quick-silver-lifted-bright' : 'quick-silver-noncontact',
    arrangement: 'contact',
    minutes: 10,
    traits: { tarnish, aluminium: tarnish === 'lifted' ? 'darkened' : 'bright', arrangement: 'contact' },
  })

  it('lifted contact against a still-tarnished noncontact control is lift-vs-stay', () => {
    expect(quickComparison({ contact: trial('lifted'), noncontact: trial('strong') })).toBe('lift-vs-stay')
  })

  it('both still tarnished (e.g. contact recorded with no soak) is both-stay', () => {
    expect(quickComparison({ contact: trial('strong'), noncontact: trial('strong') })).toBe('both-stay')
  })

  it('needs both recorded trials before any comparison is drawn', () => {
    expect(quickComparison({})).toBeNull()
    expect(quickComparison({ contact: trial('lifted') })).toBeNull()
    expect(quickComparison({ noncontact: trial('strong'), dry: trial('strong') })).toBeNull()
  })
})
