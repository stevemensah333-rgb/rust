// Exp4 bench presentation mapping: recorded checkpoint codes → per-sample
// visual traits. Presentation only — reads the domain's frozen observation
// codes (src/sim/experiment.ts) and names drawing traits; no chemistry and
// no invented outcomes. A combination with no recorded code draws a
// pristine can sample.
import type { ExperimentSessionState } from '../../sim/experiment'

export type PolyCoatSample = 'lined' | 'bare' | 'damaged'
export type PolyCoatEnvironment = 'water' | 'cola' | 'vinegar' | 'strongAcid' | 'strongBase' | 'copperSulfateSalt'

export const POLYCOAT_SAMPLES: readonly PolyCoatSample[] = ['lined', 'bare', 'damaged']
export const POLYCOAT_ENVIRONMENTS: readonly PolyCoatEnvironment[] = [
  'water',
  'cola',
  'vinegar',
  'strongAcid',
  'strongBase',
  'copperSulfateSalt',
]

/** Every domain code attributed back to the exact trial that recorded it. */
const COMBO_BY_CODE: Record<string, { sample: PolyCoatSample; environment: PolyCoatEnvironment }> = {
  'can-bare-water': { sample: 'bare', environment: 'water' },
  'can-bare-cola': { sample: 'bare', environment: 'cola' },
  'can-bare-vinegar': { sample: 'bare', environment: 'vinegar' },
  'can-bare-strong-acid': { sample: 'bare', environment: 'strongAcid' },
  'can-bare-strong-base': { sample: 'bare', environment: 'strongBase' },
  'can-bare-copper-salt': { sample: 'bare', environment: 'copperSulfateSalt' },
  'can-lined-water': { sample: 'lined', environment: 'water' },
  'can-lined-cola': { sample: 'lined', environment: 'cola' },
  'can-lined-vinegar': { sample: 'lined', environment: 'vinegar' },
  'can-lined-strong-acid': { sample: 'lined', environment: 'strongAcid' },
  'can-lined-strong-base': { sample: 'lined', environment: 'strongBase' },
  'can-lined-copper-salt': { sample: 'lined', environment: 'copperSulfateSalt' },
  // Model-extension codes (scratched liner), attributed like the guide codes.
  'can-damaged-water': { sample: 'damaged', environment: 'water' },
  'can-damaged-cola': { sample: 'damaged', environment: 'cola' },
  'can-damaged-vinegar': { sample: 'damaged', environment: 'vinegar' },
  'can-damaged-strong-acid': { sample: 'damaged', environment: 'strongAcid' },
  'can-damaged-strong-base': { sample: 'damaged', environment: 'strongBase' },
  'can-damaged-copper-salt': { sample: 'damaged', environment: 'copperSulfateSalt' },
}

export interface RecordedCanLook {
  code: string
  /** Simulated clock (minutes) frozen in the checkpoint when this look was recorded. */
  minutes: number
}

/** Latest recorded look per sample × environment, in checkpoint order. */
export function recordedPolyCoatLooks(
  state: ExperimentSessionState,
): Record<PolyCoatSample, Partial<Record<PolyCoatEnvironment, RecordedCanLook>>> {
  const looks: Record<PolyCoatSample, Partial<Record<PolyCoatEnvironment, RecordedCanLook>>> = { lined: {}, bare: {}, damaged: {} }
  for (const cp of state.checkpoints) {
    const obs = cp.observations.find((o) => o.channelId === 'reaction-observation' && o.status === 'reading')
    if (!obs || typeof obs.value !== 'string') continue
    const combo = COMBO_BY_CODE[obs.value]
    if (!combo) continue
    looks[combo.sample][combo.environment] = { code: obs.value, minutes: cp.simulatedMinutes }
  }
  return looks
}

/** How many of the twelve sample × environment trials have recorded evidence. */
export function recordedPolyCoatCount(looks: Record<PolyCoatSample, Partial<Record<PolyCoatEnvironment, RecordedCanLook>>>): number {
  return POLYCOAT_SAMPLES.reduce((n, s) => n + Object.keys(looks[s]).length, 0)
}

export interface PolyCoatTraits {
  /** Polymer liner intact and shielding (lined mild environments). */
  shielded: boolean
  /** Surface dulled slightly (slow/subtle change). */
  dull: boolean
  /** Vigorous bubbling reaction. */
  vigorous: boolean
  /** Heat indicated (wavy lines above the liquid). */
  heat: boolean
  /** Aluminium reacted away leaving the polymer film behind. */
  linerRemains: boolean
  /** Reddish-brown deposited copper coat (never labelled rust). */
  copperDeposit: boolean
  /** Liner film drawn with a break (damaged extension sample). */
  scratch: boolean
}

const CLEAN: PolyCoatTraits = {
  shielded: false,
  dull: false,
  vigorous: false,
  heat: false,
  linerRemains: false,
  copperDeposit: false,
  scratch: false,
}

const TRAITS_BY_CODE: Record<string, PolyCoatTraits> = {
  'can-bare-water': CLEAN,
  'can-bare-cola': { ...CLEAN, dull: true },
  'can-bare-vinegar': { ...CLEAN, dull: true },
  'can-bare-strong-acid': { ...CLEAN, vigorous: true, heat: true },
  'can-bare-strong-base': { ...CLEAN, vigorous: true, heat: true },
  'can-bare-copper-salt': { ...CLEAN, dull: true, copperDeposit: true },
  'can-lined-water': { ...CLEAN, shielded: true },
  'can-lined-cola': { ...CLEAN, shielded: true },
  'can-lined-vinegar': { ...CLEAN, shielded: true },
  'can-lined-copper-salt': { ...CLEAN, shielded: true },
  'can-lined-strong-acid': { ...CLEAN, vigorous: true, heat: true, linerRemains: true },
  'can-lined-strong-base': { ...CLEAN, vigorous: true, heat: true, linerRemains: true },
  'can-damaged-water': { ...CLEAN, scratch: true },
  'can-damaged-cola': { ...CLEAN, dull: true, scratch: true },
  'can-damaged-vinegar': { ...CLEAN, dull: true, scratch: true },
  'can-damaged-strong-acid': { ...CLEAN, vigorous: true, heat: true, linerRemains: true, scratch: true },
  'can-damaged-strong-base': { ...CLEAN, vigorous: true, heat: true, linerRemains: true, scratch: true },
  'can-damaged-copper-salt': { ...CLEAN, copperDeposit: true, scratch: true },
}

/** Traits for a recorded code; unrecorded or unknown codes draw a pristine sample. */
export function polyCoatTraits(code: string | undefined): PolyCoatTraits {
  return (code && TRAITS_BY_CODE[code]) || CLEAN
}
