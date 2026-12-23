// Exp1 four-cup comparison: turns mixed cups into the guide's four liquids and
// a finished comparison into ordinary session actions, one trial per cup. It
// adds no state, chemistry or completion rule of its own, so saves, the
// notebook, teacher results and the C04 validator work exactly as before.
import type { ExperimentDefinition } from '../../content/types'
import type { ReagentId } from '../../content/exp1Compare'
import {
  deriveAllObservations,
  experimentReducer,
  type ExperimentAction,
  type ExperimentSessionState,
} from '../../sim/experiment'
import { simulation } from '../../content/simulation'
import type { SteelWoolMedium } from './steelWoolView'

export type Cup = readonly ReagentId[]

export type CupMix =
  | { kind: 'empty' }
  | { kind: 'dry' }
  | { kind: 'not-guide' }
  | { kind: 'medium'; medium: SteelWoolMedium }

/** Which guide liquid a cup holds, if any. */
export function mixOf(cup: Cup): CupMix {
  const [water, salt, peroxide] = [cup.includes('water'), cup.includes('salt'), cup.includes('peroxide')]
  if (peroxide && salt) return { kind: 'medium', medium: 'peroxideSalt' }
  if (peroxide) return water ? { kind: 'not-guide' } : { kind: 'medium', medium: 'peroxide' }
  if (water) return { kind: 'medium', medium: salt ? 'saltWater' : 'water' }
  return { kind: salt ? 'dry' : 'empty' }
}

/** Liquids in cup order, or null until the four cups hold the four different guide liquids. */
export function readyMedia(cups: readonly Cup[]): SteelWoolMedium[] | null {
  const media = cups.map(mixOf).flatMap((m) => (m.kind === 'medium' ? [m.medium] : []))
  return media.length === 4 && new Set(media).size === 4 ? media : null
}

/** The domain's observation code for one liquid at one simulated time, or undefined before it is due. */
export function codeAt(def: ExperimentDefinition, medium: SteelWoolMedium, minutes: number): string | undefined {
  const seen = deriveAllObservations(def, { medium }, simulation, minutes)
  const read = (id: string) => seen.find((o) => o.channelId === id && o.status === 'reading')
  const hit = read('late-observation') ?? read('early-observation')
  return hit?.status === 'reading' && typeof hit.value === 'string' ? hit.value : undefined
}

/** Learner notes: look id → one entry per cup; an empty string means "could not tell". */
export type CompareNotes = Readonly<Record<string, readonly (string | null)[]>>

export function comparisonActions(
  def: ExperimentDefinition,
  media: readonly SteelWoolMedium[],
  choiceId: string,
  notes: CompareNotes,
  lastMinutes: number,
): ExperimentAction[] {
  const looks = (def.looks ?? []).filter((l) => l.minutes <= lastMinutes)
  return media.flatMap((medium, cup) => {
    const trial: ExperimentAction[] = [
      { type: 'setVariable', id: 'medium', value: medium },
      { type: 'next' },
      { type: 'predict', choiceId },
      { type: 'next' },
    ]
    for (const look of looks) {
      if (look.minutes > 0) trial.push({ type: 'advanceTime', minutes: look.minutes })
      const channel = def.channels.find((c) => c.lookId === look.id && c.derivation === 'learner-recorded')
      const text = notes[look.id]?.[cup]
      if (channel && text !== undefined && text !== null) {
        trial.push({ type: 'recordObservation', channelId: channel.id, text, certainty: text.trim() === '' ? 'not-observed' : 'observed' })
      }
    }
    trial.push({ type: 'next' })
    if (cup < media.length - 1) trial.push({ type: 'retry' })
    return trial
  })
}

/** Applies every action in order, or returns null if the domain refuses one: evidence is saved whole or not at all. */
export function applyAll(
  def: ExperimentDefinition,
  start: ExperimentSessionState,
  actions: readonly ExperimentAction[],
): ExperimentSessionState | null {
  let state = start
  for (const action of actions) {
    const next = experimentReducer(state, action, def)
    if (next === state) return null
    state = next
  }
  return state
}
