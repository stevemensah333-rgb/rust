// The bridge from the studio to the lab: what the lab says happens to each
// spoon, three ordinary trials with the learner's own prediction and
// observation, and their own answers, all through the session reducer.
import { studioText as t, type SetupId } from '../../content/exp5Studio'
import { simulation } from '../../content/simulation'
import type { ExperimentDefinition } from '../../content/types'
import { deriveAllObservations, experimentReducer, type ExperimentAction, type ExperimentSessionState } from '../../sim/experiment'
import { applyAll } from '../../ui/labframe/compareModel'
import { SETUPS, studioReflection, type StudioState } from './studioModel'

/** The lab's own standard virtual soak: a checkpoint, not a real time. */
const SOAK = 10
const NOTE = 'tarnish-observed'

export function fadesIn(def: ExperimentDefinition, arrangement: SetupId): boolean {
  const o = deriveAllObservations(def, { arrangement }, simulation, SOAK).find((x) => x.channelId === 'reversal')
  return o?.status === 'reading' && o.value === 'tarnish-lifts'
}
export const allFades = (def: ExperimentDefinition): boolean[] => SETUPS.map((s) => fadesIn(def, s))
const choice = (guess: boolean | undefined) => (guess ? 'tarnish-lifts' : 'tarnish-stays')

/** Records the three spoons as trials and opens the explanation. Null when the lab refuses. */
export function commitSpoons(def: ExperimentDefinition, session: ExperimentSessionState, v: StudioState): ExperimentSessionState | null {
  let s = session
  // A trial left open in the earlier lab bench is finished first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId: choice(v.guesses[0]) }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  for (const id of Object.keys(s.apparatus)) s = experimentReducer(s, { type: 'setVariable', id, value: null }, def)
  const done = applyAll(def, s, SETUPS.flatMap((arrangement, i): ExperimentAction[] => [
    { type: 'setVariable', id: 'arrangement', value: arrangement },
    { type: 'setSimulatedMinutes', minutes: SOAK },
    { type: 'next' },
    { type: 'predict', choiceId: choice(v.guesses[i]) },
    { type: 'next' },
    // The learner chose these words for this spoon before going on.
    { type: 'recordObservation', channelId: NOTE, text: fadesIn(def, arrangement) ? t.faded : t.dark, certainty: 'observed' },
    { type: 'next' },
    ...(i < SETUPS.length - 1 ? ([{ type: 'retry' }] as const) : []),
  ]))
  if (!done) return null
  const logged = saveStudioLog(def, done, v)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

export const saveStudioLog = (def: ExperimentDefinition, s: ExperimentSessionState, v: StudioState): ExperimentSessionState =>
  experimentReducer(s, { type: 'setReflection', text: studioReflection(v, t.logNames, s.reflection) }, def)

/** Gives the lab one answer, if that is the question it is waiting for. */
export function answerStudio(def: ExperimentDefinition, session: ExperimentSessionState, itemId: string, answer: string[]): ExperimentSessionState {
  let s = session
  if (s.phase === 'explain' && def.explanation[s.explainIndex]?.id === itemId) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
  if (s.explainDone && s.phase === 'observe') s = experimentReducer(s, { type: 'next' }, def)
  return s
}
