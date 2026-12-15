// Corrosion rate = base rate × environment factor (spec §6).
import { simulation } from '../content/simulation'
import type { EnvironmentKind, MetalId, SimulationValues } from '../content/types'
import { nominal } from './values'

export interface Environment {
  kind: EnvironmentKind
  temperatureC: number
}

/**
 * How much faster than dry indoor air at 25 °C things corrode here. The ladder
 * is measured on carbon steel; the engine applies it to every metal.
 * Temperatures outside the galvanic series' 5–30 °C range are rejected.
 */
export function environmentFactor(env: Environment, values: SimulationValues = simulation): number {
  const { referenceC, doublingC, minC, maxC } = values.temperature
  const t = env.temperatureC
  if (!Number.isFinite(t) || t < minC.value || t > maxC.value) {
    throw new RangeError(`temperatureC must be between ${minC.value} and ${maxC.value} °C (got ${t})`)
  }
  const rates = values.environmentRateUmPerYear
  const ladder = nominal(rates[env.kind]) / nominal(rates.dryAir)
  return ladder * 2 ** ((t - referenceC.value) / doublingC.value)
}

/** A metal's own corrosion rate here, in µm/year, with nothing coupled to it. */
export function selfCorrosionRate(metal: MetalId, env: Environment, values: SimulationValues = simulation): number {
  return values.dryAirRateUmPerYear[metal].value * environmentFactor(env, values)
}

/** Whether there's an electrolyte, which galvanic corrosion and cathodic protection need. */
export function hasElectrolyte(env: Environment, values: SimulationValues = simulation): boolean {
  return !values.noElectrolyteIn.applies.includes(env.kind)
}
