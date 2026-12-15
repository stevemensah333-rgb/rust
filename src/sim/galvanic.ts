// Galvanic couples and the area effect (spec §6).
import { simulation } from '../content/simulation'
import type { MetalId, SimulationValues } from '../content/types'
import { type Environment, hasElectrolyte, selfCorrosionRate } from './environment'
import { type GalvanicCouple, galvanicCouple } from './potentials'

/**
 * How strongly a couple drives galvanic corrosion, 0..1: nothing below the
 * 50 mV threshold, rising linearly to full strength at 0.15 V. A larger gap
 * than that adds nothing (ASTM G82: a bigger difference "usually, but not
 * always" means more attack).
 */
export function galvanicStrength(deltaV: number, values: SimulationValues = simulation): number {
  const lo = values.galvanicThresholdV.value
  const hi = values.galvanicFullEffectV.value
  return Math.min(1, Math.max(0, (deltaV - lo) / (hi - lo)))
}

/**
 * How many times faster the anode corrodes than on its own:
 * 1 + strength × min(cathode/anode area, cap)^0.5. Always ≥ 1, so a large
 * anode still corrodes ("mild" means slow, not zero).
 */
export function areaFactor(cathodeToAnodeRatio: number, strength: number, values: SimulationValues = simulation): number {
  const ratio = Math.min(cathodeToAnodeRatio, values.maxAreaRatio.value)
  return 1 + strength * ratio ** values.areaRatioExponent.value
}

export interface CoupleInput {
  a: MetalId
  b: MetalId
  areaA: number
  areaB: number
}

export interface CoupleRates {
  couple: GalvanicCouple
  /** µm/year */
  rateA: number
  /** µm/year */
  rateB: number
}

function checkArea(name: string, area: number) {
  if (!Number.isFinite(area) || area <= 0) throw new RangeError(`${name} must be a positive area (got ${area})`)
}

/** Corrosion rates of two metals wired together in this environment. */
export function coupledRates(input: CoupleInput, env: Environment, values: SimulationValues = simulation): CoupleRates {
  checkArea('areaA', input.areaA)
  checkArea('areaB', input.areaB)
  const couple = galvanicCouple(input.a, input.b, values)
  const selfA = selfCorrosionRate(input.a, env, values)
  const selfB = selfCorrosionRate(input.b, env, values)
  const strength = couple.anode && hasElectrolyte(env, values) ? galvanicStrength(couple.nominalV, values) : 0
  if (strength === 0) return { couple, rateA: selfA, rateB: selfB }

  const aIsAnode = couple.anode === input.a
  const [anodeArea, cathodeArea] = aIsAnode ? [input.areaA, input.areaB] : [input.areaB, input.areaA]
  const factor = areaFactor(cathodeArea / anodeArea, strength, values)
  const [anodeSelf, cathodeSelf] = aIsAnode ? [selfA, selfB] : [selfB, selfA]
  const anodeRate = anodeSelf * factor
  // Spec §6: the anode corrodes faster and the noble metal is protected. Some
  // own rates are placeholders, so the cathode is capped at the anode's rate.
  const cathodeRate = Math.min(cathodeSelf * (1 - strength), anodeRate)
  return aIsAnode
    ? { couple, rateA: anodeRate, rateB: cathodeRate }
    : { couple, rateA: cathodeRate, rateB: anodeRate }
}
