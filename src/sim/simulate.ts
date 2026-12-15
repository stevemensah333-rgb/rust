// Fast-forwarding a structure (spec §4, §6): steel loss over time, as coatings
// are used up and anodes are consumed.
import { simulation } from '../content/simulation'
import type { SimulationValues } from '../content/types'
import { type Coating, exposedSteelRate, zincCoatingLifeYears } from './coatings'
import type { Environment } from './environment'
import { type Protection, anodeLifeYears, protectedFraction, protectionWorks } from './protection'

export interface Scenario {
  environment: Environment
  coating: Coating
  protection: Protection
  steelAreaM2: number
}

export interface SteelOutcome {
  /** Steel lost where it is exposed (the scratch, or the whole surface if bare), µm. */
  lossUm: number
  /** When a zinc coating was used up, if within the time run. */
  coatingGoneAtYears: number | null
  /** When sacrificial anodes were used up, if within the time run. */
  anodesUsedUpAtYears: number | null
}

/** Steel lost after `years`, integrating exactly over the periods where the rate is constant. */
export function simulateSteel(s: Scenario, years: number, values: SimulationValues = simulation): SteelOutcome {
  if (!Number.isFinite(years) || years < 0) throw new RangeError(`years must be 0 or more (got ${years})`)
  const { environment: env, coating, protection, steelAreaM2 } = s

  // Validates protection inputs and steel area up front, even at year 0.
  const shielded = protectedFraction(protection, env, steelAreaM2, values)

  const coatingEnd = coating.kind === 'zinc' ? zincCoatingLifeYears(coating, env, values) : Infinity
  const anodesEnd =
    protection.kind === 'sacrificial' && protectionWorks(protection, env, values)
      ? anodeLifeYears(protection, steelAreaM2, values)
      : Infinity

  const intactRate = exposedSteelRate(coating, env, values)
  const bareRate = exposedSteelRate({ kind: 'none' }, env, values)
  const rateAt = (t: number) => {
    const coatingRate = t < coatingEnd ? intactRate : bareRate
    const protectionOn = protection.kind === 'impressed' || t < anodesEnd
    return coatingRate * (protectionOn ? 1 - shielded : 1)
  }

  const cuts = [0, ...[coatingEnd, anodesEnd].filter((t) => t > 0 && t < years).sort((a, b) => a - b), years]
  let lossUm = 0
  for (let i = 1; i < cuts.length; i++) {
    const from = cuts[i - 1]!
    const to = cuts[i]!
    lossUm += rateAt((from + to) / 2) * (to - from)
  }

  return {
    lossUm,
    coatingGoneAtYears: coatingEnd < years ? coatingEnd : null,
    anodesUsedUpAtYears: anodesEnd < years ? anodesEnd : null,
  }
}

/** A structure's corrosion level for drawing rust (spec §9): loss over the allowance, 0..1. */
export function corrosionLevel(lossUm: number, allowanceUm: number): number {
  if (!(allowanceUm > 0) || !Number.isFinite(allowanceUm)) {
    throw new RangeError(`allowanceUm must be positive (got ${allowanceUm})`)
  }
  return Math.min(1, Math.max(0, lossUm / allowanceUm))
}
