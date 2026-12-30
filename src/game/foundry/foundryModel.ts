// Pure rules for the Experiment 2 foundry game: what has happened, what it
// earned, and whether a stored record can be trusted. No React, DOM or
// chemistry. Rewards never touch official completion.
import {
  CARDS_FOR_STAR,
  FOUNDRY_MAX,
  FOUNDRY_POINTS as P,
  PAY,
  beats,
  cards,
  signs,
  type SignId,
  type SpecimenId,
} from '../../content/exp2Foundry'

export const FOUNDRY_STEPS = ['clean', 'load', 'predict', 'watch', 'rank', 'hidden', 'story', 'cards', 'ask', 'paid'] as const
export type FoundryStep = (typeof FOUNDRY_STEPS)[number]
export const SPECIMENS: readonly SpecimenId[] = ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn']
export const PREDICTIONS = ['deposit', 'slow', 'nothing'] as const
export type PredictionId = (typeof PREDICTIONS)[number]
export const FOUNDRY_LOG_MAX = 300
const LOGS = ['tubes', 'rank'] as const
export type LogId = (typeof LOGS)[number]
const LOG_START = 'Foundry log. '

export interface FoundryState {
  step: FoundryStep
  /** Tube → the metal in it. */
  tubes: (SpecimenId | null)[]
  /** Tube → expected change. */
  predicted: (PredictionId | null)[]
  /** The timer has been run. */
  ran: boolean
  /** Tube → signs ticked; an empty list means "could not tell", null not recorded yet. */
  notes: (SignId[] | null)[]
  log: Partial<Record<LogId, string>>
  ranking: (SpecimenId | null)[]
  /** Full orders the learner checked, oldest first. */
  rankTries: SpecimenId[][]
  hiddenTries: number
  hiddenFound: boolean
  beat: number
  card: number
  cardFirst: boolean[]
  question: number
  firstTry: boolean[]
  /** The question or card on screen has already been missed. */
  missed: boolean
}

export interface FoundryBest {
  points: number
  stars: number
}
export interface FoundryRecord {
  version: 1
  current: FoundryState
  best: FoundryBest | null
}

const six = <T,>(v: T): T[] => Array.from({ length: 6 }, () => v)
export const newFoundry = (): FoundryState => ({
  step: 'clean',
  tubes: six(null),
  predicted: six(null),
  ran: false,
  notes: six(null),
  log: {},
  ranking: six(null),
  rankTries: [],
  hiddenTries: 0,
  hiddenFound: false,
  beat: 0,
  card: 0,
  cardFirst: [],
  question: 0,
  firstTry: [],
  missed: false,
})

