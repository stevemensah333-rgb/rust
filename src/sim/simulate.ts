// Fast-forwarding a structure (spec §4, §6): steel loss over time, as coatings
// are used up and anodes are consumed.
import { simulation } from '../content/simulation'
import type { SimulationValues } from '../content/types'
import { type Coating, exposedSteelRate, exposedSteelShare, zincCoatingLifeYears } from './coatings'
import type { Environment } from './environment'
import {
  HOURS_PER_YEAR,
  type Protection,
  anodeChargeAh,
  currentDemandA,
  protectedFraction,
  protectionWorks,
} from './protection'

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

  if (!Number.isFinite(steelAreaM2) || steelAreaM2 <= 0) {
    throw new RangeError(`steelAreaM2 must be positive (got ${steelAreaM2})`)
  }

  // Two phases: while a zinc coating is intact, and after. Only exposed steel
  // draws protection current, so each phase has its own demand.
  const coatingEnd = coating.kind === 'zinc' ? zincCoatingLifeYears(coating, env, values) : Infinity
  const exposedBefore = steelAreaM2 * exposedSteelShare(coating, true)
  const exposedAfter = steelAreaM2 * exposedSteelShare(coating, false)
  const shieldedBefore = protectedFraction(protection, env, exposedBefore, values)
  const shieldedAfter = protectedFraction(protection, env, exposedAfter, values)

  const anodesEnd =
    protection.kind === 'sacrificial' && protectionWorks(protection, env, values)
      ? anodesUsedUpAt(anodeChargeAh(protection, values), currentDemandA(exposedBefore, values), currentDemandA(exposedAfter, values), coatingEnd)
      : Infinity

  const intactRate = exposedSteelRate(coating, env, values)
  const bareRate = exposedSteelRate({ kind: 'none' }, env, values)
  const rateAt = (t: number) => {
    const intact = t < coatingEnd
    const coatingRate = intact ? intactRate : bareRate
    const protectionOn = protection.kind === 'impressed' || t < anodesEnd
    return coatingRate * (protectionOn ? 1 - (intact ? shieldedBefore : shieldedAfter) : 1)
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

/**
 * When anodes holding `chargeAh` run out, if they supply `demandBeforeA` until
 * the coating ends at `coatingEnd` and `demandAfterA` after that.
 */
function anodesUsedUpAt(chargeAh: number, demandBeforeA: number, demandAfterA: number, coatingEnd: number): number {
  const perYearBefore = demandBeforeA * HOURS_PER_YEAR
  if (perYearBefore > 0 && chargeAh / perYearBefore <= coatingEnd) return chargeAh / perYearBefore
  if (!Number.isFinite(coatingEnd)) return Number.POSITIVE_INFINITY
  const left = chargeAh - perYearBefore * coatingEnd
  const perYearAfter = demandAfterA * HOURS_PER_YEAR
  return perYearAfter > 0 ? coatingEnd + left / perYearAfter : Number.POSITIVE_INFINITY
}

/** A structure's corrosion level for drawing rust (spec §9): loss over the allowance, 0..1. */
export function corrosionLevel(lossUm: number, allowanceUm: number): number {
  if (!(allowanceUm > 0) || !Number.isFinite(allowanceUm)) {
    throw new RangeError(`allowanceUm must be positive (got ${allowanceUm})`)
  }
  return Math.min(1, Math.max(0, lossUm / allowanceUm))
}
