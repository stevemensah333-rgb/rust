// Coatings and scratches (spec §6): a coating hides the steel; a scratch
// exposes it. Zinc still protects a scratch; tin makes it corrode faster.
import { simulation } from '../content/simulation'
import type { SimulationValues } from '../content/types'
import { type Environment, hasElectrolyte, selfCorrosionRate } from './environment'
import { areaFactor, galvanicStrength } from './galvanic'
import { galvanicCouple } from './potentials'

export interface Scratch {
  /** Width of the exposed steel, mm. */
  widthMm: number
  /** Exposed steel as a share of the coated surface, between 0 and 1 (exclusive). */
  areaFraction: number
}

export type Coating =
  | { kind: 'none' }
  | { kind: 'paint'; scratch: Scratch | null }
  | { kind: 'zinc'; scratch: Scratch | null }
  | { kind: 'tin'; scratch: Scratch | null }

export type ZincCoating = Extract<Coating, { kind: 'zinc' }>

function checkScratch(s: Scratch) {
  if (!Number.isFinite(s.widthMm) || s.widthMm <= 0) {
    throw new RangeError(`scratch.widthMm must be positive (got ${s.widthMm})`)
  }
  if (!(s.areaFraction > 0 && s.areaFraction < 1)) {
    throw new RangeError(`scratch.areaFraction must be between 0 and 1 (got ${s.areaFraction})`)
  }
}

/** How hard a coating metal and steel drive each other here (0 without an electrolyte). */
function strengthWithSteel(coatingMetal: 'Zn' | 'Sn', env: Environment, values: SimulationValues): number {
  if (!hasElectrolyte(env, values)) return 0
  return galvanicStrength(galvanicCouple(coatingMetal, 'Fe', values).nominalV, values)
}

/**
 * Corrosion rate of the exposed steel, µm/year, while the coating is intact.
 * (For zinc, "intact" means until zincCoatingLifeYears.)
 */
export function exposedSteelRate(coating: Coating, env: Environment, values: SimulationValues = simulation): number {
  const bare = selfCorrosionRate('Fe', env, values)
  if (coating.kind === 'none') return bare
  const { scratch } = coating
  if (scratch === null) return 0
  checkScratch(scratch)

  switch (coating.kind) {
    case 'paint':
      return bare
    case 'zinc': {
      // Zinc protects by galvanic action, which needs an electrolyte (as for tin).
      if (!hasElectrolyte(env, values)) return bare
      // Steel within the protected width of the zinc edge doesn't rust; the rest does.
      const protectedMm = values.zincProtectedWidthMm[env.kind].value
      return bare * Math.max(0, 1 - protectedMm / scratch.widthMm)
    }
    case 'tin': {
      // Steel is the anode; the large tin surface around it is the cathode.
      const tinToSteel = (1 - scratch.areaFraction) / scratch.areaFraction
      return bare * areaFactor(tinToSteel, strengthWithSteel('Sn', env, values), values)
    }
  }
}

/**
 * Share of the steel surface that is exposed (what cathodic protection has to
 * protect), 0..1. `coatingIntact` is false once a zinc coating is used up.
 */
export function exposedSteelShare(coating: Coating, coatingIntact: boolean): number {
  if (coating.kind === 'none') return 1
  if (coating.kind === 'zinc' && !coatingIntact) return 1
  if (coating.scratch === null) return 0
  checkScratch(coating.scratch)
  return coating.scratch.areaFraction
}

/**
 * Years until the zinc coating is used up. Zinc corrodes at its own rate,
 * faster when a scratch makes it protect the steel (zinc is the anode, the
 * exposed steel the cathode).
 */
export function zincCoatingLifeYears(coating: ZincCoating, env: Environment, values: SimulationValues = simulation): number {
  let factor = 1
  if (coating.scratch !== null) {
    checkScratch(coating.scratch)
    const f = coating.scratch.areaFraction
    factor = areaFactor(f / (1 - f), strengthWithSteel('Zn', env, values), values)
  }
  return values.zincCoatingThicknessUm.value / (selfCorrosionRate('Zn', env, values) * factor)
}
