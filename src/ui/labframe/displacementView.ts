// Exp2 bench presentation mapping: recorded checkpoint evidence → per-beaker
// display traits. Presentation only — this module reads the domain's frozen
// observation codes (see deriveDisplacement in src/sim/experiment.ts) and
// names visual traits; it contains no chemistry and never computes an
// outcome the domain did not record. An untested metal draws a plain specimen
// in blue solution. The six codes are unique per metal, so a checkpoint's
// displacement code attributes its trial unambiguously (the Exp1 pattern).
import type { ExperimentSessionState } from '../../sim/experiment'
import type { MetalId } from '../../content/types'

/** The six guide specimen metals, in bench order (the def's option order). */
export const DISPLACEMENT_METALS: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']

/** The domain's displacement codes are unique per metal, so they attribute a checkpoint. */
const METAL_BY_CODE: Record<string, MetalId> = {
  'mg-rapid-deposit-bubbles': 'Mg',
  'al-delayed-deposit-fade': 'Al',
  'zn-dark-red-deposit': 'Zn',
  'fe-red-copper-deposit': 'Fe',
  'sn-slow-cloudy': 'Sn',
  'pb-little-change': 'Pb',
}

/**
 * Latest recorded displacement code per metal, attributed from checkpoints in
 * sequence order. Explanation/completion checkpoints repeat the trial's
 * observations and therefore re-attribute the same code harmlessly.
 */
export function recordedDisplacements(
  state: ExperimentSessionState,
): Record<MetalId, string | undefined> {
  const recorded: Record<MetalId, string | undefined> = { Mg: undefined, Al: undefined, Zn: undefined, Fe: undefined, Sn: undefined, Pb: undefined, Cu: undefined }
  for (const cp of state.checkpoints) {
    const obs = cp.observations.find((o) => o.channelId === 'displacement' && o.status === 'reading')
    if (!obs || typeof obs.value !== 'string') continue
    const metal = METAL_BY_CODE[obs.value]
    if (metal) recorded[metal] = obs.value
  }
  return recorded
}

export interface DisplacementTraits {
  /** Copper coating drawn on the specimen: none, reddish copper, or zinc's dark/red coat. */
  deposit: 'none' | 'reddish' | 'dark'
  /** Bubbles rising in the solution (magnesium's rapid reaction). */
  bubbles: boolean
  /** The blue colour drawn faded (copper ions have left the solution). */
  blueFaded: boolean
  /** The solution drawn cloudy (tin's slow, subtle change). */
  cloudy: boolean
}

const CLEAN: DisplacementTraits = { deposit: 'none', bubbles: false, blueFaded: false, cloudy: false }

/**
 * Visual vocabulary for each recorded domain code, from the guide's example
 * observations (teacher guide pp. 9–16). Lead's little-change and any
 * unrecorded code draw clean: plain specimen, blue solution intact.
 */
const TRAITS_BY_CODE: Record<string, DisplacementTraits> = {
  'mg-rapid-deposit-bubbles': { ...CLEAN, deposit: 'reddish', bubbles: true },
  'al-delayed-deposit-fade': { ...CLEAN, deposit: 'reddish', blueFaded: true },
  'zn-dark-red-deposit': { ...CLEAN, deposit: 'dark' },
  'fe-red-copper-deposit': { ...CLEAN, deposit: 'reddish' },
  'sn-slow-cloudy': { ...CLEAN, cloudy: true },
  'pb-little-change': CLEAN,
  'no-displacement': CLEAN,
}

/** Traits for a recorded code; unrecorded or unknown codes draw an untouched beaker. */
export function displacementTraits(code: string | undefined): DisplacementTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}
