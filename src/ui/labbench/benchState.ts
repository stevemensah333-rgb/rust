// The lab bench: two slots, two clips and the metal in your hand. Pure TypeScript, no React or DOM.
import type { MetalId } from '../../content/types'

type Slot = 0 | 1

export interface BenchState {
  slots: [MetalId | null, MetalId | null]
  clips: [boolean, boolean]
  held: MetalId | null
  /** Lead colours swapped (red on the left slot, black on the right). Lab presentation only; absent = guide setup. */
  reversed?: boolean
}

export type BenchAction =
  | { type: 'pick'; metal: MetalId }
  | { type: 'drop'; slot: Slot }
  | { type: 'place'; metal: MetalId; slot: Slot }
  | { type: 'remove'; slot: Slot }
  | { type: 'clip'; slot: Slot }
  | { type: 'unclip'; slot: Slot }
  | { type: 'cancel' }
  | { type: 'reset' }

export const emptyBench: BenchState = { slots: [null, null], clips: [false, false], held: null }

function withSlot<T>(pair: [T, T], slot: Slot, value: T): [T, T] {
  return slot === 0 ? [value, pair[1]] : [pair[0], value]
}

/** Puts a metal in a slot. Whatever was there goes back to the tray, and the slot's clip comes off. */
function put(b: BenchState, metal: MetalId, slot: Slot): BenchState {
  return { slots: withSlot(b.slots, slot, metal), clips: withSlot(b.clips, slot, false), held: null }
}

export function benchReducer(b: BenchState, a: BenchAction): BenchState {
  switch (a.type) {
    case 'pick':
      return { ...b, held: b.held === a.metal ? null : a.metal }
    case 'drop':
      return b.held === null ? b : put(b, b.held, a.slot)
    case 'place':
      return put(b, a.metal, a.slot)
    case 'remove':
      return { ...b, slots: withSlot(b.slots, a.slot, null), clips: withSlot(b.clips, a.slot, false) }
    case 'clip':
      return b.slots[a.slot] === null ? b : { ...b, clips: withSlot(b.clips, a.slot, true) }
    case 'unclip':
      return { ...b, clips: withSlot(b.clips, a.slot, false) }
    case 'reset':
      return emptyBench
    case 'cancel':
      return b.held === null ? b : { ...b, held: null }
  }
}

/** Both slots filled and both wires clipped. */
export function circuitClosed(b: BenchState): boolean {
  return b.slots[0] !== null && b.slots[1] !== null && b.clips[0] && b.clips[1]
}

export function benchPair(b: BenchState): [MetalId, MetalId] | null {
  const [x, y] = b.slots
  return x !== null && y !== null ? [x, y] : null
}

/** The bench once the experiment is set up: this pair, both wires clipped, nothing in the hand. */
export function lockedBench(pair: [MetalId, MetalId]): BenchState {
  return { slots: [pair[0], pair[1]], clips: [true, true], held: null }
}
