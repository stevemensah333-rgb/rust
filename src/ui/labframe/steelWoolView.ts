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

/**
 * Which liquids may show their recorded 15–20-minute guide text: those with at
 * least one trial whose guide example is open (Exp1 rules version 2: the
 * trial's own 15–20-minute note is in, or the trial predates the rule). The
 * drawing is the learner's observation and is never hidden; only the guide's
 * words wait for the note.
 */
export function steelWoolEarlyTextOpen(
  state: ExperimentSessionState,
  isOpen: (attempt: number) => boolean,
): Record<SteelWoolMedium, boolean> {
  const open: Record<SteelWoolMedium, boolean> = { water: false, saltWater: false, peroxide: false, peroxideSalt: false }
  for (const cp of state.checkpoints) {
    const early = cp.observations.find((o) => o.channelId === 'early-observation' && o.status === 'reading')
    const medium = early ? MEDIUM_BY_EARLY_CODE[String(early.value)] : undefined
    if (medium && !open[medium] && isOpen(cp.attempt)) open[medium] = true
  }
  return open
}

export interface SteelWoolTraits {
  /** Orange-brown corrosion mask over the wool. */
  rust: boolean
  /** Minute rust spots on the strands (smaller than full rust). */
  rustSpots: boolean
  /** Rust-coloured liquid. */
  rustLiquid: boolean
  /** Cloudy liquid with settled particles. */
  murk: boolean
  /** Fizzing bubbles in the liquid. */
  bubbles: boolean
  /** Strands drawn dark. */
  darkened: boolean
  /** Strands drawn broken/collapsed (subset, drooped). */
  disintegrated: boolean
}

const CLEAN: SteelWoolTraits = {
  rust: false,
  rustSpots: false,
  rustLiquid: false,
  murk: false,
  bubbles: false,
  darkened: false,
  disintegrated: false,
}

/**
 * Visual vocabulary for each recorded domain code, traced to the cKit
 * Experiment 1 student observations (p. 4) and teacher notes (p. 5). Rust
 * colours appear only where the guide reports iron rust. The peroxide-alone
 * codes stay clean by construction: that sample is never drawn rusty.
 */
const TRAITS_BY_CODE: Record<string, SteelWoolTraits> = {
  // Cup 1, 15–20 min: "No visible change; may be a slight color change depending on the minerals in the local tap water".
  'wool-little-early-change': CLEAN,
  // Cup 2, 15–20 min: "Slight color change; solution looks murky, minute rust spots on steel wool".
  'wool-murky-early': { ...CLEAN, murk: true, rustSpots: true },
  // Cup 3, 15–20 min: "No visible change".
  'wool-peroxide-early': CLEAN,
  // Cup 4, 15–20 min: "Steel wool is disintegrating and both it and the solution are rust colored";
  // teacher notes p. 5: "The gaseous bubbles observed in cup #4 are oxygen gas".
  'wool-extensive-early': { ...CLEAN, rust: true, rustLiquid: true, bubbles: true, disintegrated: true },
  // Cups 1 and 2, 24 h: "Red rust is visible on steel wool".
  'wool-rust-late': { ...CLEAN, rust: true },
  // Cup 3, 24 h: "No visible change".
  'wool-peroxide-late': CLEAN,
  // Cup 4, 24 h: "completely disintegrated and/or become very dark, indicating iron oxide and/or iron hydroxide".
  'wool-darkened-late': { ...CLEAN, darkened: true, disintegrated: true },
}

/** Traits for a recorded code; unrecorded or unknown codes draw clean pristine wool. */
export function steelWoolTraits(code: string | undefined): SteelWoolTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}
