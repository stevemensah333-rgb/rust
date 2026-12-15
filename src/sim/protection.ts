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

function checkDemand(demandA: number) {
  if (!Number.isFinite(demandA) || demandA < 0) throw new RangeError(`demand must be 0 A or more (got ${demandA})`)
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

/** Years until sacrificial anodes are used up at a steady demand, A (Infinity if none is drawn). */
export function anodeLifeYears(p: SacrificialProtection, demandA: number, values: SimulationValues = simulation): number {
  checkDemand(demandA)
  const charge = anodeChargeAh(p, values)
  return demandA === 0 ? Number.POSITIVE_INFINITY : charge / (demandA * HOURS_PER_YEAR)
}

/**
 * Share of the steel's corrosion that protection stops while it is active
 * (sacrificial: until the anodes are used up; impressed: always), given the
 * current the structure needs right now, 0..1.
 */
export function protectedFraction(
  p: Protection,
  env: Environment,
  demandA: number,
  values: SimulationValues = simulation,
): number {
  checkProtection(p)
  checkDemand(demandA)
  if (!protectionWorks(p, env, values)) return 0
  if (p.kind === 'impressed') return demandA === 0 ? 1 : Math.min(1, p.currentA / demandA)
  return 1
}
