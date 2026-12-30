// Pure rules for the Experiment 5 studio game: what has happened, what it
// earned, and whether a stored record can be trusted. No React, DOM or
// chemistry. Rewards never touch official completion.
import { STUDIO_MAX, STUDIO_POINTS as P, STUDIO_QUESTIONS_FOR_STAR, partQuestions, setupNames, type SetupId } from '../../content/exp5Studio'

export const STUDIO_STEPS = ['meet', 'predict', 'test', 'close', 'plate', 'ask', 'done'] as const
export type StudioStep = (typeof STUDIO_STEPS)[number]
export const SETUPS: readonly SetupId[] = ['contact', 'noncontact', 'dry']
export const STUDIO_LOG_MAX = 300
const LOGS = ['tests', 'plate'] as const
export type StudioLogId = (typeof LOGS)[number]
const LOG_START = 'Studio log. '

export interface StudioState {
  step: StudioStep
  /** 0 is Nanah's welcome; 1 is the dark spoon. */
  beat: number
  /** Whether the learner expects each spoon to brighten, in SETUPS order. */
  guesses: boolean[]
  placed: SetupId[]
  soaked: boolean
  /** One flag for each spoon described, in SETUPS order: right first time. */
  lookFirst: boolean[]
  /** Null until the spoons are out; then whether the first choice was safe. */
  mitts: boolean | null
  log: Partial<Record<StudioLogId, string>>
  partFirst: boolean[]
  plate: boolean | null
  question: number
  firstTry: boolean[]
  /** The question on screen has already been missed. */
  missed: boolean
}
export interface StudioBest {
  points: number
  stars: number
}
export interface StudioRecord {
  version: 1
  current: StudioState
  best: StudioBest | null
}

export const newStudio = (): StudioState => ({
  step: 'meet', beat: 0, guesses: [], placed: [], soaked: false, lookFirst: [], mitts: null, log: {},
  partFirst: [], plate: null, question: 0, firstTry: [], missed: false,
})

const at = (s: StudioStep) => STUDIO_STEPS.indexOf(s)
export const studioReached = (v: StudioState, s: StudioStep) => at(v.step) >= at(s)
const count = (v: readonly boolean[]) => v.filter(Boolean).length

/** `fades` says, in SETUPS order, which spoons the lab brightens. */
export function studioPoints(v: StudioState, fades: readonly boolean[]): number {
  let p = 0
  // Predictions pay out only once every spoon has been described.
  if (v.lookFirst.length === SETUPS.length) p += count(v.guesses.map((g, i) => g === fades[i])) * P.predict
  p += count(v.lookFirst) * P.look + (v.mitts ? P.mitts : 0)
  return p + count(v.partFirst) * P.part + (v.plate ? P.plate : 0) + count(v.firstTry) * P.questionFirst
}

export function studioStars(v: StudioState): { finish: boolean; mitts: boolean; questions: boolean; count: number } {
  const finish = v.step === 'done'
  const mitts = v.mitts === true
  const questions = count(v.firstTry) >= STUDIO_QUESTIONS_FOR_STAR
  return { finish, mitts, questions, count: Number(finish) + Number(mitts) + Number(questions) }
}

export function betterStudio(best: StudioBest | null, v: StudioState, fades: readonly boolean[]): StudioBest {
  const now = { points: studioPoints(v, fades), stars: studioStars(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

/** The log as the lab reflection. Words written in the earlier lab bench stay in front. */
export function studioReflection(v: StudioState, names: Readonly<Record<string, string>>, before: string): string {
  const entries = LOGS.flatMap((id) => (v.log[id]?.trim() ? [`${names[id]}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, max: number): v is boolean[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'boolean')
const isSetup = (m: unknown): m is SetupId => typeof m === 'string' && Object.hasOwn(setupNames, m)
const isBoolOrNull = (x: unknown) => x === null || typeof x === 'boolean'

/** A stored record, or null when anything about it is not what this version writes. */
export function validStudioRecord(value: unknown, questions: number): StudioRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<StudioRecord>
  const v = r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  const n = SETUPS.length
  const ok =
    STUDIO_STEPS.includes(v.step) &&
    isCount(v.beat, 1) &&
    typeof v.soaked === 'boolean' && typeof v.missed === 'boolean' &&
    isBoolOrNull(v.mitts) && isBoolOrNull(v.plate) &&
    isFlags(v.guesses, n) && isFlags(v.lookFirst, n) && isFlags(v.partFirst, partQuestions.length) &&
    Array.isArray(v.placed) && v.placed.every(isSetup) && new Set(v.placed).size === v.placed.length &&
    typeof v.log === 'object' && v.log !== null &&
    Object.entries(v.log).every(([id, x]) => LOGS.includes(id as StudioLogId) && typeof x === 'string' && x.length <= STUDIO_LOG_MAX) &&
    isCount(v.question, questions) && isFlags(v.firstTry, questions) && v.firstTry.length === v.question &&
    // A later step must have what the earlier ones give it.
    (!v.soaked || v.placed.length === n) &&
    (v.lookFirst.length === 0 || v.soaked) &&
    (v.mitts === null || v.lookFirst.length === n) &&
    (!studioReached(v, 'test') || v.guesses.length === n) &&
    (!studioReached(v, 'close') || v.mitts !== null) &&
    (!studioReached(v, 'plate') || v.partFirst.length === partQuestions.length) &&
    (!studioReached(v, 'ask') || v.plate !== null) &&
    (v.step !== 'done' || v.question === questions)
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, STUDIO_MAX) && isCount(best.stars, 3))
  return ok && bestOk ? { version: 1, current: v, best: best ?? null } : null
}
