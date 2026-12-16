// Save and resume for a mission. Plain TypeScript; only talks to the data layer.
import type { Mission } from '../content/types'
import { db, type RustCoastDb } from '../data/db'
import { putRecord } from '../data/records'
import { SCHEMA_VERSION } from '../data/schema'
import { initialState, type MissionState, type Step } from './flow'

export const CHECKPOINT_VERSION = 1

export interface MissionCheckpoint {
  version: 1
  state: MissionState
}

const STEPS: readonly Step[] = [
  'brief', 'tutorial', 'setup', 'predict', 'run', 'observe', 'dive', 'explain', 'fix', 'outcome', 'payoff',
]
/** Steps that show the experiment, so there must be a pair on the bench. */
const NEEDS_PAIR: readonly Step[] = ['predict', 'run', 'observe', 'dive', 'explain']
const METALS: readonly string[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const ANODE_METALS: readonly string[] = ['Mg', 'Zn', 'Al']

/** Animation steps are not saved: a dive resumes as the observe step it came from. */
export function toCheckpoint(s: MissionState): MissionCheckpoint {
  return { version: CHECKPOINT_VERSION, state: { ...s, step: s.step === 'dive' ? 'observe' : s.step } }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isMetal = (v: unknown) => typeof v === 'string' && METALS.includes(v)
const nullOr = (v: unknown, ok: (x: unknown) => boolean) => v === null || ok(v)

function validOutcome(o: unknown): boolean {
  return (
    isObj(o) &&
    isNum(o.lossUm) && isNum(o.level) && typeof o.survives === 'boolean' &&
    nullOr(o.failedAtYears, isNum) && isNum(o.cost) && typeof o.withinBudget === 'boolean' &&
    // Saved before anode life was part of the result: treat as not recorded.
    (o.anodesRanOutAtYears === undefined || nullOr(o.anodesRanOutAtYears, isNum))
  )
}

function validFix(f: unknown): boolean {
  if (!isObj(f) || typeof f.paint !== 'boolean') return false
  const a = f.anodes
  return a === null || (isObj(a) && typeof a.metal === 'string' && ANODE_METALS.includes(a.metal) && isNum(a.count))
}

/** Returns the saved state, or null when the checkpoint is missing, from another version or malformed. */
export function fromCheckpoint(raw: unknown, mission: Mission): MissionState | null {
  if (!isObj(raw) || raw.version !== CHECKPOINT_VERSION || !isObj(raw.state)) return null
  const s = raw.state
  const ok =
    s.missionId === mission.id &&
    typeof s.step === 'string' && (STEPS as readonly string[]).includes(s.step) &&
    typeof s.tutorialDone === 'boolean' &&
    nullOr(s.pair, (p) => Array.isArray(p) && p.length === 2 && p.every(isMetal)) &&
    nullOr(s.prediction, isMetal) &&
    nullOr(s.predictionGrade, (g) => g === 'right' || g === 'wrong' || g === 'ungraded') &&
    isNum(s.dialYears) &&
    isNum(s.explainIndex) &&
    Array.isArray(s.explainFirstTry) && s.explainFirstTry.every((b) => typeof b === 'boolean') &&
    typeof s.explainDone === 'boolean' &&
    nullOr(s.hint, (h) => typeof h === 'string') &&
    validFix(s.fix) &&
    nullOr(s.outcome, validOutcome) &&
    Array.isArray(s.predictions) &&
    s.predictions.every((p) => isObj(p) && typeof p.questionId === 'string' && typeof p.correct === 'boolean')
  if (!ok) return null
  // Every field was checked above, so the shape is a MissionState. Now check that the fields agree.
  const state = s as unknown as MissionState
  const questions = mission.explainQuestionIds.length
  if (state.explainFirstTry.length !== questions) return null
  if (!Number.isInteger(state.explainIndex) || state.explainIndex < 0 || state.explainIndex >= Math.max(1, questions)) return null
  if ((state.step === 'outcome' || state.step === 'payoff') && state.outcome === null) return null
  // The payoff is only reached by a fix that held.
  if (state.step === 'payoff' && !state.outcome?.survives) return null
  if (NEEDS_PAIR.includes(state.step) && state.pair === null) return null
  if (state.outcome && state.outcome.anodesRanOutAtYears === undefined) {
    return { ...state, outcome: { ...state.outcome, anodesRanOutAtYears: null } }
  }
  return state
}

const progressId = (profileId: string, missionId: string) => `${profileId}:${missionId}`
const tutorialKey = (profileId: string) => `tutorialDone:${profileId}`

export async function isTutorialDone(profileId: string, database: RustCoastDb = db): Promise<boolean> {
  return (await database.meta.get(tutorialKey(profileId)))?.value === true
}

export async function markTutorialDone(profileId: string, database: RustCoastDb = db): Promise<void> {
  await database.meta.put({ key: tutorialKey(profileId), value: true, schemaVersion: SCHEMA_VERSION })
}

export async function loadMission(
  profileId: string,
  mission: Mission,
  database: RustCoastDb = db,
): Promise<{ state: MissionState; damaged: boolean }> {
  const tutorialDone = await isTutorialDone(profileId, database)
  const record = await database.progress.get(progressId(profileId, mission.id))
  if (!record || record.checkpoint === null || record.checkpoint === undefined) {
    return { state: initialState(mission, tutorialDone), damaged: false }
  }
  const saved = fromCheckpoint(record.checkpoint, mission)
  if (!saved) return { state: initialState(mission, tutorialDone), damaged: true }
  return { state: { ...saved, tutorialDone: saved.tutorialDone || tutorialDone }, damaged: false }
}

// Saves to one record run one after another: each reads what the last one wrote, so a quick
// save straight after the payoff can't overwrite "solved" with an older read.
const saveQueue = new Map<string, Promise<void>>()

export function saveMission(
  profileId: string,
  s: MissionState,
  stars: 0 | 1 | 2 | 3,
  database: RustCoastDb = db,
): Promise<void> {
  const id = progressId(profileId, s.missionId)
  const previous = saveQueue.get(id) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(() => writeMission(id, profileId, s, stars, database))
  saveQueue.set(id, run)
  void run.finally(() => {
    if (saveQueue.get(id) === run) saveQueue.delete(id)
  }).catch(() => undefined)
  return run
}

async function writeMission(
  id: string,
  profileId: string,
  s: MissionState,
  stars: 0 | 1 | 2 | 3,
  database: RustCoastDb,
): Promise<void> {
  const existing = await database.progress.get(id)
  const solved = s.step === 'payoff' || existing?.status === 'solved'
  await putRecord(
    'progress',
    {
      id,
      profileId,
      missionId: s.missionId,
      status: solved ? 'solved' : s.step === 'brief' ? 'not-started' : 'in-progress',
      // Stars belong to a solved mission: an unsolved one never shows any, whatever the last run scored.
      stars: (solved ? Math.max(existing?.stars ?? 0, stars) : (existing?.stars ?? 0)) as 0 | 1 | 2 | 3,
      checkpoint: toCheckpoint(s),
      predictions: s.predictions,
      updatedAt: Date.now(),
    },
    database,
  )
}
