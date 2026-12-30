// The bridge from the market stall to the lab: what the lab says each liquid
// does, twelve ordinary trials (coated and bare in six liquids) and the
// learner's own answers, all through the session reducer.
import { marketText as t, type LiquidId, type SightId } from '../../content/exp4Market'
import { simulation } from '../../content/simulation'
import type { ExperimentDefinition } from '../../content/types'
import { deriveAllObservations, experimentReducer, type ExperimentAction, type ExperimentSessionState } from '../../sim/experiment'
import { applyAll } from '../../ui/labframe/compareModel'
import { polyCoatTraits } from '../../ui/labframe/polyCoatView'
import { marketReflection, type MarketState } from './marketModel'

/** What the bare half does, read from the lab's own observation. */
export function sightOf(def: ExperimentDefinition, liquid: LiquidId, sample: 'bare' | 'lined' = 'bare'): SightId {
  const o = deriveAllObservations(def, { sample, environment: liquid }, simulation, 0).find((x) => x.channelId === 'reaction-observation')
  const code = o?.status === 'reading' ? String(o.value) : undefined
  const traits = polyCoatTraits(code)
  if (traits.vigorous) return 'bubbles'
  if (traits.copperDeposit) return 'copper'
  return traits.dull ? 'dull' : 'none'
}

/** The liquids the lab grades as reacting the hardest. */
export const hardestOf = (def: ExperimentDefinition): readonly string[] =>
  def.prediction.grading.kind === 'choice-in' ? def.prediction.grading.choiceIds : []

/** Records both halves of every strip as trials and opens the explanation. Null when the lab refuses. */
export function commitStrips(def: ExperimentDefinition, session: ExperimentSessionState, v: MarketState): ExperimentSessionState | null {
  const choiceId = v.most ?? 'water'
  let s = session
  // A trial left open in the earlier lab bench is finished first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  for (const id of Object.keys(s.apparatus)) s = experimentReducer(s, { type: 'setVariable', id, value: null }, def)
  const trials = v.recorded.flatMap((environment) => (['lined', 'bare'] as const).map((sample) => ({ sample, environment })))
  const done = applyAll(def, s, trials.flatMap((setup, i): ExperimentAction[] => [
    ...Object.entries(setup).map(([id, value]) => ({ type: 'setVariable', id, value }) as const),
    { type: 'next' },
    { type: 'predict', choiceId },
    { type: 'next' },
    { type: 'next' },
    ...(i < trials.length - 1 ? ([{ type: 'retry' }] as const) : []),
  ]))
  if (!done) return null
  const logged = saveMarketLog(def, done, v)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

export const saveMarketLog = (def: ExperimentDefinition, s: ExperimentSessionState, v: MarketState): ExperimentSessionState =>
  experimentReducer(s, { type: 'setReflection', text: marketReflection(v, t.logNames, s.reflection) }, def)

/** Gives the lab one answer, if that is the question it is waiting for. */
export function answerMarket(def: ExperimentDefinition, session: ExperimentSessionState, itemId: string, answer: string[]): ExperimentSessionState {
  let s = session
  if (s.phase === 'explain' && def.explanation[s.explainIndex]?.id === itemId) s = experimentReducer(s, { type: 'answerExplain', answer }, def)
  if (s.explainDone && s.phase === 'observe') s = experimentReducer(s, { type: 'next' }, def)
  return s
}
