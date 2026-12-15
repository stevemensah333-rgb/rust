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

function checkSteelArea(steelAreaM2: number) {
  if (!Number.isFinite(steelAreaM2) || steelAreaM2 <= 0) {
    throw new RangeError(`steelAreaM2 must be positive (got ${steelAreaM2})`)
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

/** Current needed to protect this much steel, A. */
export function currentDemandA(steelAreaM2: number, values: SimulationValues = simulation): number {
  checkSteelArea(steelAreaM2)
  return values.protectionCurrentDensityAPerM2.value * steelAreaM2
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

/** Years until sacrificial anodes are used up (at the utilisation factor). */
export function anodeLifeYears(
  p: SacrificialProtection,
  steelAreaM2: number,
  values: SimulationValues = simulation,
): number {
  checkProtection(p)
  const chargeAh = p.count * p.massKg * values.anodes[p.metal].capacityAhPerKg.value * values.anodeUtilisation.value
  return chargeAh / (currentDemandA(steelAreaM2, values) * HOURS_PER_YEAR)
}

/**
 * Share of the steel's corrosion that protection stops while it is active
 * (sacrificial: until anodeLifeYears; impressed: always), 0..1.
 */
export function protectedFraction(
  p: Protection,
  env: Environment,
  steelAreaM2: number,
  values: SimulationValues = simulation,
): number {
  checkProtection(p)
  const demand = currentDemandA(steelAreaM2, values)
  if (!protectionWorks(p, env, values)) return 0
  if (p.kind === 'impressed') return Math.min(1, p.currentA / demand)
  return 1
}
