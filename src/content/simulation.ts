import type { SimulationValues } from './types'

// Simulation values. Every number needs a source: a citation in `source`
// (for example a published seawater galvanic series such as ASTM G82).
// A value with no source must set `placeholder: true` and a `source` that
// starts with "PLACEHOLDER:" saying why. validateContent() enforces both.
// No values yet: they arrive with the research pass (spec §6).
export const simulation: SimulationValues = {
  potentialsV: {},
  environmentFactors: {},
}
