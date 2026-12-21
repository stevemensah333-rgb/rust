// Exp5 bench presentation mapping: recorded checkpoint evidence → display
// traits for the virtual Quick Silver cell. Presentation only — this module
// reads the domain's frozen silver-appearance codes (see
// deriveQuickSilverAppearance in src/sim/experiment.ts) and names drawing
// traits; it contains no chemistry and never computes an outcome the domain
// did not record. The item starts tarnished by definition, so the clean
// preview already shows dark tarnish; brightening and aluminium darkening
// are drawn only from a recorded contact outcome. The lifted look is the
// tarnish compound reduced back to silver at the surface — a texture change
// over the same item, never a swap to a different object and never abrasion.

import type { EvidenceCheckpoint, ExperimentSessionState } from '../../sim/experiment'

export type QuickArrangement = 'contact' | 'noncontact' | 'dry'
export type QuickDurationBand = 'none' | 'short' | 'standard'

export const QUICK_ARRANGEMENTS: readonly QuickArrangement[] = ['contact', 'noncontact', 'dry']

const ARRANGEMENT_BY_CODE: Record<string, QuickArrangement> = {
  'quick-silver-not-applied': 'contact',
  'quick-silver-lifted-bright': 'contact',
  'quick-silver-noncontact': 'noncontact',
  'quick-silver-dry': 'dry',
}

export interface QuickTraits {
  /** Tarnish drawn on the silver: the starting dark compound, or much less visible after a recorded contact trial. */
  tarnish: 'strong' | 'lifted'
  /** Aluminium look: bright foil, or darkened after a recorded contact trial oxidised it. */
  aluminium: 'bright' | 'darkened'
  arrangement: QuickArrangement | null
}

const CLEAN: QuickTraits = { tarnish: 'strong', aluminium: 'bright', arrangement: null }

const TRAITS_BY_CODE: Record<string, QuickTraits> = {
  'quick-silver-not-applied': { tarnish: 'strong', aluminium: 'bright', arrangement: 'contact' },
  'quick-silver-lifted-bright': { tarnish: 'lifted', aluminium: 'darkened', arrangement: 'contact' },
  'quick-silver-noncontact': { tarnish: 'strong', aluminium: 'bright', arrangement: 'noncontact' },
  'quick-silver-dry': { tarnish: 'strong', aluminium: 'bright', arrangement: 'dry' },
}

/** Traits for a recorded appearance code; unrecorded or unknown codes draw the starting tarnished item. */
export function quickTraits(code: string | undefined): QuickTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}

/** The current attempt's recorded traits; the starting tarnished item before any trial has run. */
export function currentQuickTraits(state: ExperimentSessionState): QuickTraits {
  const obs = state.observations?.find((o) => o.channelId === 'silver-appearance' && o.status === 'reading')
  if (!obs || obs.status !== 'reading' || typeof obs.value !== 'string') return CLEAN
  return quickTraits(obs.value)
}

/** The current attempt's appearance code, when a trial has recorded one. */
export function currentQuickCode(state: ExperimentSessionState): string | undefined {
  const obs = state.observations?.find((o) => o.channelId === 'silver-appearance' && o.status === 'reading')
  if (!obs || obs.status !== 'reading' || typeof obs.value !== 'string') return undefined
  return obs.value
}

export interface RecordedQuickTrial {
  seq: number
  attempt: number
  code: string
  arrangement: QuickArrangement
  minutes: number
  traits: QuickTraits
}

function trialFromCheckpoint(cp: EvidenceCheckpoint): RecordedQuickTrial | null {
  if (cp.kind !== 'trial') return null
  const obs = cp.observations.find((o) => o.channelId === 'silver-appearance' && o.status === 'reading')
  if (!obs || typeof obs.value !== 'string') return null
  const arrangement = ARRANGEMENT_BY_CODE[obs.value]
  if (!arrangement) return null
  return {
    seq: cp.seq,
    attempt: cp.attempt,
    code: obs.value,
    arrangement,
    minutes: cp.simulatedMinutes,
    traits: quickTraits(obs.value),
  }
}

/** Every recorded trial, in checkpoint order (trial checkpoints only — explanation/completion repeats are skipped). */
export function recordedQuickTrials(state: ExperimentSessionState): RecordedQuickTrial[] {
  const trials: RecordedQuickTrial[] = []
  for (const cp of state.checkpoints) {
    const trial = trialFromCheckpoint(cp)
    if (trial) trials.push(trial)
  }
  return trials
}

/** Latest recorded trial per arrangement, for the comparison cards. */
export function latestQuickByArrangement(
  trials: readonly RecordedQuickTrial[],
): Partial<Record<QuickArrangement, RecordedQuickTrial>> {
  const latest: Partial<Record<QuickArrangement, RecordedQuickTrial>> = {}
  for (const trial of trials) latest[trial.arrangement] = trial
  return latest
}

/** Controlled-comparison reading from the latest recorded trials (never from the current selection). */
export type QuickComparison = 'lift-vs-stay' | 'both-stay'

export function quickComparison(
  latest: Partial<Record<QuickArrangement, RecordedQuickTrial>>,
): QuickComparison | null {
  const contact = latest.contact?.traits.tarnish
  const noncontact = latest.noncontact?.traits.tarnish
  if (contact === undefined || noncontact === undefined) return null
  if (contact === 'lifted' && noncontact === 'strong') return 'lift-vs-stay'
  if (contact === 'strong' && noncontact === 'strong') return 'both-stay'
  return null
}

/** The virtual soak band a simulated-minutes setting falls in (comparison checkpoint, not a measurement). */
export function quickDurationBand(minutes: number): QuickDurationBand {
  if (!Number.isFinite(minutes) || minutes <= 0) return 'none'
  if (minutes < 30) return 'short'
  return 'standard'
}

export type QuickFeedback = 'unset' | 'contact' | 'noncontact' | 'dry'

/** Arrangement validity feedback for the setup panel: path and electrolyte roles, in words. */
export function quickFeedback(arrangement: QuickArrangement | undefined): QuickFeedback {
  return arrangement ?? 'unset'
}
