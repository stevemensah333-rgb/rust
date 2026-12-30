// Pure rules for the Experiment 1 voyage: what has happened, what it earned,
// and whether a stored record can be trusted. No React, DOM or chemistry.
// Rewards never touch official completion, which stays with evaluateCompletion.
import {
  CORRECT_THREAT,
  GAME_BUDGET,
  HARBOUR_RESERVE,
  HULL_FLOOR,
  HULL_LOSS,
  HULL_START,
  POINTS,
  crew,
  fixes,
  threats,
  type CrewId,
  type FixId,
} from '../../content/exp1Voyage'

export type VoyageStep = 'crew' | 'pour' | 'predict' | 'watch' | 'captain' | 'threat' | 'fix' | 'dock'
export const VOYAGE_STEPS: readonly VoyageStep[] = ['crew', 'pour', 'predict', 'watch', 'captain', 'threat', 'fix', 'dock']

export interface VoyageState {
  step: VoyageStep
  met: CrewId[]
  poured: boolean[]
  /** Index of the predicted cup. */
  predicted: number | null
  look: number
  reached: number
  /** Look id → a note per cup; '' means "could not tell", null not logged yet. */
  notes: Record<string, (string | null)[]>
  spotTries: number
  spotted: boolean
  question: number
  /** Right first time, per Captain question. */
  firstTry: boolean[]
  /** The current question has already been missed. */
  missed: boolean
  /** Wrong answers anywhere in the voyage. */
  mistakes: number
  threatTries: number
  threatNamed: boolean
  fix: FixId | null
  /** Protections already watched in the close-up. */
  tested: FixId[]
  /** Look id → the learner's own words. */
  log: Record<string, string>
}

export const LOG_MAX = 220
const LOG_START = 'Ship’s log. '

export interface VoyageBest {
  points: number
  stars: number
}

export interface VoyageRecord {
  version: 1
  current: VoyageState
  best: VoyageBest | null
  /** The protection that last reached harbour. Kept when a new game starts; read by the town and one achievement. */
  plan: FixId | null
}

export const newVoyage = (): VoyageState => ({
  step: 'crew',
  met: [],
  poured: [false, false, false, false],
  predicted: null,
  look: 0,
  reached: 0,
  notes: {},
  spotTries: 0,
  spotted: false,
  question: 0,
  firstTry: [],
  missed: false,
  mistakes: 0,
  threatTries: 0,
  threatNamed: false,
  fix: null,
  tested: [],
  log: {},
})

const MOST_CHANGED_CUP = 3

export const budgetLeft = (v: VoyageState): number => GAME_BUDGET - (fixes.find((f) => f.id === v.fix)?.price ?? 0)
export const keepsReserve = (v: VoyageState): boolean => v.fix !== null && budgetLeft(v) >= HARBOUR_RESERVE
export const hullOf = (v: VoyageState): number => Math.max(HULL_FLOOR, HULL_START - v.mistakes * HULL_LOSS)

const indexOf = (step: VoyageStep) => VOYAGE_STEPS.indexOf(step)

export function pointsOf(v: VoyageState): number {
  let p = 0
  // The prediction pays out only once the learner has seen the evidence.
  if (v.spotted && v.predicted === MOST_CHANGED_CUP) p += POINTS.prediction
  if (v.spotted && v.spotTries === 0) p += POINTS.spotFirst
  p += v.firstTry.filter(Boolean).length * POINTS.questionFirst
  if (v.threatNamed) p += v.threatTries === 0 ? POINTS.threatFirst : POINTS.threatLater
  if (v.step === 'dock' && keepsReserve(v)) p += POINTS.protection
  return p
}

export function starsOf(v: VoyageState): { finish: boolean; threat: boolean; budget: boolean; count: number } {
  const finish = v.step === 'dock'
  const threat = v.threatNamed && v.threatTries === 0
  const budget = finish && keepsReserve(v)
  return { finish, threat, budget, count: Number(finish) + Number(threat) + Number(budget) }
}

export const isRightThreat = (id: string) => id === CORRECT_THREAT && threats.some((t) => t.id === id)

export function betterOf(best: VoyageBest | null, v: VoyageState): VoyageBest {
  const now = { points: pointsOf(v), stars: starsOf(v).count }
  return best ? { points: Math.max(best.points, now.points), stars: Math.max(best.stars, now.stars) } : now
}

