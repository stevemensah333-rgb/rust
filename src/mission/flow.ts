// Mission flow: the state machine for one mission. Pure TypeScript, no React or DOM.
import { quiz } from '../content/quiz'
import type { AnodeMetal, Mission, MetalId } from '../content/types'
import { type Scenario, corrosionLevel, galvanicCouple, isUnconfirmedPair, simulateSteel } from '../sim'

export type Step =
  | 'brief' | 'tutorial' | 'setup' | 'predict' | 'run' | 'observe' | 'dive' | 'explain' | 'fix' | 'outcome' | 'payoff'
export type Grade = 'right' | 'wrong' | 'ungraded'

export interface FixSelection {
  anodes: { metal: AnodeMetal; count: number } | null
  paint: boolean
}

export interface FixOutcome {
  lossUm: number
  level: number
  survives: boolean
  /** When the steel loss reached the allowance, if it did within the design life. */
  failedAtYears: number | null
  /** When the anodes were used up, if that happened within the design life. */
  anodesRanOutAtYears: number | null
  cost: number
  withinBudget: boolean
}

export interface MissionState {
  missionId: string
  step: Step
  tutorialDone: boolean
  pair: [MetalId, MetalId] | null
  prediction: MetalId | null
  predictionGrade: Grade | null
  dialYears: number
  explainIndex: number
  explainFirstTry: boolean[]
  /** True once every explain question has been answered right; the first pass is the one that counts. */
  explainDone: boolean
  hint: string | null
  fix: FixSelection
  outcome: FixOutcome | null
  predictions: { questionId: string; correct: boolean; answer?: MetalId }[]
  /** The learner's own words about the investigation, kept across re-runs like the prediction record. */
  reflection: string
}

export type MissionAction =
  | { type: 'next' }
  | { type: 'skipTutorial' }
  | { type: 'setPair'; pair: [MetalId, MetalId] | null }
  | { type: 'predict'; metal: MetalId }
  | { type: 'setDial'; years: number }
  | { type: 'openDive' }
  | { type: 'closeDive' }
  | { type: 'answer'; choiceId: string }
  | { type: 'lookAgain' }
  | { type: 'setFix'; fix: FixSelection }
  | { type: 'runFix' }
  | { type: 'retry' }
  | { type: 'reset' }
  | { type: 'restart' }
  | { type: 'setReflection'; text: string }

const MAX_DIAL_YEARS = 50
/** Bisection stops when the bracket is this narrow, in years. */
const BISECT_YEARS = 0.01

export function initialState(mission: Mission, tutorialDone: boolean): MissionState {
  return {
    missionId: mission.id,
    step: 'brief',
    tutorialDone,
    pair: null,
    prediction: null,
    predictionGrade: null,
    dialYears: 0,
    explainIndex: 0,
    explainFirstTry: mission.explainQuestionIds.map(() => true),
    explainDone: false,
    hint: null,
    fix: { anodes: null, paint: false },
    outcome: null,
    predictions: [],
    reflection: '',
  }
}

/** Right or wrong only for confirmed pairs that have an anode; everything else is ungraded. */
export function gradePrediction(pair: [MetalId, MetalId], answer: MetalId): Grade {
  const [a, b] = pair
  if (isUnconfirmedPair(a, b)) return 'ungraded'
  const { anode } = galvanicCouple(a, b)
  if (anode === null) return 'ungraded'
  return answer === anode ? 'right' : 'wrong'
}

/** A count of anodes as a non-negative whole number (NaN and negatives become 0). */
function wholeCount(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
}

function pickOptions(mission: Mission, sel: FixSelection) {
  const { fix } = mission
  const paintOption = fix.options.find((o) => o.kind === 'paint')
  const found = sel.anodes ? fix.options.find((o) => o.kind === 'anodes' && o.metal === sel.anodes?.metal) : undefined
  const anodeOption = found?.kind === 'anodes' ? found : undefined
  // Never more than the option allows, even from an edited backup.
  const count = sel.anodes && anodeOption ? Math.min(anodeOption.maxCount, wholeCount(sel.anodes.count)) : 0
  return { paintOption: paintOption?.kind === 'paint' ? paintOption : undefined, anodeOption, count }
}

