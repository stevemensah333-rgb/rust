// Pure rules for the Experiment 4 market game: what has happened, what it
// earned, and whether a stored record can be trusted. No React, DOM or
// chemistry. Rewards never touch official completion.
import { MARKET_MAX, MARKET_POINTS as P, QUESTIONS_FOR_STAR, canSteps, liquidNames, type LiquidId } from '../../content/exp4Market'

export const MARKET_STEPS = ['meet', 'sand', 'predict', 'test', 'can', 'ask', 'friends'] as const
export type MarketStep = (typeof MARKET_STEPS)[number]
/** Shelf order: mixed, so neighbours do not give each other away. */
export const LIQUIDS: readonly LiquidId[] = ['cola', 'strongBase', 'water', 'copperSulfateSalt', 'vinegar', 'strongAcid']
export const MARKET_LOG_MAX = 300
const LOGS = ['tests', 'liner'] as const
export type MarketLogId = (typeof LOGS)[number]
const LOG_START = 'Market log. '
const WATER = ['stays', 'spills', 'none'] as const

export interface MarketState {
  step: MarketStep
  /** 0 is Kwabena's welcome; 1 is the puzzle. */
  beat: number
  sanded: boolean
  most: LiquidId | null
  /** Whether the learner expects a strong base to attack aluminium. */
  base: boolean | null
  /** The liquid in the beaker, waiting to be described. */
  liquid: LiquidId | null
  recorded: LiquidId[]
  /** One flag for each recorded liquid: described correctly first time. */
  lookFirst: boolean[]
  log: Partial<Record<MarketLogId, string>>
  /** Can steps done, in the only safe order. */
  can: number
  /** Nobody tried to pour onto a sealed can. */
  safe: boolean
  water: (typeof WATER)[number] | null
  /** Null until the salt question is answered. */
  salt: boolean | null
  question: number
  firstTry: boolean[]
  /** The question on screen has already been missed. */
  missed: boolean
}
export interface MarketBest {
  points: number
  stars: number
}
export interface MarketRecord {
  version: 1
  current: MarketState
  best: MarketBest | null
}

export const newMarket = (): MarketState => ({
  step: 'meet', beat: 0, sanded: false, most: null, base: null, liquid: null, recorded: [], lookFirst: [], log: {},
  can: 0, safe: true, water: null, salt: null, question: 0, firstTry: [], missed: false,
})

const at = (s: MarketStep) => MARKET_STEPS.indexOf(s)
export const marketReached = (v: MarketState, s: MarketStep) => at(v.step) >= at(s)
const count = (v: readonly boolean[]) => v.filter(Boolean).length

/** `hardest` is the lab's own list of the liquids that react most. */
export function marketPoints(v: MarketState, hardest: readonly string[]): number {
  let p = 0
  // Predictions pay out only once every liquid has been recorded.
  if (v.recorded.length === LIQUIDS.length) p += (v.most && hardest.includes(v.most) ? P.most : 0) + (v.base ? P.base : 0)
  p += count(v.lookFirst) * P.look
  if (v.can === canSteps.length) p += (v.safe ? P.safe : 0) + (v.water === 'stays' ? P.water : 0)
  return p + (v.salt ? P.salt : 0) + count(v.firstTry) * P.questionFirst
}

export function marketStars(v: MarketState): { finish: boolean; safe: boolean; questions: boolean; count: number } {
  const finish = v.step === 'friends'
  const safe = v.can === canSteps.length && v.safe
  const questions = count(v.firstTry) >= QUESTIONS_FOR_STAR
  return { finish, safe, questions, count: Number(finish) + Number(safe) + Number(questions) }
}

export function betterMarket(best: MarketBest | null, v: MarketState, hardest: readonly string[]): MarketBest {
  const now = { points: marketPoints(v, hardest), stars: marketStars(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

/** The log as the lab reflection. Words written in the earlier lab bench stay in front. */
export function marketReflection(v: MarketState, names: Readonly<Record<string, string>>, before: string): string {
  const entries = LOGS.flatMap((id) => (v.log[id]?.trim() ? [`${names[id]}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, length: number): v is boolean[] => Array.isArray(v) && v.length === length && v.every((x) => typeof x === 'boolean')
const isLiquid = (m: unknown): m is LiquidId => typeof m === 'string' && Object.hasOwn(liquidNames, m)
const isBoolOrNull = (x: unknown) => x === null || typeof x === 'boolean'

/** A stored record, or null when anything about it is not what this version writes. */
export function validMarketRecord(value: unknown, questions: number): MarketRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<MarketRecord>
  const v = r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  const ok =
    MARKET_STEPS.includes(v.step) &&
    isCount(v.beat, 1) &&
    typeof v.sanded === 'boolean' && typeof v.safe === 'boolean' && typeof v.missed === 'boolean' &&
    (v.most === null || isLiquid(v.most)) && isBoolOrNull(v.base) && isBoolOrNull(v.salt) &&
    (v.liquid === null || isLiquid(v.liquid)) &&
    Array.isArray(v.recorded) && v.recorded.every(isLiquid) && new Set(v.recorded).size === v.recorded.length &&
    isFlags(v.lookFirst, v.recorded.length) &&
    typeof v.log === 'object' && v.log !== null &&
    Object.entries(v.log).every(([id, x]) => LOGS.includes(id as MarketLogId) && typeof x === 'string' && x.length <= MARKET_LOG_MAX) &&
    isCount(v.can, canSteps.length) &&
    (v.water === null || WATER.includes(v.water)) &&
    isCount(v.question, questions) && isFlags(v.firstTry, v.question) &&
    // A later step must have what the earlier ones give it.
    (v.can < canSteps.length || v.water !== null) &&
    (v.salt === null || v.can === canSteps.length) &&
    (!marketReached(v, 'predict') || v.sanded) &&
    (!marketReached(v, 'test') || (v.most !== null && v.base !== null)) &&
    (!marketReached(v, 'can') || v.recorded.length === LIQUIDS.length) &&
    (!marketReached(v, 'ask') || v.salt !== null) &&
    (v.step !== 'friends' || v.question === questions)
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, MARKET_MAX) && isCount(best.stars, 3))
  return ok && bestOk ? { version: 1, current: v, best: best ?? null } : null
}
