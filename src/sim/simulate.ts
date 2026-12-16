// Fast-forwarding a structure (spec §4, §6): steel loss over time, as coatings
// break down or are used up and anodes are consumed.
import { simulation } from '../content/simulation'
import type { MetalId, SimulationValues } from '../content/types'
import { type Coating, exposedSteelRate, zincCoatingLifeYears } from './coatings'
import { currentDemandPieces, demandAt, yearsToUseCharge } from './demand'
import { type Environment, hasElectrolyte } from './environment'
import { areaFactor, galvanicStrength } from './galvanic'
import { galvanicCouple } from './potentials'
import { type Protection, anodeChargeAh, protectedFraction, protectionWorks } from './protection'

export interface Scenario {
  environment: Environment
  coating: Coating
  protection: Protection
  steelAreaM2: number
  /** A noble metal wired to the structure (a propeller on a hull); it also draws protection current. */
  galvanicPartner?: { metal: MetalId; areaM2: number }
}

export interface SteelOutcome {
  /** Steel lost where it is exposed (the scratch, or the whole surface if bare), µm. */
  lossUm: number
  /** When a zinc coating was used up, if within the time run. */
  coatingGoneAtYears: number | null
  /** When sacrificial anodes were used up, if within the time run. */
  anodesUsedUpAtYears: number | null
}

/** Sub-intervals per segment for Simpson's rule (exact where the rate is constant or linear). */
const SIMPSON_STEPS = 64

function integrate(f: (t: number) => number, from: number, to: number): number {
  const h = (to - from) / SIMPSON_STEPS
  let sum = f(from) + f(to)
  for (let i = 1; i < SIMPSON_STEPS; i++) sum += f(from + i * h) * (i % 2 === 0 ? 2 : 4)
  return (sum * h) / 3
}

/** Steel lost after `years`. */
export function simulateSteel(s: Scenario, years: number, values: SimulationValues = simulation): SteelOutcome {
  if (!Number.isFinite(years) || years < 0) throw new RangeError(`years must be 0 or more (got ${years})`)
  const { environment: env, coating, protection, steelAreaM2 } = s
  if (!Number.isFinite(steelAreaM2) || steelAreaM2 <= 0) {
    throw new RangeError(`steelAreaM2 must be positive (got ${steelAreaM2})`)
  }

  const partner = s.galvanicPartner
  if (partner && (!Number.isFinite(partner.areaM2) || partner.areaM2 <= 0)) {
    throw new RangeError(`galvanicPartner.areaM2 must be positive (got ${partner.areaM2})`)
  }

  const coatingEnd = coating.kind === 'zinc' ? zincCoatingLifeYears(coating, env, values) : Infinity
  const demand = currentDemandPieces(coating, env, steelAreaM2, coatingEnd, values, partner?.areaM2)
  protectedFraction(protection, env, demandAt(demand, 0), values) // validates the protection inputs

  const works = protectionWorks(protection, env, values)
  const anodesEnd =
    protection.kind === 'sacrificial' && works
      ? yearsToUseCharge(demand, anodeChargeAh(protection, values))
      : Infinity

  const intactRate = exposedSteelRate(coating, env, values)
  const bareRate = exposedSteelRate({ kind: 'none' }, env, values)
  // The partner attacks steel only if steel is the anode against it, in an electrolyte.
  const couple = partner ? galvanicCouple('Fe', partner.metal, values) : null
  const partnerStrength =
    partner && couple?.anode === 'Fe' && hasElectrolyte(env, values) ? galvanicStrength(couple.nominalV, values) : 0
  const scratchShare = coating.kind === 'none' ? 1 : (coating.scratch?.areaFraction ?? 0)
  /** Multiplier on the exposed-steel rate from the partner, given whether the coating is intact. */
  const partnerFactor = (coatingIntact: boolean) => {
    if (!partner || partnerStrength === 0) return 1
    const share = coatingIntact ? scratchShare : 1
    if (share === 0) return 1 // nothing exposed, nothing to attack
    return areaFactor(partner.areaM2 / (steelAreaM2 * share), partnerStrength, values)
  }
  /**
   * The corrosion rate inside one segment. Which regime applies (coating
   * intact, anodes still working, which demand piece) is fixed by the
   * segment's midpoint, so the segment's end points don't pick up the next
   * regime; only the smooth part (demand within one piece) varies with t.
   */
  const rateInSegment = (mid: number) => {
    const intact = mid < coatingEnd
    const coatingRate = (intact ? intactRate : bareRate) * partnerFactor(intact)
    const protectionOn = protection.kind === 'impressed' || mid < anodesEnd
    const piece = demand.find((p) => mid >= p.from && mid < p.to) ?? demand[demand.length - 1]!
    return (t: number) => {
      if (!protectionOn) return coatingRate
      const demandA = piece.startA + piece.slopeAPerYear * (t - piece.from)
      return coatingRate * (1 - protectedFraction(protection, env, demandA, values))
    }
  }

  // Break the run wherever the rate can change abruptly.
  const breaks = [coatingEnd, anodesEnd, ...demand.map((p) => p.to)]
  if (protection.kind === 'impressed') {
    for (const p of demand) {
      if (p.slopeAPerYear > 0) breaks.push(p.from + (protection.currentA - p.startA) / p.slopeAPerYear)
    }
  }
  const cuts = [0, ...[...new Set(breaks)].filter((t) => t > 0 && t < years).sort((a, b) => a - b), years]

  let lossUm = 0
  for (let i = 1; i < cuts.length; i++) {
    const from = cuts[i - 1]!
    const to = cuts[i]!
    lossUm += integrate(rateInSegment((from + to) / 2), from, to)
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