/** The steel scenario as the simulation sees it for this choice. Shared by the outcome and fast-forward view. */
export function fixScenario(mission: Mission, sel: FixSelection): Scenario {
  const { fix } = mission
  const { paintOption, anodeOption, count } = pickOptions(mission, sel)
  return {
    environment: { kind: fix.environment.kind, temperatureC: fix.environment.temperatureC.value },
    coating: sel.paint && paintOption ? { kind: 'paint', scratch: paintOption.scratch } : { kind: 'none' },
    protection:
      anodeOption && count > 0
        ? { kind: 'sacrificial', metal: anodeOption.metal, count, massKg: anodeOption.massKg }
        : { kind: 'none' },
    steelAreaM2: fix.steelAreaM2,
    ...(fix.galvanicPartner ? { galvanicPartner: fix.galvanicPartner } : {}),
  }
}

/** What this choice costs, from the content prices. */
export function fixCost(mission: Mission, sel: FixSelection): number {
  const { paintOption, anodeOption, count } = pickOptions(mission, sel)
  return (anodeOption ? count * anodeOption.costEach : 0) + (sel.paint && paintOption ? paintOption.cost : 0)
}

export function evaluateFix(mission: Mission, sel: FixSelection): FixOutcome {
  const { fix } = mission
  const scenario = fixScenario(mission, sel)

  const allowance = fix.allowanceUm.value
  const lossAt = (years: number) => simulateSteel(scenario, years).lossUm
  const atEnd = simulateSteel(scenario, fix.designLifeYears)
  const lossUm = atEnd.lossUm
  // DNV-RP-B401 says anodes must last at least the structure's design life. It doesn't set
  // that length: the mission does (fix.designLifeYears, a story parameter). Anodes that run out
  // before it fail the fix even if the steel is still within its allowance.
  const anodesRanOutAtYears = atEnd.anodesUsedUpAtYears
  const steelHeld = lossUm < allowance
  const survives = steelHeld && anodesRanOutAtYears === null

  let failedAtYears: number | null = null
  if (!steelHeld) {
    // Loss never decreases with time, so bisect for the first year it reaches the allowance.
    let lo = 0
    let hi = fix.designLifeYears
    while (hi - lo > BISECT_YEARS) {
      const mid = (lo + hi) / 2
      if (lossAt(mid) >= allowance) hi = mid
      else lo = mid
    }
    failedAtYears = hi
  }

  const cost = fixCost(mission, sel)

  return {
    lossUm,
    level: corrosionLevel(lossUm, allowance),
    survives,
    failedAtYears,
    anodesRanOutAtYears,
    cost,
    withinBudget: cost <= fix.budget,
  }
}

export function computeStars(s: { survives: boolean; withinBudget: boolean; explainedFirstTry: boolean }): 0 | 1 | 2 | 3 {
  if (!s.survives) return 0
  return (1 + (s.withinBudget ? 1 : 0) + (s.explainedFirstTry ? 1 : 0)) as 1 | 2 | 3
}

const isPair = (p: [MetalId, MetalId] | null, a: MetalId, b: MetalId) =>
  p !== null && ((p[0] === a && p[1] === b) || (p[0] === b && p[1] === a))

function answer(state: MissionState, choiceId: string, mission: Mission): MissionState {
  const q = quiz.find((x) => x.id === mission.explainQuestionIds[state.explainIndex])
  if (!q) return state
  if (choiceId !== q.correctChoiceId) {
    const explainFirstTry = state.explainFirstTry.map((ok, i) => (i === state.explainIndex ? false : ok))
    return { ...state, hint: q.hint, explainFirstTry }
  }
  const last = state.explainIndex + 1 >= mission.explainQuestionIds.length
  return last
    ? { ...state, hint: null, step: 'fix', explainDone: true }
    : { ...state, hint: null, explainIndex: state.explainIndex + 1 }
}

