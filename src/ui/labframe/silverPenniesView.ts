// Exp6 bench presentation mapping: recorded checkpoint evidence → display
// traits for the virtual plating cell. Presentation only — this module reads
// the domain's frozen penny-appearance codes (see derivePlatingAppearance in
// src/sim/experiment.ts) and names drawing traits; it contains no chemistry
// and never computes an outcome the domain did not record. Before a trial,
// the current-trial traits are clean: arrangement labels may be previewed,
// but no coating is drawn until evidence exists. The coating drawn is zinc
// (bright hatch or matte dull speckle), never silver metal; the copper penny
// underneath is named in text whenever a coating is shown.
import {
  SILVER_PENNY_PROLONGED_MINUTES,
  SILVER_PENNY_STANDARD_MINUTES,
  type EvidenceCheckpoint,
  type ExperimentSessionState,
} from '../../sim/experiment'

export type SilverMode = 'correct' | 'reversed' | 'no-power' | 'disconnected'
export type SilverDurationBand = 'none' | 'brief' | 'standard' | 'prolonged'

export const SILVER_MODES: readonly SilverMode[] = ['correct', 'reversed', 'no-power', 'disconnected']

const MODE_BY_CODE: Record<string, SilverMode> = {
  'silver-penny-not-applied': 'correct',
  'silver-penny-brief-bright': 'correct',
  'silver-penny-standard-bright': 'correct',
  'silver-penny-prolonged-duller': 'correct',
  'silver-penny-reversed': 'reversed',
  'silver-penny-no-power': 'no-power',
  'silver-penny-disconnected': 'disconnected',
}

const BAND_BY_CODE: Record<string, SilverDurationBand> = {
  'silver-penny-not-applied': 'none',
  'silver-penny-brief-bright': 'brief',
  'silver-penny-standard-bright': 'standard',
  'silver-penny-prolonged-duller': 'prolonged',
  'silver-penny-reversed': 'none',
  'silver-penny-no-power': 'none',
  'silver-penny-disconnected': 'none',
}

export interface SilverTraits {
  /** Zinc coating drawn on the penny: none, bright (hatched), or duller (speckled). */
  coating: 'none' | 'bright' | 'duller'
  /** Hydrogen bubbles may occur near the cathode (guide wording — never "proof"). */
  bubblesMayOccur: boolean
  mode: SilverMode | null
  band: SilverDurationBand
}

const CLEAN: SilverTraits = { coating: 'none', bubblesMayOccur: false, mode: null, band: 'none' }

const TRAITS_BY_CODE: Record<string, SilverTraits> = {
  'silver-penny-not-applied': { coating: 'none', bubblesMayOccur: false, mode: 'correct', band: 'none' },
  'silver-penny-brief-bright': { coating: 'bright', bubblesMayOccur: true, mode: 'correct', band: 'brief' },
  'silver-penny-standard-bright': { coating: 'bright', bubblesMayOccur: true, mode: 'correct', band: 'standard' },
  'silver-penny-prolonged-duller': { coating: 'duller', bubblesMayOccur: true, mode: 'correct', band: 'prolonged' },
  'silver-penny-reversed': { coating: 'none', bubblesMayOccur: false, mode: 'reversed', band: 'none' },
  'silver-penny-no-power': { coating: 'none', bubblesMayOccur: false, mode: 'no-power', band: 'none' },
  'silver-penny-disconnected': { coating: 'none', bubblesMayOccur: false, mode: 'disconnected', band: 'none' },
}

/** Traits for a recorded appearance code; unrecorded or unknown codes draw a clean copper penny. */
export function silverTraits(code: string | undefined): SilverTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}

/** The current attempt's recorded appearance traits; clean before any trial has run. */
export function currentSilverTraits(state: ExperimentSessionState): SilverTraits {
  const obs = state.observations?.find((o) => o.channelId === 'penny-appearance' && o.status === 'reading')
  if (!obs || obs.status !== 'reading' || typeof obs.value !== 'string') return CLEAN
  return silverTraits(obs.value)
}

/** The current attempt's appearance code, when a trial has recorded one. */
export function currentSilverCode(state: ExperimentSessionState): string | undefined {
  const obs = state.observations?.find((o) => o.channelId === 'penny-appearance' && o.status === 'reading')
  if (!obs || obs.status !== 'reading' || typeof obs.value !== 'string') return undefined
  return obs.value
}

export interface RecordedSilverTrial {
  seq: number
  attempt: number
  code: string
  mode: SilverMode
  band: SilverDurationBand
  minutes: number
  traits: SilverTraits
}

function trialFromCheckpoint(cp: EvidenceCheckpoint): RecordedSilverTrial | null {
  if (cp.kind !== 'trial') return null
  const obs = cp.observations.find((o) => o.channelId === 'penny-appearance' && o.status === 'reading')
  if (!obs || typeof obs.value !== 'string') return null
  const mode = MODE_BY_CODE[obs.value]
  if (!mode) return null
  return {
    seq: cp.seq,
    attempt: cp.attempt,
    code: obs.value,
    mode,
    band: BAND_BY_CODE[obs.value] ?? 'none',
    minutes: cp.simulatedMinutes,
    traits: silverTraits(obs.value),
  }
}

