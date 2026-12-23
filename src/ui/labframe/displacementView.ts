// Exp2 bench presentation mapping: recorded checkpoint evidence → per-beaker
// display traits. Presentation only — this module reads the domain's frozen
// observation codes (see deriveDisplacement in src/sim/experiment.ts) and
// names visual traits; it contains no chemistry and never computes an
// outcome the domain did not record. An untested metal draws a plain specimen
// in blue solution. The six codes are unique per metal, so a checkpoint's
// displacement code attributes its trial unambiguously (the Exp1 pattern).
//
// Visual language: deposits are drawn as PATTERNED copper (diagonal hatch for
// copper, cross-hatch for zinc's dark coat), never as rust flecks — the
// reddish coating on iron is deposited copper metal, and the legend says so.
// Aluminium additionally carries its oxide film: a striped band drawn intact
// before any trial and breached once its delayed-start outcome is recorded.
import type { ExperimentSessionState } from '../../sim/experiment'
import type { ExperimentDefinition, MetalId } from '../../content/types'

/** The six guide specimen metals, in bench order (the def's option order). */
export const DISPLACEMENT_METALS: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']

/** Bench display order: alphabetical by name, so the beakers never hint at the activity order. */
export const DISPLACEMENT_BENCH_ORDER: readonly MetalId[] = ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn']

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
  /** Copper coating drawn on the specimen: none, copper (hatched), or zinc's dark coat (cross-hatched). */
  deposit: 'none' | 'copper' | 'copperDark'
  /** Bubbles rising in the solution (magnesium's rapid reaction). */
  bubbles: boolean
  /** The blue colour drawn faded (copper ions have left the solution). */
  blueFaded: boolean
  /** The solution drawn cloudy (tin's slow, subtle change). */
  cloudy: boolean
  /** Aluminium's oxide film: absent on other metals, intact before its trial, breached in its recorded outcome. */
  film: 'none' | 'intact' | 'breached'
}

const CLEAN: DisplacementTraits = { deposit: 'none', bubbles: false, blueFaded: false, cloudy: false, film: 'none' }

/**
 * Visual vocabulary for each recorded domain code, from the guide's example
 * observations (teacher guide pp. 9–16). Lead's little-change and any
 * unrecorded code draw clean: plain specimen, blue solution intact.
 */
const TRAITS_BY_CODE: Record<string, DisplacementTraits> = {
  'mg-rapid-deposit-bubbles': { ...CLEAN, deposit: 'copper', bubbles: true },
  'al-delayed-deposit-fade': { ...CLEAN, deposit: 'copper', blueFaded: true, film: 'breached' },
  'zn-dark-red-deposit': { ...CLEAN, deposit: 'copperDark' },
  'fe-red-copper-deposit': { ...CLEAN, deposit: 'copper' },
  'sn-slow-cloudy': { ...CLEAN, cloudy: true },
  'pb-little-change': CLEAN,
  'no-displacement': CLEAN,
}

/** Traits for a recorded code; unrecorded or unknown codes draw an untouched beaker. */
export function displacementTraits(code: string | undefined): DisplacementTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}

/**
 * Traits for one metal's beaker. Aluminium always carries its oxide film as a
 * specimen property: intact (striped band over the whole strip) until its
 * recorded delayed-start outcome breaches it. Every other metal: film none.
 */
export function displacementTraitsFor(metal: MetalId, code: string | undefined): DisplacementTraits {
  const base = displacementTraits(code)
  if (metal !== 'Al') return base
  return { ...base, film: code ? base.film : 'intact' }
}

/** Short outcome tags drawn under each beaker — trait-derived, wording lives in strings. */
export type DisplacementChip = 'deposit' | 'darkDeposit' | 'bubbles' | 'fading' | 'cloudy' | 'littleChange'

export function displacementChips(code: string | undefined, traits: DisplacementTraits): DisplacementChip[] {
  const chips: DisplacementChip[] = []
  if (traits.deposit === 'copper') chips.push('deposit')
  if (traits.deposit === 'copperDark') chips.push('darkDeposit')
  if (traits.bubbles) chips.push('bubbles')
  if (traits.blueFaded) chips.push('fading')
  if (traits.cloudy) chips.push('cloudy')
  if (code === 'pb-little-change') chips.push('littleChange')
  return chips
}

/**
 * The guide activity order, read from the definition's own sequence item so
 * the comparison strip can never drift from the assessed order. Falls back
 * to bench order if the item is ever missing or malformed.
 */
export function activityOrderFromDef(def: ExperimentDefinition): MetalId[] {
  const item = def.explanation.find((i) => i.id === 'displacement-order' && i.kind === 'sequence')
  if (!item || item.kind !== 'sequence') return [...DISPLACEMENT_METALS]
  const order = item.correctOrder.map((id) => id.toUpperCase() as MetalId)
  const valid = order.filter((m) => (DISPLACEMENT_METALS as readonly string[]).includes(m))
  return valid.length === DISPLACEMENT_METALS.length ? valid : [...DISPLACEMENT_METALS]
}
