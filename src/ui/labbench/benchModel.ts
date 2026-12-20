// The reusable bench's functional core: the mission bench's own state machine
// (src/mission/bench — pick, drop, clip), the wider inventory (kit metals plus a
// battery and a coated sample to inspect), and the voltmeter reading. Both
// presentations (3D and flat) drive this one model through the same controls, so
// behaviour and readings can never drift apart.
//
// Readings are never invented: once the circuit is closed, the value comes from
// the sim's voltmeterReading (jittered, clamped to the published source range)
// with an RNG seeded by the metal pair — stable for a pair across re-renders,
// and exactly the model the missions use. Open circuit reads null ("no reading").
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import { benchPair, circuitClosed, type BenchState } from '../../mission/bench'
import { voltmeterReading } from '../../sim/potentials'

export type BenchItemId = MetalId | 'battery' | 'coated'
export type BenchSlotId = 0 | 1

export type BenchItemDef =
  | { id: MetalId; kind: 'metal' }
  | { id: 'battery'; kind: 'battery' }
  | { id: 'coated'; kind: 'coated' }

/** The kit metals, in tray order (mirrors KIT in src/app/mission/metalTones). */
export const BENCH_METALS: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']

/** Mid/top tones per metal (METAL_TONES' left/top as hex; copper/steel var()s resolved). */
export const METAL_HEX: Record<MetalId, { mid: string; top: string }> = {
  Mg: { mid: '#bcc6c1', top: '#e6ebe8' },
  Al: { mid: '#b4c0c8', top: '#dfe6ea' },
  Zn: { mid: '#8fa3b0', top: '#c3d3dc' },
  Sn: { mid: '#a7aeb3', top: '#d2d6d9' },
  Pb: { mid: '#737c85', top: '#9aa3ab' },
  Cu: { mid: '#c8838d', top: '#e4b0b8' },
  Fe: { mid: '#8fa3b0', top: '#b8c7d0' },
}

export const INVENTORY: readonly BenchItemDef[] = [
  ...BENCH_METALS.map((m): BenchItemDef => ({ id: m, kind: 'metal' })),
  { id: 'battery', kind: 'battery' },
  { id: 'coated', kind: 'coated' },
]

export const metalName = (m: MetalId): string => strings.bench.metals[m]

export function itemLabel(id: BenchItemId): string {
  if (id === 'battery') return strings.labbench.battery
  if (id === 'coated') return strings.labbench.coated
  return metalName(id)
}

/** Which slot a metal is standing in, or null (in the tray / in the hand). */
export function slotOfMetal(state: BenchState, metal: MetalId): BenchSlotId | null {
  if (state.slots[0] === metal) return 0
  if (state.slots[1] === metal) return 1
  return null
}

export function sideWord(slot: BenchSlotId): 'left' | 'right' {
  return slot === 0 ? 'left' : 'right'
}

export function sideName(slot: BenchSlotId): string {
  return strings.bench.sides[slot]
}

function pairSeed(a: MetalId, b: MetalId): number {
  const [x, y] = a < b ? [a, b] : [b, a]
  let h = 2166136261
  for (const ch of `${x}|${y}`) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic RNG for a pair: the same reading every time the pair is set up. */
export function seededRngForPair(a: MetalId, b: MetalId): () => number {
  let seed = pairSeed(a, b) || 1
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/**
 * The presentation-adapter contract: the single immutable snapshot both the
 * 3D and flat bench render. Science (the reading, contact states, item
 * placement) is computed here, in the model layer, never per renderer — a
 * presentation-only view of {state, inspectId, reading}.
 */
export interface BenchPresentationProps {
  state: BenchState
  inspectId: BenchItemId | null
  reading: number | null
  /** Lab-only display extensions (absent in the mission bench): */
  /** Draw one shared cell holding both strips (Exp 3's single orange electrolyte jar). */
  singleCell?: boolean
  /** The left slot holds the glass control strip (drawn, but completes no circuit). */
  glassLeft?: boolean
  /** Display labels for the strips by slot, when the lab frame provides them. */
  slotLabels?: readonly [string | null, string | null]
  /** Show the resting-metals tray (mission bench default; hidden for the fruit cell). */
  showTray?: boolean
}

/** Builds the adapter snapshot for a bench state. Identical for every tier. */
export function benchPresentationFor(state: BenchState, inspectId: BenchItemId | null): BenchPresentationProps {
  return { state, inspectId, reading: benchReading(state) }
}

/** The circuit's reading in volts, or null when the circuit is open. */
export function benchReading(state: BenchState): number | null {
  if (!circuitClosed(state)) return null
  const pair = benchPair(state)
  if (pair === null) return null
  return voltmeterReading(pair[0], pair[1], seededRngForPair(pair[0], pair[1]))
}

export type ItemVisualState = 'idle' | 'selected' | 'placed' | 'inspecting'

/** How an inventory item should present: held in the hand, standing in a beaker,
 *  under inspection, or resting in the tray. (Placed/inspecting items are disabled
 *  in the inventory list but stay focusable, per the app's pattern.) */
export function itemVisualState(
  state: BenchState,
  inspectId: BenchItemId | null,
  id: BenchItemId,
): ItemVisualState {
  if (inspectId === id) return 'inspecting'
  if (id === 'battery' || id === 'coated') return 'idle'
  if (state.held === id) return 'selected'
  if (slotOfMetal(state, id) !== null) return 'placed'
  return 'idle'
}

export type ContactState = 'none' | 'clipped' | 'valid'

/** Wire contact at a slot: nothing clipped, clipped, or part of a closed valid circuit. */
export function contactFor(state: BenchState, slot: BenchSlotId): ContactState {
  if (state.slots[slot] === null || !state.clips[slot]) return 'none'
  return circuitClosed(state) ? 'valid' : 'clipped'
}