/** Every recorded powered trial, in checkpoint order (trial checkpoints only — explanation/completion repeats are skipped). */
export function recordedSilverTrials(state: ExperimentSessionState): RecordedSilverTrial[] {
  const trials: RecordedSilverTrial[] = []
  for (const cp of state.checkpoints) {
    const trial = trialFromCheckpoint(cp)
    if (trial) trials.push(trial)
  }
  return trials
}

/** Latest recorded trial per circuit arrangement, for the comparison cards. */
export function latestSilverByMode(
  trials: readonly RecordedSilverTrial[],
): Partial<Record<SilverMode, RecordedSilverTrial>> {
  const latest: Partial<Record<SilverMode, RecordedSilverTrial>> = {}
  for (const trial of trials) latest[trial.mode] = trial
  return latest
}

/** The virtual duration band a simulated-minutes setting falls in (comparison checkpoint, not a measurement). */
export function silverDurationBand(minutes: number): SilverDurationBand {
  if (!Number.isFinite(minutes) || minutes <= 0) return 'none'
  if (minutes < SILVER_PENNY_STANDARD_MINUTES) return 'brief'
  if (minutes < SILVER_PENNY_PROLONGED_MINUTES) return 'standard'
  return 'prolonged'
}


/* Close-up tactile bench (2D equivalent): labelled lead connections map onto
   the SAME `circuitMode` domain variable — this presentation layer adds no
   new domain outcome, code, or chemistry. Coverage is a purely visual cue
   derived from the recorded appearance band (brief = patchy, standard/
   prolonged = broad); it is never a measured area or thickness. */

export type SilverLeadTarget = 'zinc' | 'penny' | 'unconnected'

export type SilverLeadFeedback =
  | 'unset'
  | 'correct'
  | 'reversed'
  | 'no-power'
  | 'incomplete-missing'
  | 'incomplete-same-electrode'

export interface SilverLeadSelection {
  positive: SilverLeadTarget
  negative: SilverLeadTarget
  sourceOn: boolean
}

export const SILVER_LEADS_UNSET: SilverLeadSelection = {
  positive: 'unconnected',
  negative: 'unconnected',
  sourceOn: false,
}

/** Canonical lead placement reproducing each existing domain mode. */
export const SILVER_LEADS_BY_MODE: Record<SilverMode, SilverLeadSelection> = {
  correct: { positive: 'zinc', negative: 'penny', sourceOn: true },
  reversed: { positive: 'penny', negative: 'zinc', sourceOn: true },
  'no-power': { positive: 'zinc', negative: 'penny', sourceOn: false },
  disconnected: { positive: 'zinc', negative: 'unconnected', sourceOn: true },
}

export function silverLeadsForMode(mode: SilverMode | undefined): SilverLeadSelection {
  return mode ? { ...SILVER_LEADS_BY_MODE[mode] } : { ...SILVER_LEADS_UNSET }
}

/**
 * Translate a lead placement into the existing domain `circuitMode`.
 * Source off dominates (the no-power control); a missing lead or both leads
 * on one electrode is the incomplete-circuit control; zinc(+)/penny(−) is
 * correct; penny(+)/zinc(−) is reversed.
 */
export function silverModeForLeads(selection: SilverLeadSelection): SilverMode {
  if (!selection.sourceOn) return 'no-power'
  if (selection.positive === 'unconnected' || selection.negative === 'unconnected') return 'disconnected'
  if (selection.positive === selection.negative) return 'disconnected'
  if (selection.positive === 'zinc' && selection.negative === 'penny') return 'correct'
  if (selection.positive === 'penny' && selection.negative === 'zinc') return 'reversed'
  return 'disconnected'
}

export function silverLeadFeedback(selection: SilverLeadSelection): SilverLeadFeedback {
  if (selection.positive === 'unconnected' && selection.negative === 'unconnected') return 'unset'
  if (selection.positive === 'unconnected' || selection.negative === 'unconnected') {
    return selection.sourceOn ? 'incomplete-missing' : 'no-power'
  }
  if (!selection.sourceOn) return 'no-power'
  if (selection.positive === selection.negative) return 'incomplete-same-electrode'
  if (selection.positive === 'zinc' && selection.negative === 'penny') return 'correct'
  if (selection.positive === 'penny' && selection.negative === 'zinc') return 'reversed'
  return 'incomplete-same-electrode'
}

export type SilverCoverageTrait = 'none' | 'patchy' | 'broad'

/** Visual coverage cue for a recorded code — texture only, never a measurement. */
export function silverCoverageTrait(code: string | undefined): SilverCoverageTrait {
  if (code === 'silver-penny-brief-bright') return 'patchy'
  if (code === 'silver-penny-standard-bright' || code === 'silver-penny-prolonged-duller') return 'broad'
  return 'none'
}
