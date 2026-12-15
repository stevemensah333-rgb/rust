// Galvanic potentials, anode selection and the voltmeter (spec §6).
import { simulation } from '../content/simulation'
import type { MetalId, SimulationValues } from '../content/types'
import { nominal } from './values'

export interface GalvanicCouple {
  /** The more active metal (more negative potential): it corrodes. Null for the same metal, or below the 50 mV threshold. */
  anode: MetalId | null
  /** The more noble metal: it is protected. */
  cathode: MetalId | null
  /** Difference of the midpoint potentials, V. */
  nominalV: number
  /** What a real meter might show, from the source ranges, V. */
  rangeV: [number, number]
  /** 'unconfirmed' when sources disagree on the pair's order. */
  confidence: 'confirmed' | 'unconfirmed'
}

export function isUnconfirmedPair(a: MetalId, b: MetalId, values: SimulationValues = simulation): boolean {
  return values.unconfirmedPairs.some(
    ({ applies: [x, y] }) => (x === a && y === b) || (x === b && y === a),
  )
}

export function galvanicCouple(a: MetalId, b: MetalId, values: SimulationValues = simulation): GalvanicCouple {
  const confidence = isUnconfirmedPair(a, b, values) ? 'unconfirmed' : 'confirmed'
  if (a === b) return { anode: null, cathode: null, nominalV: 0, rangeV: [0, 0], confidence }

  const pa = values.potentialsV[a]
  const pb = values.potentialsV[b]
  const [anode, cathode] = nominal(pa) <= nominal(pb) ? [a, b] : [b, a]
  const an = values.potentialsV[anode]
  const ca = values.potentialsV[cathode]
  const nominalV = nominal(ca) - nominal(an)
  // Below the galvanic threshold neither metal is clearly the anode (NPL §3.1).
  const clear = nominalV >= values.galvanicThresholdV.value
  return {
    anode: clear ? anode : null,
    cathode: clear ? cathode : null,
    nominalV,
    // Smallest gap: cathode's most active end vs anode's most noble end; largest: the opposite ends.
    rangeV: [Math.max(0, ca.low - an.high), ca.high - an.low],
    confidence,
  }
}

/**
 * A voltmeter reading: the nominal difference plus a little jitter, kept
 * inside the pair's range and rounded to the readout's 0.01 V. `rng` returns
 * 0..1 (Math.random in the app; fixed in tests).
 */
export function voltmeterReading(
  a: MetalId,
  b: MetalId,
  rng: () => number,
  values: SimulationValues = simulation,
): number {
  if (a === b) return 0
  const c = galvanicCouple(a, b, values)
  const jittered = c.nominalV + (2 * rng() - 1) * values.voltmeterJitterV.value
  const clamped = Math.min(c.rangeV[1], Math.max(c.rangeV[0], jittered))
  return Math.round(clamped * 100) / 100
}