/** The learner's evidence cannot separate tin and lead, so they share a place. */
const place = (m: SpecimenId | null) => (m === 'Pb' ? 'Sn' : m)
const ORDER: readonly SpecimenId[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']
export const rankedRight = (order: readonly (SpecimenId | null)[]): number => order.filter((m, i) => m !== null && place(m) === place(ORDER[i]!)).length

/** Puts a metal in a place; anything already there goes back to be ranked. */
export const placeMetal = <T,>(slots: readonly (T | null)[], item: T, at: number): (T | null)[] => slots.map((m, i) => (i === at ? item : m === item ? null : m))

/** What each metal turns out to do, in the lab's own three prediction groups. */
const OUTCOME: Readonly<Record<SpecimenId, PredictionId>> = { Mg: 'deposit', Al: 'deposit', Zn: 'deposit', Fe: 'deposit', Sn: 'slow', Pb: 'nothing' }

const at = (step: FoundryStep) => FOUNDRY_STEPS.indexOf(step)
export const reached = (v: FoundryState, step: FoundryStep) => at(v.step) >= at(step)
export function foundryPoints(v: FoundryState): number {
  let p = 0
  // Predictions pay out only once every tube has been recorded.
  if (v.notes.every((n) => n !== null)) p += v.tubes.filter((m, i) => m !== null && OUTCOME[m] === v.predicted[i]).length * P.prediction
  if (reached(v, 'hidden')) p += v.rankTries.length <= 1 ? P.rankFirst : P.rankLater
  if (v.hiddenFound && v.hiddenTries === 0) p += P.hiddenFirst
  p += v.cardFirst.filter(Boolean).length * P.cardFirst
  p += v.firstTry.filter(Boolean).length * P.questionFirst
  return p
}

const cardsRight = (v: FoundryState) => v.cardFirst.filter(Boolean).length

export function foundryStars(v: FoundryState): { finish: boolean; rank: boolean; cards: boolean; count: number } {
  const finish = v.step === 'paid'
  const rank = reached(v, 'hidden') && v.rankTries.length === 1
  const right = cardsRight(v) >= CARDS_FOR_STAR
  return { finish, rank, cards: right, count: Number(finish) + Number(rank) + Number(right) }
}

/** The pay slip, once the report is in. */
export function payOf(v: FoundryState): { tests: number; rank: number; hidden: number; cards: number; total: number } {
  if (v.step !== 'paid') return { tests: 0, rank: 0, hidden: 0, cards: 0, total: 0 }
  const right = cardsRight(v)
  const slip = {
    tests: PAY.tests,
    rank: v.rankTries.length === 1 ? PAY.rankFirst : PAY.rankLater,
    hidden: v.hiddenTries === 0 ? PAY.hiddenFirst : PAY.hiddenLater,
    cards: right * PAY.cardFirst + (cards.length - right) * PAY.cardLater,
  }
  return { ...slip, total: slip.tests + slip.rank + slip.hidden + slip.cards }
}

export function betterFoundry(best: FoundryBest | null, v: FoundryState): FoundryBest {
  const now = { points: foundryPoints(v), stars: foundryStars(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

/** The log as the lab reflection. Words written in the earlier lab bench stay in front. */
export function foundryReflection(v: FoundryState, names: Readonly<Record<string, string>>, before: string): string {
  const entries = LOGS.flatMap((id) => (v.log[id]?.trim() ? [`${names[id]}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, max: number): v is boolean[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'boolean')
const isMetal = (m: unknown): m is SpecimenId => SPECIMENS.includes(m as SpecimenId)
const isSlots = (v: unknown): v is (SpecimenId | null)[] => {
  if (!Array.isArray(v) || v.length !== 6 || !v.every((m) => m === null || isMetal(m))) return false
  const held = v.filter((m) => m !== null)
  return new Set(held).size === held.length
}
const isFull = (v: readonly unknown[]) => v.every((x) => x !== null)

/** A stored record, or null when anything about it is not what this version writes. */
export function validFoundryRecord(value: unknown, questions: number): FoundryRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<FoundryRecord>
  const v = r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  const ok =
    FOUNDRY_STEPS.includes(v.step) &&
    isSlots(v.tubes) && isSlots(v.ranking) &&
    Array.isArray(v.predicted) && v.predicted.length === 6 && v.predicted.every((p) => p === null || PREDICTIONS.includes(p)) &&
    typeof v.ran === 'boolean' &&
    Array.isArray(v.notes) && v.notes.length === 6 &&
    v.notes.every((n) => n === null || (Array.isArray(n) && new Set(n).size === n.length && n.every((s) => signs.some((x) => x.id === s)))) &&
    typeof v.log === 'object' && v.log !== null &&
    Object.entries(v.log).every(([id, x]) => LOGS.includes(id as LogId) && typeof x === 'string' && x.length <= FOUNDRY_LOG_MAX) &&
    Array.isArray(v.rankTries) && v.rankTries.length <= 200 && v.rankTries.every((o) => isSlots(o) && isFull(o)) &&
    isCount(v.hiddenTries, 9999) && typeof v.hiddenFound === 'boolean' &&
    isCount(v.beat, beats.length - 1) && isCount(v.card, cards.length) && isFlags(v.cardFirst, cards.length) &&
    isCount(v.question, questions) && isFlags(v.firstTry, questions) && typeof v.missed === 'boolean' &&
    // A later step must have what the earlier ones give it.
    (!reached(v, 'predict') || isFull(v.tubes)) &&
    (!reached(v, 'watch') || isFull(v.predicted)) &&
    (!reached(v, 'rank') || (v.ran && isFull(v.notes))) &&
    (!reached(v, 'hidden') || rankedRight(v.rankTries.at(-1) ?? []) === 6) &&
    (!reached(v, 'story') || v.hiddenFound) &&
    (!reached(v, 'ask') || v.card === cards.length) &&
    (v.step !== 'paid' || (v.question === questions && v.cardFirst.length === cards.length))
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, FOUNDRY_MAX) && isCount(best.stars, 3))
  return ok && bestOk ? { version: 1, current: v, best: best ?? null } : null
}
