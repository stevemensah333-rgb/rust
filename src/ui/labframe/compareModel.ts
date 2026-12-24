// Exp1 four-cup comparison: turns mixed cups into the guide's four liquids and
// a finished comparison into ordinary session actions, one trial per cup. It
// adds no state, chemistry or completion rule of its own, so saves, the
// notebook, teacher results and the C04 validator work exactly as before.
import type { ExperimentDefinition, ObservationLookDef } from '../../content/types'
import type { ReagentId } from '../../content/exp1Compare'
import {
  deriveAllObservations,
  experimentReducer,
  type ExperimentAction,
  type ExperimentSessionState,
} from '../../sim/experiment'
import { simulation } from '../../content/simulation'
import { noteBeforeExampleChannel } from '../../sim/completion'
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
  // cKit Exp. 1 procedure p. 4: cups 3 and 4 hold 3% peroxide with no added
  // water, so water with peroxide (with or without salt) is not a guide cup.
  if (peroxide && water) return { kind: 'not-guide' }
  if (peroxide) return { kind: 'medium', medium: salt ? 'peroxideSalt' : 'peroxide' }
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

/**
 * Looks where every cup needs the learner's own note: each look with a
 * learner-recorded channel (Exp1: initial, 5 minutes and, from rules version
 * 2, 15–20 minutes). A saved comparison is always new trials, so it follows
 * the definition's current rules.
 */
export function noteLooks(def: ExperimentDefinition): ObservationLookDef[] {
  return (def.looks ?? []).filter((l) => def.channels.some((c) => c.derivation === 'learner-recorded' && c.lookId === l.id))
}

/** Does this look ask for a note from every cup? */
export function looksForNote(def: ExperimentDefinition, lookId: string): boolean {
  return noteLooks(def).some((l) => l.id === lookId)
}

/**
 * Cups whose guide example the learner chose to see, per look: look id → one
 * flag per cup. Only looks where a note comes first (Exp1's 15–20 minutes)
 * use it. Showing the example locks that cup's note there.
 */
export type CompareRevealed = Readonly<Record<string, readonly boolean[]>>

/** Does this look hold each cup's guide example back until the learner's own note (Exp1's 15–20 minutes)? */
export function noteBeforeExample(def: ExperimentDefinition, lookId: string): boolean {
  return noteBeforeExampleChannel(def, lookId) !== undefined
}

/** May the learner press "Show the guide example" for this cup? Only once its note is written or marked "could not tell". */
export function canReveal(def: ExperimentDefinition, notes: CompareNotes, revealed: CompareRevealed, lookId: string, cup: number): boolean {
  return noteBeforeExample(def, lookId) && revealed[lookId]?.[cup] !== true && typeof notes[lookId]?.[cup] === 'string'
}

/**
 * May a cup's guide example at this look be shown? At a look where the note
 * comes first (Exp1's 15–20 minutes), only after the learner wrote the note
 * (or chose "I could not tell") and then pressed "Show the guide example",
 * which locks the note. A note with text alone is not enough. Other looks
 * have no guide example to hide or need no note first.
 */
export function cupExampleOpen(def: ExperimentDefinition, notes: CompareNotes, revealed: CompareRevealed, lookId: string, cup: number): boolean {
  if (!noteBeforeExample(def, lookId)) return true
  return typeof notes[lookId]?.[cup] === 'string' && revealed[lookId]?.[cup] === true
}

/** Is this cup's note at this look locked because its guide example was shown? */
export function noteLockedByReveal(def: ExperimentDefinition, revealed: CompareRevealed, lookId: string, cup: number): boolean {
  return noteBeforeExample(def, lookId) && revealed[lookId]?.[cup] === true
}

