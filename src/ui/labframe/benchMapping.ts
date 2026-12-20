// Maps a generic experiment session onto the chosen bench presentation
// adapters (Bench2D / Bench3D) — only where the experiment's apparatus is the
// galvanic two-metal bench the adapters draw. This is presentation mapping
// (which metal stands in which slot, whether the clips are on), never
// chemistry: the reading shown comes from the domain's frozen observation,
// computed by src/sim/experiment.ts, not from the mission bench model.
import type { BenchState } from '../../mission/bench'
import type { ExperimentDefinition, MetalId } from '../../content/types'
import type { ExperimentSessionState } from '../../sim/experiment'

const METALS: readonly string[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']

export interface GalvanicBenchMapping {
  bench: BenchState
  /** The channel whose frozen reading the adapters display. */
  channelId: string
}

/**
 * The galvanic bench the adapters can draw, when the definition has a
 * potential-difference (or galvanic-roles) channel reading two metal
 * variables and one boolean "connected" variable. Otherwise null — the frame
 * falls back to its generic schematic bench in both tiers.
 */
export function galvanicBenchFor(def: ExperimentDefinition, apparatus: Record<string, string | number | boolean>): GalvanicBenchMapping | null {
  const channel =
    def.channels.find((c) => c.derivation === 'potential-difference') ??
    def.channels.find((c) => c.derivation === 'galvanic-roles')
  if (!channel) return null
  const metalVars = channel.reads.filter((id) => def.variables.find((v) => v.id === id)?.kind === 'metal')
  const boolVar = channel.reads.find((id) => def.variables.find((v) => v.id === id)?.kind === 'boolean')
  if (metalVars.length < 2 || !boolVar) return null
  const metalAt = (id: string): MetalId | null => {
    const v = apparatus[id]
    return typeof v === 'string' && METALS.includes(v) ? (v as MetalId) : null
  }
  const slots: [MetalId | null, MetalId | null] = [metalAt(metalVars[0]!), metalAt(metalVars[1]!)]
  const connected = apparatus[boolVar] === true
  const clips: [boolean, boolean] = [connected && slots[0] !== null, connected && slots[1] !== null]
  return { bench: { slots, clips, held: null }, channelId: channel.id }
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