function predict(state: MissionState, metal: MetalId, mission: Mission): MissionState {
  if (state.pair === null) return state
  const grade = gradePrediction(state.pair, metal)
  const [a, b] = mission.prediction.galvanicPair
  const record = grade !== 'ungraded' && isPair(state.pair, a, b) && !state.predictions.some((p) => p.questionId === mission.prediction.id)
  return {
    ...state,
    prediction: metal,
    predictionGrade: grade,
    predictions: record ? [...state.predictions, { questionId: mission.prediction.id, correct: grade === 'right', answer: metal }] : state.predictions,
  }
}

function next(state: MissionState, mission: Mission): MissionState {
  switch (state.step) {
    case 'brief':
      return { ...state, step: state.tutorialDone ? 'setup' : 'tutorial' }
    case 'tutorial':
      return { ...state, step: 'setup', tutorialDone: true }
    case 'setup': {
      const [a, b] = mission.prediction.galvanicPair
      return isPair(state.pair, a, b) ? { ...state, step: 'predict' } : state
    }
    case 'predict':
      return state.prediction !== null ? { ...state, step: 'run' } : state
    case 'run':
      return { ...state, step: 'observe' }
    case 'observe':
      return { ...state, step: mission.explainQuestionIds.length > 0 && !state.explainDone ? 'explain' : 'fix' }
    case 'outcome':
      if (!state.outcome) return state
      return state.outcome.survives ? { ...state, step: 'payoff' } : { ...state, step: 'setup', outcome: null }
    default:
      return state
  }
}

export function missionReducer(state: MissionState, action: MissionAction, mission: Mission): MissionState {
  switch (action.type) {
    case 'next':
      return next(state, mission)
    case 'skipTutorial':
      return state.step === 'tutorial' ? { ...state, step: 'setup', tutorialDone: true } : state
    case 'setPair':
      return state.step === 'setup' ? { ...state, pair: action.pair, prediction: null, predictionGrade: null } : state
    case 'predict':
      return state.step === 'setup' || state.step === 'predict' ? predict(state, action.metal, mission) : state
    case 'setDial':
      if (state.step !== 'run' && state.step !== 'observe' && state.step !== 'dive') return state
      return {
        ...state,
        dialYears: Number.isNaN(action.years) ? 0 : Math.min(MAX_DIAL_YEARS, Math.max(0, action.years)),
      }
    case 'openDive':
      return state.step === 'observe' ? { ...state, step: 'dive' } : state
    case 'closeDive':
      return state.step === 'dive' ? { ...state, step: 'observe' } : state
    case 'answer':
      return state.step === 'explain' ? answer(state, action.choiceId, mission) : state
    case 'lookAgain':
      // Back to the strips and the drop; Next returns to the same question, and the record is untouched.
      return state.step === 'explain' ? { ...state, step: 'observe', hint: null } : state
    case 'setFix':
      return state.step === 'fix' ? { ...state, fix: action.fix } : state
    case 'runFix':
      return state.step === 'fix' ? { ...state, outcome: evaluateFix(mission, state.fix), step: 'outcome' } : state
    case 'retry':
      return state.step === 'outcome' ? { ...state, step: 'fix', outcome: null } : state
    case 'setReflection':
      // The journal belongs to the learner, not to a step: it can be written at any point.
      return { ...state, reflection: action.text }
    case 'restart':
      // A state that cannot be shown (a damaged save): start from the brief.
      return initialState(mission, state.tutorialDone)
    case 'reset':
      // The first pass through the explanations is the one that counts, so reset keeps that record.
      return {
        ...initialState(mission, state.tutorialDone),
        // The brief and the tutorial are behind you: start again at the bench.
        step: 'setup',
        predictions: state.predictions,
        reflection: state.reflection,
        explainIndex: state.explainIndex,
        explainFirstTry: state.explainFirstTry,
        explainDone: state.explainDone,
      }
  }
}
