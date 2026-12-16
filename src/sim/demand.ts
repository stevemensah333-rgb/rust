// Cathodic-protection current demand over time (DNV-RP-B401): how much current
// a structure draws, given its coating, and how fast that uses up anode charge.
import { simulation } from '../content/simulation'
import type { SimulationValues } from '../content/types'
import type { Coating } from './coatings'
import { type Environment, hasElectrolyte } from './environment'
import { HOURS_PER_YEAR } from './protection'

/** A stretch of time over which demand is linear: startA at `from`, changing by slopeAPerYear. */
export interface DemandPiece {
  from: number
  to: number
  startA: number
  slopeAPerYear: number
}

/**
 * Current needed per m² of bare steel. Seawater (and the splash zone) uses DNV's
 * mean design density for the climatic region set by water temperature; soil and
 * fresh water use a placeholder; dry air has no electrolyte, so no current flows.
 */
export function bareCurrentDensityAPerM2(env: Environment, values: SimulationValues = simulation): number {
  if (!hasElectrolyte(env, values)) return 0
  const d = values.currentDensity
  if (env.kind !== 'seawater' && env.kind !== 'splash') return d.otherElectrolytesAPerM2.value
  const t = env.temperatureC
  const b = d.regionLowerBoundC
  if (t > b.tropical.value) return d.seawaterMeanAPerM2.tropical.value
  if (t >= b.subTropical.value) return d.seawaterMeanAPerM2.subTropical.value
  if (t >= b.temperate.value) return d.seawaterMeanAPerM2.temperate.value
  return d.seawaterMeanAPerM2.arctic.value
}

/**
 * Demand over time for `steelAreaM2` of steel with this coating, as linear pieces
 * covering [0, ∞). `coatingEndYears` is when a zinc coating is used up (Infinity otherwise).
 * - bare steel and tin: full bare-steel demand (DNV §6.3.10: non-ferrous surfaces draw it too)
 * - paint: scratch counted as bare (§6.4.9); the rest × f_c = a + b·t, capped at 1 (§6.4.2, §6.4.5)
 * - zinc: scratch bare; the rest at the zinc-coated density (§6.3.11) until the zinc is gone, then bare
 * A galvanic partner (e.g. a propeller) of `partnerAreaM2` adds its own bare-steel
 * demand to every piece (DNV §6.3.10: non-ferrous surfaces draw it too).
 */
export function currentDemandPieces(
  coating: Coating,
  env: Environment,
  steelAreaM2: number,
  coatingEndYears: number,
  values: SimulationValues = simulation,
  partnerAreaM2 = 0,
): DemandPiece[] {
  const partnerA = partnerAreaM2 * bareCurrentDensityAPerM2(env, values)
  return withPartner(basePieces(coating, env, steelAreaM2, coatingEndYears, values), partnerA)
}

function withPartner(pieces: DemandPiece[], partnerA: number): DemandPiece[] {
  return partnerA === 0 ? pieces : pieces.map((p) => ({ ...p, startA: p.startA + partnerA }))
}

function basePieces(
  coating: Coating,
  env: Environment,
  steelAreaM2: number,
  coatingEndYears: number,
  values: SimulationValues,
): DemandPiece[] {
  const bare = steelAreaM2 * bareCurrentDensityAPerM2(env, values)
  const forever = (startA: number, from = 0): DemandPiece => ({ from, to: Infinity, startA, slopeAPerYear: 0 })
  if (coating.kind === 'none' || coating.kind === 'tin') return [forever(bare)]

  const s = coating.scratch?.areaFraction ?? 0
  if (coating.kind === 'zinc') {
    const zincDensity = hasElectrolyte(env, values) ? values.currentDensity.zincCoatedAPerM2.value : 0
    const intact = steelAreaM2 * (s * bareCurrentDensityAPerM2(env, values) + (1 - s) * zincDensity)
    if (!Number.isFinite(coatingEndYears)) return [forever(intact)]
    return [{ from: 0, to: coatingEndYears, startA: intact, slopeAPerYear: 0 }, forever(bare, coatingEndYears)]
  }

  // Paint.
  const { a, b } = values.paintBreakdown
  const start = bare * (s + (1 - s) * Math.min(1, a.value))
  if (a.value >= 1 || b.value <= 0) return [forever(start)]
  const fullAt = (1 - a.value) / b.value
  return [
    { from: 0, to: fullAt, startA: start, slopeAPerYear: bare * (1 - s) * b.value },
    forever(bare, fullAt),
  ]
}

function pieceAt(pieces: DemandPiece[], t: number): DemandPiece {
  return pieces.find((p) => t >= p.from && t < p.to) ?? pieces[pieces.length - 1]!
}

/** Current drawn at time t, A. */
export function demandAt(pieces: DemandPiece[], t: number): number {
  const p = pieceAt(pieces, t)
  return p.startA + p.slopeAPerYear * (t - p.from)
}

/** Charge drawn from time 0 to t, A·h. */
export function chargeUsedAh(pieces: DemandPiece[], t: number): number {
  let total = 0
  for (const p of pieces) {
    if (t <= p.from) break
    const dt = Math.min(t, p.to) - p.from
    total += (p.startA * dt + (p.slopeAPerYear * dt * dt) / 2) * HOURS_PER_YEAR
  }
  return total
}

/** Years until `chargeAh` has been drawn (Infinity if never). */
export function yearsToUseCharge(pieces: DemandPiece[], chargeAh: number): number {
  let left = chargeAh / HOURS_PER_YEAR // A·years
  for (const p of pieces) {
    const length = p.to - p.from
    const inPiece = Number.isFinite(length) ? p.startA * length + (p.slopeAPerYear * length * length) / 2 : Infinity
    if (left <= inPiece) {
      // Solve startA·dt + slope·dt²/2 = left for dt ≥ 0.
      if (p.slopeAPerYear === 0) return p.startA > 0 ? p.from + left / p.startA : Number.POSITIVE_INFINITY
      const k = p.slopeAPerYear
      return p.from + (-p.startA + Math.sqrt(p.startA * p.startA + 2 * k * left)) / k
    }
    left -= inPiece
  }
  return Number.POSITIVE_INFINITY
}
