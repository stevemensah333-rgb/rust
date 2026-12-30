import type { ClassRecord, Profile } from '../data/schema'
import { db, type RustCoastDb } from '../data/db'
import { putRecord } from '../data/records'
import { SCHEMA_VERSION } from '../data/schema'
import {
  createResultText,
  isResultData,
  resultDataFrom,
  type ClassPackData,
  type ResultData,
} from './contracts'

export type ClassPackImportResult = 'added' | 'alreadyPresent' | 'updated' | 'conflict' | 'older'
export type ResultImportResult = 'added' | 'duplicate' | 'unknownClass' | 'nicknameMismatch' | 'unassignedExperiment'

/** What a class pack would change on this device, worked out before anything is saved. */
export interface ClassPackChange {
  result: ClassPackImportResult
  labsAdded: string[]
  labsRemoved: string[]
  namesAdded: string[]
  /** The new hint setting, or null when it stays the same. */
  hints: boolean | null
}

/**
 * Compares a pack with the class already on this device. The same class (id,
 * name and creation time) may bring new assignments, hints or students. The
 * teacher page only ever adds names, so a pack without a name this device
 * already has is an older file and is refused.
 */
export function classPackChange(existing: ClassRecord | undefined, data: ClassPackData): ClassPackChange {
  const none = { labsAdded: [], labsRemoved: [], namesAdded: [], hints: null }
  if (!existing) return { result: 'added', ...none }
  if (existing.name !== data.name || existing.createdAt !== data.createdAt) return { result: 'conflict', ...none }
  if (existing.nicknames.some((n) => !data.nicknames.includes(n))) return { result: 'older', ...none }
  const change = {
    labsAdded: data.experimentIds.filter((id) => !existing.experimentIds.includes(id)),
    labsRemoved: existing.experimentIds.filter((id) => !data.experimentIds.includes(id)),
    namesAdded: data.nicknames.filter((n) => !existing.nicknames.includes(n)),
    hints: existing.hintsEnabled === data.hintsEnabled ? null : data.hintsEnabled,
  }
  const changed = change.labsAdded.length + change.labsRemoved.length + change.namesAdded.length > 0 || change.hints !== null
  return { result: changed ? 'updated' : 'alreadyPresent', ...change }
}

export async function importClassPack(data: ClassPackData, database: RustCoastDb = db): Promise<ClassPackImportResult> {
  const existing = await database.classes.get(data.id)
  const { result } = classPackChange(existing, data)
  // Only the class record changes: students' own work on this device is never touched.
  if (result === 'added' || result === 'updated') await putRecord('classes', data, database)
  return result
}

export async function importResultData(data: ResultData, database: RustCoastDb = db): Promise<ResultImportResult> {
  if (!isResultData(data)) return 'unassignedExperiment'
  return database.transaction('rw', [database.classes, database.results], async () => {
    const classroom = await database.classes.get(data.classId)
    if (!classroom) return 'unknownClass'
    if (!classroom.nicknames.includes(data.nickname)) return 'nicknameMismatch'
    if (data.experiments.some((e) => !classroom.experimentIds.includes(e.experimentId))) return 'unassignedExperiment'
    if (await database.results.get(data.resultId)) return 'duplicate'
    await putRecord(
      'results',
      {
        id: data.resultId,
        classId: data.classId,
        nickname: data.nickname,
        importedAt: Date.now(),
        payload: data,
      },
      database,
    )
    return 'added'
  })
}

/** A stable local profile id keeps the same nickname's class progress separate from Explore. */
export function classProfileId(classId: string, nickname: string): string {
  return `student:${encodeURIComponent(classId)}:${encodeURIComponent(nickname.trim().toLowerCase())}`
}

