// Pure rules for the Experiment 3 electrical bay game: what has happened, what
// it earned, and whether a stored record can be trusted. No React, DOM or
// chemistry. Rewards never touch official completion.
import {
  BAY_MAX,
  BAY_PAY,
  BAY_POINTS as P,
  CASES_FOR_STAR,
  cases,
  introBeats,
  sampleNames,
  seriesSteps,
  type RankedId,
  type SampleId,
} from '../../content/exp3Bay'

export const BAY_STEPS = ['meet', 'roll', 'predict', 'test', 'rank', 'series', 'cases', 'ask', 'paid'] as const
export type BayStep = (typeof BAY_STEPS)[number]
/** Tray order: alphabetical, then the two comparisons, so it never hints at the ranking. */
export const SAMPLES: readonly SampleId[] = ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn', 'Cu', 'glass']
export const RANKED: readonly RankedId[] = ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn']
export const BAY_LOG_MAX = 300
const LOGS = ['tests', 'rank'] as const
export type BayLogId = (typeof LOGS)[number]
const LOG_START = 'Bay log. '

export interface BayState {
  step: BayStep
  /** 0 is Kwesi's welcome; the introductions follow. */
  beat: number
  rolled: boolean
  /** Which strip the learner expects to be the anode in every pair. */
  anode: 'sample' | 'copper' | null
  /** The metal expected to give the biggest voltage. */
  top: RankedId | null
  /** Red lead on the test strip, so readings come out negative. */
  reversed: boolean
  strip: SampleId | null
  /** Strips recorded, in the learner's own order. */
  recorded: SampleId[]
  /** Of those, the ones recorded with the leads the wrong way round (only a zero or no reading can be). */
  flipped: SampleId[]
  log: Partial<Record<BayLogId, string>>
  ranking: (RankedId | null)[]
  /** Full orders the learner checked, oldest first. */
  rankTries: RankedId[][]
  series: number
  seriesFirst: boolean[]
  caseAt: number
  caseFirst: boolean[]
  question: number
  firstTry: boolean[]
  /** The question on screen has already been missed. */
  missed: boolean
}

export interface BayBest {
  points: number
  stars: number
}
export interface BayRecord {
  version: 1
  current: BayState
  best: BayBest | null
}

export const newBay = (): BayState => ({
  step: 'meet',
  beat: 0,
  rolled: false,
  anode: null,
  top: null,
  // The first reading comes out negative on purpose: spotting it is part of the lab.
  reversed: true,
  strip: null,
  recorded: [],
  flipped: [],
  log: {},
  ranking: Array.from({ length: 6 }, () => null),
  rankTries: [],
  series: 0,
  seriesFirst: [],
  caseAt: 0,
  caseFirst: [],
  question: 0,
  firstTry: [],
  missed: false,
})

