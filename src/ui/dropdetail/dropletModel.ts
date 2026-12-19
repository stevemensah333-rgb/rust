// What the inside-the-drop diagram shows, derived only from the bench's own
// domain state: the two metals standing in the electrolyte, whether the
// metallic pathway is clipped shut, and whether there is electrolyte at all.
// Anode/cathode come from the sim's galvanicCouple (the more active metal —
// the more negative potential — is the anode; below the 50 mV threshold the
// model calls neither). Flow directions are the electrochemistry the
// shipyard quiz already teaches: electrons through the metal wire from
// anode to cathode; ions through the electrolyte, positive towards the
// cathode and negative towards the anode. Nothing here is timed or animated
// by elapsed guesses — the diagram is fully formed in its static state.
import type { MetalId } from '../../content/types'
import { galvanicCouple } from '../../sim/potentials'

export type CarrierPath = 'metallic' | 'electrolyte'

export interface FlowSpec {
  path: CarrierPath
  carriers: 'electrons' | 'positive ions' | 'negative ions'
  /** Which electrode the carriers set out from. */
  from: 'anode' | 'cathode'
  /** Which electrode they arrive at. */
  to: 'anode' | 'cathode'
}

/**
 * The three carrier flows of the cell. Electrons use the metallic pathway
 * (anode → cathode, through the wire). Ions use the electrolyte: positive
 * ions (the metal ions leaving the anode) move towards the cathode, and
 * negative ions move towards the anode.
 */
export const FLOWS: readonly FlowSpec[] = [
  { path: 'metallic', carriers: 'electrons', from: 'anode', to: 'cathode' },
  { path: 'electrolyte', carriers: 'positive ions', from: 'anode', to: 'cathode' },
  { path: 'electrolyte', carriers: 'negative ions', from: 'cathode', to: 'anode' },
]

export type DropletDiagram =
  | { kind: 'empty' }
  | { kind: 'dry'; pair: [MetalId, MetalId]; closed: boolean }
  | { kind: 'same-metal'; metal: MetalId; closed: boolean }
  | { kind: 'too-close'; pair: [MetalId, MetalId]; closed: boolean; nominalV: number; unconfirmed: boolean }
  | {
      kind: 'cell'
      anode: MetalId
      cathode: MetalId
      closed: boolean
      nominalV: number
      unconfirmed: boolean
    }

/** The diagram for a bench pair. `electrolyte` is false only for a dry build. */
export function dropletDiagram(
  slots: readonly [MetalId | null, MetalId | null],
  closed: boolean,
  electrolyte = true,
): DropletDiagram {
  const [a, b] = slots
  if (a === null || b === null) return { kind: 'empty' }
  if (!electrolyte) return { kind: 'dry', pair: [a, b], closed }
  if (a === b) return { kind: 'same-metal', metal: a, closed }
  const couple = galvanicCouple(a, b)
  if (couple.anode === null || couple.cathode === null) {
    return { kind: 'too-close', pair: [a, b], closed, nominalV: couple.nominalV, unconfirmed: couple.confidence === 'unconfirmed' }
  }
  return {
    kind: 'cell',
    anode: couple.anode,
    cathode: couple.cathode,
    closed,
    nominalV: couple.nominalV,
    unconfirmed: couple.confidence === 'unconfirmed',
  }
}

/** Charge on the ion each metal forms as it dissolves (M → Mⁿ⁺ + ne⁻). */
// Valences from the E° couples table in docs/science-sources.md §1 (Mg²⁺, Al³⁺, Zn²⁺, Fe²⁺, Sn²⁺, Pb²⁺, Cu²⁺)
const ION_CHARGE: Record<MetalId, number> = { Mg: 2, Al: 3, Zn: 2, Fe: 2, Sn: 2, Pb: 2, Cu: 2 }
const SUPERSCRIPTS = '⁰¹²³⁴'

/** The anode half-equation for a metal, e.g. Fe → Fe²⁺ + 2e⁻. */
export function anodeEquation(metal: MetalId): string {
  const n = ION_CHARGE[metal]
  return `${metal} → ${metal}${SUPERSCRIPTS[n]}⁺ + ${n}e⁻`
}

/** Carriers actually flow only in a closed cell with electrolyte present. */
export function flowActive(d: DropletDiagram): boolean {
  return d.kind === 'cell' && d.closed
}
