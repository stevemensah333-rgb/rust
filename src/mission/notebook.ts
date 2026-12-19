// The field notebook model: one investigation's journal, derived from the saved mission
// state and the mission's own typed content. Pure TypeScript, no React.
//
// Honesty rules built in here:
// - A section only carries entries the learner actually reached. Predictions prefer the
//   durable graded record; observations appear only after the bench was observed; fix
//   results appear only after a fix was run. Nothing is back-filled with example data.
// - Values that come from the content carry their source with them, and a placeholder
//   model value is flagged `sourced: false` instead of being dressed up as a citation.
// - Chemistry (which metal is the anode, how rusty the steel got) comes from the sim
//   over the saved state — the same numbers the bench showed — never from UI copy.
import { quiz } from '../content/quiz'
import { strings } from '../content/strings'
import type { MetalId, Mission } from '../content/types'
import { galvanicCouple } from '../sim'
import { initialState, type MissionState, type Step } from './flow'
import { ungradedReason, type UngradedReason } from './predictReason'
import { stripLevels } from './rust'

export type NotebookStatus =
  | 'not-started'
  | 'setup'
  | 'predicting'
  | 'running'
  | 'observing'
  | 'explaining'
  | 'fixing'
  | 'fix-held'
  | 'fix-failed'
  | 'completed'

export type NotebookRowId =
  | 'pair'
  | 'environment'
  | 'temperature'
  | 'dial-years'
  | 'anodes'
  | 'paint'
  | 'cost'
  | 'budget'
  | 'design-life'
  | 'steel-loss'
  | 'allowance'
  | 'failed-at'
  | 'anodes-ran-out'

export interface NotebookRow {
  id: NotebookRowId
  value: string
  unit?: string
  /** The content's own source note, when the value has one. */
  source?: string
  /** False for placeholder model values: shown as model references, never as cited facts. */
  sourced?: boolean
}

export interface NotebookPrediction {
  prompt: string
  answer: MetalId | null
  grade: 'right' | 'wrong' | 'ungraded' | null
  ungradedReason: UngradedReason | null
  /** True when this is the durable graded record, not just the live pick. */
  recorded: boolean
}

export type NotebookObservation =
  | { kind: 'anode'; metal: MetalId }
  | { kind: 'steel'; level: number }
  | { kind: 'fix-verdict'; survives: boolean }

export type NotebookExplanationStatus = 'answered-first-try' | 'answered-after-hint' | 'in-progress' | 'not-yet'

export interface NotebookExplanation {
  questionId: string
  prompt: string
  status: NotebookExplanationStatus
}

export interface Notebook {
  missionId: string
  status: NotebookStatus
  prediction: NotebookPrediction
  conditions: NotebookRow[]
  observations: NotebookObservation[]
  resultRows: NotebookRow[]
  explanations: NotebookExplanation[]
  reflection: string
}

const STEP_ORDER: readonly Step[] = [
  'brief', 'tutorial', 'setup', 'predict', 'run', 'observe', 'dive', 'explain', 'fix', 'outcome', 'payoff',
]
const reached = (state: MissionState, step: Step) => STEP_ORDER.indexOf(state.step) >= STEP_ORDER.indexOf(step)

const metalName = (m: MetalId): string => strings.bench.metals[m]
const fmtYears = (n: number) => String(Math.round(n * 10) / 10)
const fmtWhole = (n: number) => String(Math.round(n))

function statusOf(state: MissionState): NotebookStatus {
  switch (state.step) {
    case 'brief':
    case 'tutorial':
      return 'not-started'
    case 'setup':
      return 'setup'
    case 'predict':
      return 'predicting'
    case 'run':
      return 'running'
    case 'observe':
    case 'dive':
      return 'observing'
    case 'explain':
      return 'explaining'
    case 'fix':
      return 'fixing'
    case 'outcome':
      return state.outcome?.survives ? 'fix-held' : 'fix-failed'
    case 'payoff':
      return 'completed'
  }
}

function predictionOf(mission: Mission, state: MissionState): NotebookPrediction {
  const prompt = mission.prediction.prompt
  const record = state.predictions.find((p) => p.questionId === mission.prediction.id)
  if (record) {
    return {
      prompt,
      answer: record.answer ?? null,
      grade: record.correct ? 'right' : 'wrong',
      ungradedReason: null,
      recorded: true,
    }
  }
  if (state.prediction !== null) {
    return {
      prompt,
      answer: state.prediction,
      grade: state.predictionGrade,
      ungradedReason:
        state.predictionGrade === 'ungraded' && state.pair !== null ? ungradedReason(state.pair) : null,
      recorded: false,
    }
  }
  return { prompt, answer: null, grade: null, ungradedReason: null, recorded: false }
}

