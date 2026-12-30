// The bridge from the electrical bay to the lab: eight ordinary trials and the
// learner's own answers, all through the session reducer.
import { bayText as t, type SampleId } from '../../content/exp3Bay'
import { simulation } from '../../content/simulation'
import type { ExperimentDefinition } from '../../content/types'
import { deriveAllObservations, experimentReducer, type ExperimentAction, type ExperimentSessionState } from '../../sim/experiment'
import { applyAll } from '../../ui/labframe/compareModel'
import { bayReflection, type BayState } from './bayModel'

const setup = (sample: SampleId, reversed: boolean) => ({ sampleStrip: sample, clipsAttached: true, leadOrientation: reversed ? 'reversed' : 'guide' })

/** What the lab's meter shows: volts, or null when there is no reading. */
export function voltsOf(def: ExperimentDefinition, sample: SampleId, reversed = false): number | null {
  const o = deriveAllObservations(def, setup(sample, reversed), simulation, 0).find((x) => x.channelId === 'potential-difference')
  // Swapping the leads on a true zero must not show "minus zero".
  return o?.status === 'reading' && typeof o.value === 'number' ? o.value || 0 : null
}

/** Records the eight tests as trials and opens the explanation. Null when the lab refuses. */
export function commitTests(def: ExperimentDefinition, session: ExperimentSessionState, v: BayState): ExperimentSessionState | null {
  const choiceId = v.anode ?? 'sample'
  let s = session
  // A trial left open in the earlier lab bench is finished first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  for (const id of Object.keys(s.apparatus)) s = experimentReducer(s, { type: 'setVariable', id, value: null }, def)
  const actions = v.recorded.flatMap((sample, i): ExperimentAction[] => [
    ...Object.entries(setup(sample, v.flipped.includes(sample))).map(([id, value]) => ({ type: 'setVariable', id, value }) as const),
    { type: 'next' },
    { type: 'predict', choiceId },
    { type: 'next' },
    { type: 'next' },
    ...(i < v.recorded.length - 1 ? ([{ type: 'retry' }] as const) : []),
  ])
  const done = applyAll(def, s, actions)
  if (!done) return null
  const logged = saveBayLog(def, done, v)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

export const saveBayLog = (def: ExperimentDefinition, s: ExperimentSessionState, v: BayState): ExperimentSessionState =>
  experimentReducer(s, { type: 'setReflection', text: bayReflection(v, t.logNames, s.reflection) }, def)

/** Gives the lab one answer, if that is the question it is waiting for. */
export function answerBay(def: ExperimentDefinition, session: ExperimentSessionState, itemId: string, answer: string[]): ExperimentSessionState {
  let s = session
  if (s.phase === 'explain' && def.explanation[s.explainIndex]?.id === itemId) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
  if (s.explainDone && s.phase === 'observe') s = experimentReducer(s, { type: 'next' }, def)
  return s
}