export async function createClassProfile(args: {
  classroom: ClassRecord
  nickname: string
  copyExploreProgress: boolean
  database?: RustCoastDb
}): Promise<Profile> {
  const database = args.database ?? db
  const id = classProfileId(args.classroom.id, args.nickname)
  const existing = await database.profiles.get(id)
  if (existing) return existing
  const profile = {
    id,
    nickname: args.nickname,
    classId: args.classroom.id,
    createdAt: Date.now(),
  }
  await putRecord('profiles', profile, database)
  if (args.copyExploreProgress) {
    // Carries the learner's own Explore lab sessions for assigned labs into
    // the class profile, re-validated by the same reader the lab uses.
    for (const experimentId of args.classroom.experimentIds) {
      const def = experimentDefs.find((d) => d.experimentId === experimentId)
      if (!def) continue
      const row = await database.meta.get(experimentSessionKey(EXPLORE_PROFILE_ID, experimentId))
      if (!row || fromSessionCheckpoint(row.value, def) === null) continue
      await database.meta.put({ key: experimentSessionKey(id, experimentId), value: row.value, schemaVersion: SCHEMA_VERSION })
    }
  }
  return (await database.profiles.get(id))!
}

import { experimentDefs } from '../content/experimentDefs'
import { loadExperimentSession } from '../data/experimentSessions'
import { evaluateCompletion } from '../sim/completion'
import { completionSummary, fromSessionCheckpoint } from '../sim/experiment'
import { experimentSessionKey } from '../data/sessionKey'
import { EXPLORE_PROFILE_ID } from '../data/records'
import type { ExperimentResult } from './contracts'

/** Builds the teacher-facing experiment records from the learner's saved lab
 * sessions: only experiments with any evidence are included, and lab
 * completion is reported as lab completion (never as a school grade). */
async function experimentResultsForProfile(profileId: string, database: RustCoastDb): Promise<ExperimentResult[]> {
  const results: ExperimentResult[] = []
  for (const def of experimentDefs) {
    const { state } = await loadExperimentSession(profileId, def, database)
    // Official completion comes from the canonical validator (C04), the same
    // rule the lab, town and notebook use.
    const evaluation = evaluateCompletion(def, state)
    const summary = completionSummary(def, state)
    const reflection = state.reflection.trim()
    const hasEvidence = evaluation.status !== 'not-started' || reflection !== ''
    if (!hasEvidence) continue
    const firstPrediction = state.predictionHistory[0]
    const required = evaluation.requirements.filter((r) => !r.optional).length
    const firstTryMisses = def.explanation
      .filter((_item, i) => state.explainFirstTry[i] === false)
      .map((item) => item.id)
    results.push({
      experimentId: def.experimentId,
      completed: summary !== null,
      ...(evaluation.status === 'mastered' ? { mastered: true } : {}),
      // The first graded prediction is evidence whether or not the lab is complete.
      predictionGrade: firstPrediction ? (firstPrediction.grade === 'right' ? 'correct' : firstPrediction.grade === 'wrong' ? 'incorrect' : 'ungraded') : null,
      explanationAttempts: state.explainAttempts.length,
      ...(summary ? { explanationFirstTryAll: summary.explanationFirstTryAll } : {}),
      ...(reflection ? { reflection } : {}),
      ...(firstPrediction ? { predictionChoice: firstPrediction.choiceId } : {}),
      ...(firstTryMisses.length > 0 ? { firstTryMisses } : {}),
      evidence: { met: required - evaluation.missing.length, required },
    })
  }
  return results
}

export async function buildStudentResultText(profileId: string, database: RustCoastDb = db, now = Date.now()): Promise<string> {
  const profile = await database.profiles.get(profileId)
  if (!profile?.classId) throw new Error('studentProfileMissing')
  const classroom = await database.classes.get(profile.classId)
  if (!classroom || !classroom.nicknames.includes(profile.nickname)) throw new Error('studentClassMissing')
  const data = resultDataFrom({
    resultId: createResultId(now),
    classId: classroom.id,
    nickname: profile.nickname,
    exportedAt: now,
    experimentIds: classroom.experimentIds,
    experiments: await experimentResultsForProfile(profileId, database),
  })
  return createResultText(data)
}

export function createLocalClassId(now = Date.now(), random = Math.random()): string {
  return `class-${now.toString(36)}-${random.toString(36).slice(2, 10)}`
}

function createResultId(now: number): string {
  const randomUUID = globalThis.crypto?.randomUUID
  const suffix = randomUUID ? randomUUID.call(globalThis.crypto) : Math.random().toString(36).slice(2, 12)
  return `result-${now.toString(36)}-${suffix}`
}