function conditionsOf(mission: Mission, state: MissionState): NotebookRow[] {
  if (state.pair === null) return []
  const rows: NotebookRow[] = []
  const [a, b] = state.pair
  rows.push({ id: 'pair', value: `${metalName(a)} + ${metalName(b)}` })
  const env = mission.fix.environment
  const envLabel = (strings.notebook.environments as Record<string, string>)[env.kind] ?? env.kind
  rows.push({ id: 'environment', value: envLabel })
  rows.push({
    id: 'temperature',
    value: fmtYears(env.temperatureC.value),
    unit: env.temperatureC.unit,
    source: env.temperatureC.source,
    sourced: !env.temperatureC.placeholder,
  })
  if (reached(state, 'run')) {
    rows.push({ id: 'dial-years', value: fmtYears(state.dialYears), unit: strings.notebook.units.years })
  }
  if (state.outcome !== null) {
    const fix = mission.fix
    if (state.fix.anodes !== null) {
      rows.push({ id: 'anodes', value: `${metalName(state.fix.anodes.metal)} × ${state.fix.anodes.count}` })
    }
    if (state.fix.paint) rows.push({ id: 'paint', value: strings.notebook.yes })
    rows.push({ id: 'cost', value: fmtWhole(state.outcome.cost) })
    rows.push({ id: 'budget', value: fmtWhole(fix.budget) })
    rows.push({ id: 'design-life', value: fmtYears(fix.designLifeYears), unit: strings.notebook.units.years })
  }
  return rows
}

function observationsOf(mission: Mission, state: MissionState): NotebookObservation[] {
  const out: NotebookObservation[] = []
  if (state.pair !== null && reached(state, 'observe')) {
    const { anode } = galvanicCouple(state.pair[0], state.pair[1])
    if (anode !== null) out.push({ kind: 'anode', metal: anode })
    const steelAt = state.pair.indexOf('Fe')
    if (steelAt >= 0) {
      const levels = stripLevels({ mission, slots: state.pair, closed: true, years: state.dialYears })
      out.push({ kind: 'steel', level: levels[steelAt]! })
    }
  }
  if (state.outcome !== null) out.push({ kind: 'fix-verdict', survives: state.outcome.survives })
  return out
}

function resultRowsOf(mission: Mission, state: MissionState): NotebookRow[] {
  if (state.outcome === null) return []
  const { outcome } = state
  const allowance = mission.fix.allowanceUm
  const rows: NotebookRow[] = [
    { id: 'steel-loss', value: fmtWhole(outcome.lossUm), unit: allowance.unit },
    {
      id: 'allowance',
      value: fmtYears(allowance.value),
      unit: allowance.unit,
      source: allowance.source,
      sourced: !allowance.placeholder,
    },
  ]
  // Whole years, rounded down, so 19.6 never reads as the 20-year goal (as on the result card).
  if (outcome.failedAtYears !== null) {
    rows.push({ id: 'failed-at', value: String(Math.floor(outcome.failedAtYears)), unit: strings.notebook.units.years })
  }
  if (outcome.anodesRanOutAtYears !== null) {
    rows.push({
      id: 'anodes-ran-out',
      value: String(Math.floor(outcome.anodesRanOutAtYears)),
      unit: strings.notebook.units.years,
    })
  }
  return rows
}

function explanationsOf(mission: Mission, state: MissionState): NotebookExplanation[] {
  return mission.explainQuestionIds.map((id, i) => {
    const q = quiz.find((x) => x.id === id)
    let status: NotebookExplanationStatus
    if (state.explainDone || i < state.explainIndex) {
      status = state.explainFirstTry[i] ? 'answered-first-try' : 'answered-after-hint'
    } else if (state.step === 'explain' && i === state.explainIndex) {
      status = 'in-progress'
    } else {
      status = 'not-yet'
    }
    return { questionId: id, prompt: q?.prompt ?? id, status }
  })
}

/** The journal for one saved run. Sections stay empty until the learner actually gets there. */
export function buildNotebook(mission: Mission, state: MissionState): Notebook {
  return {
    missionId: mission.id,
    status: statusOf(state),
    prediction: predictionOf(mission, state),
    conditions: conditionsOf(mission, state),
    observations: observationsOf(mission, state),
    resultRows: resultRowsOf(mission, state),
    explanations: explanationsOf(mission, state),
    reflection: state.reflection,
  }
}

/** A notebook with nothing in it yet: the honest empty journal for a run not started. */
export function emptyNotebook(mission: Mission): Notebook {
  return buildNotebook(mission, initialState(mission, false))
}