/** Cups whose guide example has not been shown yet, at every note-first look up to `lastMinutes`. */
export function unrevealed(def: ExperimentDefinition, notes: CompareNotes, revealed: CompareRevealed, lastMinutes: number): { lookId: string; cup: number }[] {
  return (def.looks ?? [])
    .filter((l) => l.minutes <= lastMinutes && noteBeforeExample(def, l.id))
    .flatMap((l) => [0, 1, 2, 3].filter((cup) => !cupExampleOpen(def, notes, revealed, l.id, cup)).map((cup) => ({ lookId: l.id, cup })))
}

/** Required learner notes not yet written, cup by cup, for every note look up to `lastMinutes`. */
export function missingNotes(def: ExperimentDefinition, notes: CompareNotes, lastMinutes: number): { lookId: string; cup: number }[] {
  return noteLooks(def)
    .filter((l) => l.minutes <= lastMinutes)
    .flatMap((l) => [0, 1, 2, 3].filter((cup) => typeof notes[l.id]?.[cup] !== 'string').map((cup) => ({ lookId: l.id, cup })))
}

/** Minutes of the first required look the guide describes (15–20 minutes for Exp1): a comparison is not whole before it. */
export function firstGuideLookMinutes(def: ExperimentDefinition): number {
  return (def.looks ?? []).find((l) => l.noReference !== true && l.optional !== true)?.minutes ?? 0
}

/**
 * Turns a finished comparison into evidence, or returns null and records
 * nothing. A comparison is whole only from the session's set-up step, with
 * four different guide liquids, a prediction the definition offers, a note
 * for every cup at every note look reached, every note-first look's guide
 * example shown (which locked its note), and the clock at a
 * look at or after the first guide look. Because a saved comparison leaves
 * the session past set up, saving the same comparison twice is refused.
 */
export function saveComparison(
  def: ExperimentDefinition,
  state: ExperimentSessionState,
  media: readonly SteelWoolMedium[],
  choiceId: string,
  notes: CompareNotes,
  lastMinutes: number,
  revealed: CompareRevealed,
): ExperimentSessionState | null {
  if (state.phase !== 'setup') return null
  if (media.length !== 4 || new Set(media).size !== 4) return null
  if (!def.prediction.choices.some((c) => c.id === choiceId)) return null
  if (!(def.looks ?? []).some((l) => l.minutes === lastMinutes) || lastMinutes < firstGuideLookMinutes(def)) return null
  if (missingNotes(def, notes, lastMinutes).length > 0) return null
  // The saved 15–20-minute notes are the locked ones: every cup's guide example was shown first.
  if (unrevealed(def, notes, revealed, lastMinutes).length > 0) return null
  return applyAll(def, state, comparisonActions(def, media, choiceId, notes, lastMinutes))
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

export type CompareDoNow =
  | { kind: 'mix' }
  | { kind: 'predict' }
  | { kind: 'note'; lookId: string }
  | { kind: 'reveal'; lookId: string }
  | { kind: 'move'; lookId: string }
  | { kind: 'save' }

/**
 * What the learner should do next on the four-cup bench, from the bench state
 * alone. The strip above the bench and the bench itself both read this, so
 * they cannot disagree.
 */
export function compareDoNow(
  def: ExperimentDefinition,
  step: 'mix' | 'predict' | 'watch',
  reached: number,
  notes: CompareNotes,
  revealed: CompareRevealed,
): CompareDoNow {
  if (step !== 'watch') return { kind: step }
  const looks = def.looks ?? []
  const look = looks[reached]
  if (!look) return { kind: 'save' }
  if (looksForNote(def, look.id) && missingNotes(def, notes, look.minutes).some((g) => g.lookId === look.id)) return { kind: 'note', lookId: look.id }
  if (unrevealed(def, notes, revealed, look.minutes).some((g) => g.lookId === look.id)) return { kind: 'reveal', lookId: look.id }
  const next = looks[reached + 1]
  if (look.minutes < firstGuideLookMinutes(def) && next) return { kind: 'move', lookId: next.id }
  return { kind: 'save' }
}
