// Maps a generic experiment session onto the chosen bench presentation
// adapters (Bench2D / Bench3D) — presentation mapping only (which strip
// stands in which slot, whether the clips are on, how the leads are
// arranged), never chemistry: the reading shown comes from the domain's
// frozen observation, computed by src/sim/experiment.ts, not from the
// mission bench model. Two shapes are recognised:
// - the generic galvanic bench (two metal variables + a connected boolean), and
// - Exp 3's fruit cell: a sample-strip option (guide metal, copper, or the
//   glass control) against the fixed copper strip, one shared electrolyte,
//   a clips-attached boolean, and a lead-arrangement option.
import type { BenchState } from '../labbench/benchState'
import type { ExperimentDefinition, MetalId } from '../../content/types'
import type { ExperimentSessionState } from '../../sim/experiment'

const METALS: readonly string[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']

export interface GalvanicBenchMapping {
  bench: BenchState
  /** The channel whose frozen reading the adapters display. */
  channelId: string
  /** Fruit-cell mode: one shared cell, fixed copper right strip, glass-aware. */
  fruitCell: boolean
  /** Fruit-cell only: the sample variable id (for display labels). */
  sampleVarId?: string
  /** Fruit-cell only: the sample is the glass control strip. */
  glassLeft: boolean
}

const isMetal = (v: unknown): v is MetalId => typeof v === 'string' && METALS.includes(v)

/** The galvanic bench the adapters can draw, when the definition matches a known shape. */
export function galvanicBenchFor(def: ExperimentDefinition, apparatus: Record<string, string | number | boolean>): GalvanicBenchMapping | null {
  const guideChannel = def.channels.find((c) => c.derivation === 'guide-cell-potential')
  if (guideChannel) {
    const varOf = (kind: string) => guideChannel.reads.map((id) => def.variables.find((v) => v.id === id)).find((v) => v?.kind === kind)
    const sampleVar = guideChannel.reads.map((id) => def.variables.find((v) => v.id === id)).find((v) => v?.kind === 'option')
    const boolVar = varOf('boolean')
    const orientVar = guideChannel.reads
      .map((id) => def.variables.find((v) => v.id === id))
      .find((v) => v?.kind === 'option' && v.id !== sampleVar?.id)
    if (!sampleVar || !boolVar) return null
    const sample = apparatus[sampleVar.id]
    const leftSlot: MetalId | null = isMetal(sample) ? sample : null
    const glassLeft = sample === 'glass'
    const connected = apparatus[boolVar.id] === true
    const clips: [boolean, boolean] = [connected && (leftSlot !== null || glassLeft), connected]
    return {
      bench: { slots: [leftSlot, 'Cu'], clips, held: null, reversed: orientVar !== undefined && apparatus[orientVar.id] === 'reversed' },
      channelId: guideChannel.id,
      fruitCell: true,
      sampleVarId: sampleVar.id,
      glassLeft,
    }
  }

  const channel =
    def.channels.find((c) => c.derivation === 'potential-difference') ??
    def.channels.find((c) => c.derivation === 'galvanic-roles')
  if (!channel) return null
  const metalVars = channel.reads.filter((id) => def.variables.find((v) => v.id === id)?.kind === 'metal')
  const boolVar = channel.reads.find((id) => def.variables.find((v) => v.id === id)?.kind === 'boolean')
  if (metalVars.length < 2 || !boolVar) return null
  const metalAt = (id: string): MetalId | null => {
    const v = apparatus[id]
    return isMetal(v) ? v : null
  }
  const slots: [MetalId | null, MetalId | null] = [metalAt(metalVars[0]!), metalAt(metalVars[1]!)]
  const connected = apparatus[boolVar] === true
  const clips: [boolean, boolean] = [connected && slots[0] !== null, connected && slots[1] !== null]
  return { bench: { slots, clips, held: null }, channelId: channel.id, fruitCell: false, glassLeft: false }
}

/**
 * The adapters' meter value: the domain's frozen potential-difference
 * reading after the trial has run, or null (meter shows "—") before the run
 * or when the channel is unavailable. Never a stand-in zero.
 */
export function galvanicReading(def: ExperimentDefinition, state: ExperimentSessionState): number | null {
  const mapping = galvanicBenchFor(def, state.apparatus)
  if (!mapping || !state.observations) return null
  const obs = state.observations.find((o) => o.channelId === mapping.channelId)
  return obs?.status === 'reading' && typeof obs.value === 'number' ? obs.value : null
}
