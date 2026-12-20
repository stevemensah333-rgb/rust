// Exp1 bench presentation mapping: recorded checkpoint evidence → per-vessel
// display traits. Presentation only — this module reads the domain's frozen
// observation codes (src/sim/experiment.ts) and names visual traits; it
// contains no chemistry and never computes an outcome the domain did not
// record. A liquid with no recorded look draws pristine wool.
import type { ExperimentSessionState } from '../../sim/experiment'

export type SteelWoolMedium = 'water' | 'saltWater' | 'peroxide' | 'peroxideSalt'

/** The four guide liquids, in bench order (the def's option order). */
export const STEEL_WOOL_MEDIA: readonly SteelWoolMedium[] = ['water', 'saltWater', 'peroxide', 'peroxideSalt']

/** The domain's early-look codes are unique per liquid, so they attribute a checkpoint. */
const MEDIUM_BY_EARLY_CODE: Record<string, SteelWoolMedium> = {
  'wool-little-early-change': 'water',
  'wool-murky-early': 'saltWater',
  'wool-peroxide-early': 'peroxide',
  'wool-extensive-early': 'peroxideSalt',
}

export interface RecordedLooks {
  early?: string
  late?: string
}

/**
 * Latest recorded observation codes per liquid, attributed from checkpoints
 * in sequence order. A checkpoint's liquid is identified by its early-look
 * code; its later look is attributed from the same checkpoint, so water and
 * salt water — which share the later code 'wool-rust-late' — stay correctly
 * separated. Explanation/completion checkpoints repeat the trial's
 * observations and therefore re-attribute the same codes harmlessly.
 */
export function recordedSteelWoolLooks(state: ExperimentSessionState): Record<SteelWoolMedium, RecordedLooks> {
  const looks: Record<SteelWoolMedium, RecordedLooks> = { water: {}, saltWater: {}, peroxide: {}, peroxideSalt: {} }
  for (const cp of state.checkpoints) {
    const early = cp.observations.find((o) => o.channelId === 'early-observation' && o.status === 'reading')
    const medium = early ? MEDIUM_BY_EARLY_CODE[String(early.value)] : undefined
    if (!medium || typeof early?.value !== 'string') continue
    looks[medium].early = early.value
    const late = cp.observations.find((o) => o.channelId === 'late-observation' && o.status === 'reading')
    if (late && typeof late.value === 'string') looks[medium].late = late.value
  }
  return looks
}

export interface SteelWoolTraits {
  /** Orange-brown corrosion mask over the wool. */
  rust: boolean
  /** Cloudy liquid with settled particles. */
  murk: boolean
  /** Fizzing bubbles in the liquid. */
  bubbles: boolean
  /** Strands drawn dark. */
  darkened: boolean
  /** Strands drawn broken/collapsed (subset, drooped). */
  disintegrated: boolean
}

const CLEAN: SteelWoolTraits = { rust: false, murk: false, bubbles: false, darkened: false, disintegrated: false }

/**
 * Visual vocabulary for each recorded domain code. The peroxide-alone codes
 * stay clean by construction: that sample is never drawn rusty.
 */
const TRAITS_BY_CODE: Record<string, SteelWoolTraits> = {
  'wool-little-early-change': CLEAN,
  'wool-murky-early': { ...CLEAN, murk: true },
  'wool-peroxide-early': CLEAN,
  'wool-extensive-early': { ...CLEAN, murk: true, bubbles: true, disintegrated: true },
  'wool-rust-late': { ...CLEAN, rust: true },
  'wool-peroxide-late': CLEAN,
  'wool-darkened-late': { ...CLEAN, darkened: true, disintegrated: true },
}

/** Traits for a recorded code; unrecorded or unknown codes draw clean pristine wool. */
export function steelWoolTraits(code: string | undefined): SteelWoolTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}
