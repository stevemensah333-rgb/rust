// Cathodic protection (spec §6): sacrificial anodes (Mg, Zn, Al) are used up
// over time; impressed current (the kit's battery) drives an inert anode.
import { simulation } from '../content/simulation'
import type { AnodeMetal, SimulationValues } from '../content/types'
import type { Environment } from './environment'

export type Protection =
  | { kind: 'none' }
  /** `massKg` is per anode. */
  | { kind: 'sacrificial'; metal: AnodeMetal; count: number; massKg: number }
  | { kind: 'impressed'; currentA: number }

export type SacrificialProtection = Extract<Protection, { kind: 'sacrificial' }>

/** Hours per year as used in science-sources §4 (consumption = 8,760 h ÷ capacity). */
export const HOURS_PER_YEAR = 8760

/** Exposed steel can be 0 m² (an unscratched coating), but never negative. */
function checkExposedArea(exposedSteelM2: number) {
  if (!Number.isFinite(exposedSteelM2) || exposedSteelM2 < 0) {
    throw new RangeError(`exposed steel area must be 0 m² or more (got ${exposedSteelM2})`)
  }
}

function checkProtection(p: Protection) {
  if (p.kind === 'sacrificial') {
    if (!Number.isInteger(p.count) || p.count < 1) throw new RangeError(`count must be a whole number ≥ 1 (got ${p.count})`)
    if (!Number.isFinite(p.massKg) || p.massKg <= 0) throw new RangeError(`massKg must be positive (got ${p.massKg})`)
  }
  if (p.kind === 'impressed' && !(Number.isFinite(p.currentA) && p.currentA >= 0)) {
    throw new RangeError(`currentA must be 0 or more (got ${p.currentA})`)
  }
}

/**
 * Current needed to protect this much exposed steel, A. Only bare steel draws
 * current: the current density is per m² of exposed steel.
 */
export function currentDemandA(exposedSteelM2: number, values: SimulationValues = simulation): number {
  checkExposedArea(exposedSteelM2)
  return values.protectionCurrentDensityAPerM2.value * exposedSteelM2
}

/**
 * Whether this protection can work here at all: not in the splash zone or dry
 * air, and not with an anode metal that passivates in this environment.
 */
export function protectionWorks(p: Protection, env: Environment, values: SimulationValues = simulation): boolean {
  if (p.kind === 'none') return false
  if (values.noCathodicProtectionIn.applies.includes(env.kind)) return false
  if (p.kind === 'sacrificial') {
    return !values.anodePassivatesIn.some(
      ({ applies }) => applies.metal === p.metal && applies.environments.includes(env.kind),
    )
  }
  return true
}

/** Charge the anodes can deliver before they count as used up (at the utilisation factor), A·h. */
export function anodeChargeAh(p: SacrificialProtection, values: SimulationValues = simulation): number {
  checkProtection(p)
  return p.count * p.massKg * values.anodes[p.metal].capacityAhPerKg.value * values.anodeUtilisation.value
}

/** Years until sacrificial anodes are used up protecting this much exposed steel (Infinity for none). */
export function anodeLifeYears(
  p: SacrificialProtection,
  exposedSteelM2: number,
  values: SimulationValues = simulation,
): number {
  const demand = currentDemandA(exposedSteelM2, values)
  const charge = anodeChargeAh(p, values)
  return demand === 0 ? Number.POSITIVE_INFINITY : charge / (demand * HOURS_PER_YEAR)
}

/**
 * Share of the steel's corrosion that protection stops while it is active
 * (sacrificial: until anodeLifeYears; impressed: always), 0..1.
 */
export function protectedFraction(
  p: Protection,
  env: Environment,
  exposedSteelM2: number,
  values: SimulationValues = simulation,
): number {
  checkProtection(p)
  const demand = currentDemandA(exposedSteelM2, values)
  if (!protectionWorks(p, env, values)) return 0
  if (p.kind === 'impressed') return demand === 0 ? 1 : Math.min(1, p.currentA / demand)
  return 1
}
