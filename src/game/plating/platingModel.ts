// Pure rules for the Experiment 6 plating game: what has happened, what it
// earned, and whether a stored record can be trusted. No React, DOM or
// chemistry. Rewards never touch official completion, and neither does the bonus.
import { PLATING_MAX, PLATING_POINTS as P, PLATING_QUESTIONS_FOR_STAR, bonusQuestions, platingText, type GuessId, type RunId } from '../../content/exp6Plating'

export const PLATING_STEPS = ['meet', 'prep', 'wire', 'runs', 'lift', 'bonus', 'ask', 'done'] as const
export type PlatingStep = (typeof PLATING_STEPS)[number]
export const PLATING_LOG_MAX = 300
const LOGS = ['runs', 'bonus'] as const
export type PlatingLogId = (typeof LOGS)[number]
const LOG_START = 'Plating log. '
const GUESSES = platingText.guesses.map((g) => g.id) as readonly GuessId[]

export interface PlatingState {
  step: PlatingStep
  /** Kobena's welcome, recap and turn-around. */
  beat: number
  prep: boolean | null
  /** Where the learner first put the red lead: decides which run comes first. */
  wired: 'correct' | 'reversed' | null
  guesses: GuessId[]
  /** The current run has been started. */
  running: boolean
  /** One flag for each run described: right first time. */
  lookFirst: boolean[]
  log: Partial<Record<PlatingLogId, string>>
  lift: boolean | null
  dry: boolean | null
  /** Null until the learner chooses; false when they skip. */
  bonus: boolean | null
  bonusFirst: boolean[]
  question: number
  firstTry: boolean[]
  /** The question on screen has already been missed. */
  missed: boolean
}
export interface PlatingBest {
  points: number
  stars: number
}
export interface PlatingRecord {
  version: 1
  current: PlatingState
  best: PlatingBest | null
}

export const newPlating = (): PlatingState => ({
  step: 'meet', beat: 0, prep: null, wired: null, guesses: [], running: false, lookFirst: [], log: {},
  lift: null, dry: null, bonus: null, bonusFirst: [], question: 0, firstTry: [], missed: false,
})

/** The learner's own wiring runs first, then its swap, then no power, then side B for longer. */
export const runOrder = (v: Pick<PlatingState, 'wired'>): readonly RunId[] =>
  v.wired === 'reversed' ? ['reversed', 'correct', 'no-power', 'long'] : ['correct', 'reversed', 'no-power', 'long']
export const RUNS = 4

const at = (s: PlatingStep) => PLATING_STEPS.indexOf(s)
export const platingReached = (v: PlatingState, s: PlatingStep) => at(v.step) >= at(s)
const count = (v: readonly boolean[]) => v.filter(Boolean).length

/** `outcome` gives the lab's own result for a run, to grade the learner's prediction. */
export function platingPoints(v: PlatingState, outcome: (run: RunId) => string | null): number {
  const order = runOrder(v)
  // A prediction pays out once its run has been described.
  const guessed = count(v.lookFirst.map((_, i) => v.guesses[i] === outcome(order[i]!)))
  return (
    (v.prep ? P.prep : 0) + (v.wired === 'correct' && v.lookFirst.length > 0 ? P.wire : 0) + guessed * P.guess + count(v.lookFirst) * P.look +
    (v.lift ? P.lift : 0) + (v.dry ? P.dry : 0) + count(v.bonusFirst) * P.bonus + count(v.firstTry) * P.questionFirst
  )
}

export function platingStars(v: PlatingState): { finish: boolean; wire: boolean; questions: boolean; count: number } {
  const finish = v.step === 'done'
  const wire = v.wired === 'correct' && v.lookFirst.length > 0
  const questions = count(v.firstTry) >= PLATING_QUESTIONS_FOR_STAR
  return { finish, wire, questions, count: Number(finish) + Number(wire) + Number(questions) }
}

export function betterPlating(best: PlatingBest | null, v: PlatingState, outcome: (run: RunId) => string | null): PlatingBest {
  const now = { points: platingPoints(v, outcome), stars: platingStars(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

/** The log as the lab reflection. Words written in the earlier lab bench stay in front. */
export function platingReflection(v: PlatingState, names: Readonly<Record<string, string>>, before: string): string {
  const entries = LOGS.flatMap((id) => (v.log[id]?.trim() ? [`${names[id]}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, max: number): v is boolean[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'boolean')
const isBoolOrNull = (x: unknown) => x === null || typeof x === 'boolean'

/** A stored record, or null when anything about it is not what this version writes. */
export function validPlatingRecord(value: unknown, questions: number): PlatingRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<PlatingRecord>
  const v = r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  const ok =
    PLATING_STEPS.includes(v.step) &&
    isCount(v.beat, platingText.beats.length - 1) &&
    typeof v.running === 'boolean' && typeof v.missed === 'boolean' &&
    isBoolOrNull(v.prep) && isBoolOrNull(v.lift) && isBoolOrNull(v.dry) && isBoolOrNull(v.bonus) &&
    (v.wired === null || v.wired === 'correct' || v.wired === 'reversed') &&
    Array.isArray(v.guesses) && v.guesses.length <= RUNS && v.guesses.every((g) => GUESSES.includes(g)) &&
    isFlags(v.lookFirst, RUNS) && isFlags(v.bonusFirst, bonusQuestions.length) &&
    typeof v.log === 'object' && v.log !== null &&
    Object.entries(v.log).every(([id, x]) => LOGS.includes(id as PlatingLogId) && typeof x === 'string' && x.length <= PLATING_LOG_MAX) &&
    isCount(v.question, questions) && isFlags(v.firstTry, questions) && v.firstTry.length === v.question &&
    // A later step must have what the earlier ones give it.
    v.guesses.length >= v.lookFirst.length && v.guesses.length <= v.lookFirst.length + 1 &&
    (!v.running || v.guesses.length > 0) &&
    (!platingReached(v, 'wire') || v.prep !== null) &&
    (!platingReached(v, 'runs') || v.wired !== null) &&
    (!platingReached(v, 'lift') || v.lookFirst.length === RUNS) &&
    (v.dry === null || v.lift !== null) &&
    (!platingReached(v, 'bonus') || v.dry !== null) &&
    (v.bonusFirst.length === 0 || v.bonus === true) &&
    (!platingReached(v, 'ask') || v.bonus === false || v.bonusFirst.length === bonusQuestions.length) &&
    (v.step !== 'done' || v.question === questions)
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, PLATING_MAX) && isCount(best.stars, 3))
  return ok && bestOk ? { version: 1, current: v, best: best ?? null } : null
}
