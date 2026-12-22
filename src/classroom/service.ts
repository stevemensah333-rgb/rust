import type { ClassRecord, Profile, MissionProgress } from '../data/schema'
import { db, type RustCoastDb } from '../data/db'
import { putRecord } from '../data/records'
import { SCHEMA_VERSION } from '../data/schema'
import {
  classPackFromRecord,
  createResultText,
  isResultData,
  resultDataFromProgress,
  type ClassPackData,
  type MissionQuizEvidence,
  type ResultData,
} from './contracts'
import { missions } from '../content/missions'
import { fromCheckpoint } from '../mission/progress'

export type ClassPackImportResult = 'added' | 'alreadyPresent' | 'conflict'
export type ResultImportResult = 'added' | 'duplicate' | 'unknownClass' | 'nicknameMismatch' | 'unassignedMission'

function samePack(a: ClassRecord, b: ClassPackData): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.hintsEnabled === b.hintsEnabled &&
    a.createdAt === b.createdAt &&
    a.nicknames.length === b.nicknames.length &&
    a.nicknames.every((name, i) => name === b.nicknames[i]) &&
    a.missionIds.length === b.missionIds.length &&
    a.missionIds.every((id, i) => id === b.missionIds[i])
  )
}

export async function importClassPack(data: ClassPackData, database: RustCoastDb = db): Promise<ClassPackImportResult> {
  const existing = await database.classes.get(data.id)
  if (existing) return samePack(existing, data) ? 'alreadyPresent' : 'conflict'
  await putRecord('classes', data, database)
  return 'added'
}

export async function importResultData(data: ResultData, database: RustCoastDb = db): Promise<ResultImportResult> {
  if (!isResultData(data)) return 'unassignedMission'
  return database.transaction('rw', [database.classes, database.results], async () => {
    const classroom = await database.classes.get(data.classId)
    if (!classroom) return 'unknownClass'
    if (!classroom.nicknames.includes(data.nickname)) return 'nicknameMismatch'
    if (data.missions.length !== classroom.missionIds.length || data.missions.some((m) => !classroom.missionIds.includes(m.missionId))) {
      return 'unassignedMission'
    }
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
  const exploreRows = args.copyExploreProgress
    ? await database.progress.where('profileId').equals('explore').toArray()
    : []
  const assigned = new Set(args.classroom.missionIds)
  await putRecord('profiles', profile, database)
  for (const row of exploreRows) {
    if (!assigned.has(row.missionId)) continue
    const copy: Omit<MissionProgress, 'schemaVersion'> = {
      id: `${id}:${row.missionId}`,
      profileId: id,
      missionId: row.missionId,
      status: row.status,
      stars: row.stars,
      checkpoint: row.checkpoint,
      predictions: row.predictions,
      updatedAt: Date.now(),
    }
    await putRecord('progress', copy, database)
  }
  return (await database.profiles.get(id))!
}

import { experimentDefs } from '../content/experimentDefs'
import { loadExperimentSession } from '../data/experimentSessions'
import { evaluateCompletion } from '../sim/completion'
import { completionSummary } from '../sim/experiment'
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
    })
  }
  return results
}

function missionQuizEvidence(progress: readonly MissionProgress[]): Record<string, MissionQuizEvidence> {
  const out: Record<string, MissionQuizEvidence> = {}
  for (const record of progress) {
    const mission = missions.find((m) => m.id === record.missionId)
    if (!mission || mission.explainQuestionIds.length === 0) continue
    const state = fromCheckpoint(record.checkpoint, mission)
    if (!state) continue
    const misses = mission.explainQuestionIds.filter((_id, i) => state.explainFirstTry[i] === false)
    const evidence: MissionQuizEvidence = {
      ...(state.explainDone ? { quizCompleted: true, quizFirstTryAll: misses.length === 0 } : {}),
      ...(misses.length > 0 ? { quizFirstTryMisses: misses } : {}),
    }
    if (Object.keys(evidence).length > 0) out[mission.id] = evidence
  }
  return out
}

export async function buildStudentResultText(profileId: string, database: RustCoastDb = db, now = Date.now()): Promise<string> {
  const profile = await database.profiles.get(profileId)
  if (!profile?.classId) throw new Error('studentProfileMissing')
  const classroom = await database.classes.get(profile.classId)
  if (!classroom || !classroom.nicknames.includes(profile.nickname)) throw new Error('studentClassMissing')
  const progress = await database.progress.where('profileId').equals(profileId).toArray()
  const resultId = createResultId(now)
  const data = resultDataFromProgress({
    resultId,
    classId: classroom.id,
    nickname: profile.nickname,
    exportedAt: now,
    missionIds: classroom.missionIds,
    progress,
    quizByMission: missionQuizEvidence(progress),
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

export function asClassRecord(data: ClassPackData): Omit<ClassRecord, 'schemaVersion'> {
  return classPackFromRecord({ ...data, schemaVersion: SCHEMA_VERSION })
}
