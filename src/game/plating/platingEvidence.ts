// The bridge from the plating floor to the lab: what the lab says each circuit
// does to the penny, four ordinary trials with the learner's own prediction
// and observation, and their own answers, all through the session reducer.
import { platingText as t, type RunId, type SightId } from '../../content/exp6Plating'
import { simulation } from '../../content/simulation'
import type { ExperimentDefinition } from '../../content/types'
import { SILVER_PENNY_PROLONGED_MINUTES, SILVER_PENNY_STANDARD_MINUTES, deriveAllObservations, experimentReducer, type ExperimentAction, type ExperimentSessionState } from '../../sim/experiment'
import { applyAll } from '../../ui/labframe/compareModel'
import { platingReflection, runOrder, type PlatingState } from './platingModel'

/** The lab's own virtual powered times: checkpoints, not real times. */
const MINUTES: Readonly<Record<RunId, number>> = {
  correct: SILVER_PENNY_STANDARD_MINUTES, reversed: SILVER_PENNY_STANDARD_MINUTES, 'no-power': SILVER_PENNY_STANDARD_MINUTES, long: SILVER_PENNY_PROLONGED_MINUTES + 60,
}
const NOTE = 'coating-observed'
const setup = (run: RunId) => ({ circuitMode: run === 'long' ? 'correct' : run })
const read = (def: ExperimentDefinition, run: RunId, channel: string): string | null => {
  const o = deriveAllObservations(def, setup(run), simulation, MINUTES[run]).find((x) => x.channelId === channel)
  return o?.status === 'reading' ? String(o.value) : null
}
/** The lab's result in the words of its own prediction choices. */
export const outcomeOf = (def: ExperimentDefinition) => (run: RunId) => read(def, run, 'plating')
export function sightOf(def: ExperimentDefinition, run: RunId): SightId {
  const code = read(def, run, 'penny-appearance')
  return code === 'silver-penny-prolonged-duller' ? 'duller' : code === 'silver-penny-standard-bright' || code === 'silver-penny-brief-bright' ? 'bright' : 'copper'
}

/** Records the four runs as trials and opens the explanation. Null when the lab refuses. */
export function commitRuns(def: ExperimentDefinition, session: ExperimentSessionState, v: PlatingState): ExperimentSessionState | null {
  let s = session
  const choiceId = (i: number) => v.guesses[i] ?? 'no-zinc-coating-on-penny'
  // A trial left open in the earlier lab bench is finished first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId: choiceId(0) }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  for (const id of Object.keys(s.apparatus)) s = experimentReducer(s, { type: 'setVariable', id, value: null }, def)
  const order = runOrder(v)
  const done = applyAll(def, s, order.flatMap((run, i): ExperimentAction[] => [
    { type: 'setVariable', id: 'circuitMode', value: setup(run).circuitMode },
    { type: 'setSimulatedMinutes', minutes: MINUTES[run] },
    { type: 'next' },
    { type: 'predict', choiceId: choiceId(i) },
    { type: 'next' },
    // The learner chose these words for this penny before going on.
    { type: 'recordObservation', channelId: NOTE, text: t.sights.find((x) => x.id === sightOf(def, run))!.text, certainty: 'observed' },
    { type: 'next' },
    ...(i < order.length - 1 ? ([{ type: 'retry' }] as const) : []),
  ]))
  if (!done) return null
  const logged = savePlatingLog(def, done, v)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

export const savePlatingLog = (def: ExperimentDefinition, s: ExperimentSessionState, v: PlatingState): ExperimentSessionState =>
  experimentReducer(s, { type: 'setReflection', text: platingReflection(v, t.logNames, s.reflection) }, def)

/** Gives the lab one answer, if that is the question it is waiting for. */
export function answerPlating(def: ExperimentDefinition, session: ExperimentSessionState, itemId: string, answer: string[]): ExperimentSessionState {
  let s = session
  if (s.phase === 'explain' && def.explanation[s.explainIndex]?.id === itemId) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
  if (s.explainDone && s.phase === 'observe') s = experimentReducer(s, { type: 'next' }, def)
  return s
}