export const hasLog = (v: VoyageState): boolean => Object.values(v.log).some((x) => x.trim() !== '')

/** The log as one reflection for the notebook and teacher results. Words written in the earlier lab bench are kept in front. */
export function reflectionOf(v: VoyageState, lookIds: readonly string[], names: Readonly<Record<string, string>>, before: string): string {
  const entries = lookIds.flatMap((id) => (v.log[id]?.trim() ? [`${names[id] ?? id}: ${v.log[id]!.trim()}`] : []))
  if (entries.length === 0) return before
  const cut = before.indexOf(LOG_START)
  const own = (cut >= 0 ? before.slice(0, cut) : before).trim()
  return `${own ? `${own} ` : ''}${LOG_START}${entries.join(' | ')}`.slice(0, 1000)
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const isFlags = (v: unknown, max: number): v is boolean[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'boolean')

/** A stored record, or null when anything about it is not what this version writes. */
export function validVoyageRecord(value: unknown, lookIds: readonly string[], questions: number): VoyageRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Partial<VoyageRecord>
  // Records from before the ship's log and the hull close-up lack these two.
  let v = r.current && typeof r.current === 'object' ? { ...r.current, tested: r.current.tested ?? [], log: r.current.log ?? {} } : r.current
  if (r.version !== 1 || typeof v !== 'object' || v === null) return null
  // Saves from before the 15–20-minute note go back to that look, so the note can be written.
  if (v.step !== 'dock' && v.reached >= 2 && v.spotted && lookIds[2] !== undefined && !v.notes?.[lookIds[2]]) {
    const { met, poured, predicted, notes, log } = v
    v = { ...newVoyage(), met, poured, predicted, notes, log, step: 'watch', look: 2, reached: 2 }
  }
  const crewIds = crew.map((c) => c.id)
  const ok =
    VOYAGE_STEPS.includes(v.step) &&
    Array.isArray(v.met) && v.met.every((m) => crewIds.includes(m)) && new Set(v.met).size === v.met.length &&
    isFlags(v.poured, 4) && v.poured.length === 4 &&
    (v.predicted === null || isCount(v.predicted, 3)) &&
    isCount(v.look, lookIds.length - 1) && isCount(v.reached, lookIds.length - 1) && v.look <= v.reached &&
    typeof v.notes === 'object' && v.notes !== null &&
    Object.entries(v.notes).every(([id, row]) => lookIds.includes(id) && Array.isArray(row) && row.length === 4 && row.every((n) => n === null || (typeof n === 'string' && n.length <= 200))) &&
    isCount(v.spotTries, 9999) && typeof v.spotted === 'boolean' &&
    isCount(v.question, questions) && isFlags(v.firstTry, questions) && typeof v.missed === 'boolean' &&
    isCount(v.mistakes, 9999) && isCount(v.threatTries, 9999) && typeof v.threatNamed === 'boolean' &&
    (v.fix === null || fixes.some((f) => f.id === v.fix)) &&
    Array.isArray(v.tested) && new Set(v.tested).size === v.tested.length && v.tested.every((x) => fixes.some((f) => f.id === x)) &&
    typeof v.log === 'object' && v.log !== null && Object.entries(v.log).every(([id, x]) => lookIds.includes(id) && typeof x === 'string' && x.length <= LOG_MAX) &&
    // A later step must have what the earlier ones give it.
    (indexOf(v.step) < 1 || v.met.length === 4) &&
    (indexOf(v.step) < 2 || v.poured.every(Boolean)) &&
    (indexOf(v.step) < 3 || v.predicted !== null) &&
    (indexOf(v.step) < 4 || v.spotted) &&
    (indexOf(v.step) < 5 || v.question === questions) &&
    (indexOf(v.step) < 6 || v.threatNamed) &&
    (v.step !== 'dock' || v.fix !== null)
  const best = r.best
  const bestOk = best === null || (typeof best === 'object' && best !== undefined && isCount(best.points, 550) && isCount(best.stars, 3))
  const plan = r.plan ?? (v.step === 'dock' ? v.fix : null)
  const planOk = plan === null || fixes.some((f) => f.id === plan)
  return ok && bestOk && planOk ? { version: 1, current: v, best: best ?? null, plan } : null
}
