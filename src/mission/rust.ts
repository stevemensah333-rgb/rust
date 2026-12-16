// How rusty each strip on the bench is. Pure: rust is the rate times the years, so it can only
// grow with time and never depends on whether a clip is on (there is no history to forget).
import type { MetalId, Mission } from '../content/types'
import { corrosionLevel, coupledRates, selfCorrosionRate } from '../sim'

export interface StripRustInput {
  mission: Mission
  slots: readonly [MetalId | null, MetalId | null]
  /** Both clips on: the strips corrode as a galvanic pair. Open: each metal corrodes on its own. */
  closed: boolean
  years: number
}

export function stripLevels({ mission, slots, closed, years }: StripRustInput): [number, number] {
  const env = { kind: mission.fix.environment.kind, temperatureC: mission.fix.environment.temperatureC.value }
  const allowance = mission.bench.stripAllowanceUm
  const [a, b] = slots
  const level = (rate: number) => corrosionLevel(rate * years, allowance)
  // Rust is iron oxide, and only steel's corrosion rate is sourced. The other metals' own rates are
  // PLACEHOLDERs, so drawing their corrosion would show invented science: their strips stay clean.
  const forMetal = (m: MetalId | null, rate: () => number) => (m === 'Fe' ? level(rate()) : 0)
  if (closed && a !== null && b !== null) {
    // Both strips are one unit of area (game value).
    const { rateA, rateB } = coupledRates({ a, b, areaA: 1, areaB: 1 }, env)
    return [forMetal(a, () => rateA), forMetal(b, () => rateB)]
  }
  return [forMetal(a, () => selfCorrosionRate('Fe', env)), forMetal(b, () => selfCorrosionRate('Fe', env))]
}