const ORDER: readonly RankedId[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']
export const voltsRight = (order: readonly (RankedId | null)[]): number => order.filter((m, i) => m === ORDER[i]).length

const at = (step: BayStep) => BAY_STEPS.indexOf(step)
export const bayReached = (v: BayState, step: BayStep) => at(v.step) >= at(step)
const count = (v: readonly boolean[]) => v.filter(Boolean).length
/** Oranges wired so far, and whether the beacon is connected the right way round. */
export const orangesOf = (v: BayState): number => (v.series === 0 ? 1 : seriesSteps[v.series - 1]!.oranges)
export const beaconLit = (v: BayState): boolean => v.series > seriesSteps.findIndex((s) => s.kind === 'connect')

export function bayPoints(v: BayState): number {
  let p = 0
  // Predictions pay out only once every strip has been recorded.
  if (v.recorded.length === SAMPLES.length) p += (v.anode === 'sample' ? P.anode : 0) + (v.top === ORDER[0] ? P.top : 0)
  if (bayReached(v, 'series')) p += v.rankTries.length <= 1 ? P.rankFirst : P.rankLater
  p += v.seriesFirst.reduce((sum, ok, i) => sum + (ok ? (seriesSteps[i]!.kind === 'connect' ? P.beaconFirst : P.seriesFirst) : 0), 0)
  p += count(v.caseFirst) * P.caseFirst
  p += count(v.firstTry) * P.questionFirst
  return p
}

export function bayStars(v: BayState): { finish: boolean; rank: boolean; cases: boolean; count: number } {
  const finish = v.step === 'paid'
  const rank = bayReached(v, 'series') && v.rankTries.length === 1
  const solved = count(v.caseFirst) >= CASES_FOR_STAR
  return { finish, rank, cases: solved, count: Number(finish) + Number(rank) + Number(solved) }
}

/** The pay slip, once the report is in. */
export function bayPay(v: BayState): { tests: number; rank: number; beacon: number; cases: number; total: number } {
  if (v.step !== 'paid') return { tests: 0, rank: 0, beacon: 0, cases: 0, total: 0 }
  const each = (list: readonly boolean[], first: number, later: number) => list.reduce((sum, ok) => sum + (ok ? first : later), 0)
  const slip = {
    tests: BAY_PAY.tests,
    rank: v.rankTries.length === 1 ? BAY_PAY.rankFirst : BAY_PAY.rankLater,
    beacon: each(v.seriesFirst, BAY_PAY.beaconFirst, BAY_PAY.beaconLater),
    cases: each(v.caseFirst, BAY_PAY.caseFirst, BAY_PAY.caseLater),
  }
  return { ...slip, total: slip.tests + slip.rank + slip.beacon + slip.cases }
}

export function betterBay(best: BayBest | null, v: BayState): BayBest {
  const now = { points: bayPoints(v), stars: bayStars(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

/** The log as the lab reflection. Words written in the earlier lab bench stay in front. */
export function bayReflection(v: BayState, names: Readonly<Record<string, string>>, before: string): string {
  const entries = LOGS.flatMap((id) => (v.log[id]?.trim() ? [`${names[id]}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, length: number): v is boolean[] => Array.isArray(v) && v.length === length && v.every((x) => typeof x === 'boolean')
const isSample = (m: unknown): m is SampleId => typeof m === 'string' && Object.hasOwn(sampleNames, m)
const isSlots = (v: unknown): v is (RankedId | null)[] => {
  if (!Array.isArray(v) || v.length !== 6 || !v.every((m) => m === null || RANKED.includes(m as RankedId))) return false
  const held = v.filter((m) => m !== null)
  return new Set(held).size === held.length
}

/** A stored record, or null when anything about it is not what this version writes. */
export function validBayRecord(value: unknown, questions: number): BayRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<BayRecord>
  const v = r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  const ok =
    BAY_STEPS.includes(v.step) &&
    isCount(v.beat, introBeats.length) &&
    typeof v.rolled === 'boolean' && typeof v.reversed === 'boolean' && typeof v.missed === 'boolean' &&
    (v.anode === null || v.anode === 'sample' || v.anode === 'copper') &&
    (v.top === null || RANKED.includes(v.top)) &&
    (v.strip === null || isSample(v.strip)) &&
    Array.isArray(v.recorded) && v.recorded.every(isSample) && new Set(v.recorded).size === v.recorded.length &&
    Array.isArray(v.flipped) && v.flipped.length <= 2 && v.flipped.every((m) => (m === 'Cu' || m === 'glass') && v.recorded.includes(m)) &&
    typeof v.log === 'object' && v.log !== null &&
    Object.entries(v.log).every(([id, x]) => LOGS.includes(id as BayLogId) && typeof x === 'string' && x.length <= BAY_LOG_MAX) &&
    isSlots(v.ranking) &&
    Array.isArray(v.rankTries) && v.rankTries.length <= 200 && v.rankTries.every((o) => isSlots(o) && o.every((m) => m !== null)) &&
    isCount(v.series, seriesSteps.length) && isFlags(v.seriesFirst, v.series) &&
    isCount(v.caseAt, cases.length) && isFlags(v.caseFirst, v.caseAt) &&
    isCount(v.question, questions) && isFlags(v.firstTry, v.question) &&
    // A later step must have what the earlier ones give it.
    (!bayReached(v, 'predict') || v.rolled) &&
    (!bayReached(v, 'test') || (v.anode !== null && v.top !== null)) &&
    (!bayReached(v, 'rank') || v.recorded.length === SAMPLES.length) &&
    (!bayReached(v, 'series') || voltsRight(v.rankTries.at(-1) ?? []) === 6) &&
    (!bayReached(v, 'cases') || v.series === seriesSteps.length) &&
    (!bayReached(v, 'ask') || v.caseAt === cases.length) &&
    (v.step !== 'paid' || v.question === questions)
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, BAY_MAX) && isCount(best.stars, 3))
  return ok && bestOk ? { version: 1, current: v, best: best ?? null } : null
}
