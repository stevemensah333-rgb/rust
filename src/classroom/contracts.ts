import { experimentDefs } from '../content/experimentDefs'
import { missions } from '../content/missions'
import type { MetalId } from '../content/types'
import type { ClassRecord, MissionProgress } from '../data/schema'

export const CLASS_PACK_FORMAT = 'rust-coast-class-pack'
export const RESULT_FORMAT = 'rust-coast-student-results'
export const CLASSROOM_FILE_VERSION = 1
export const MAX_CLASSROOM_FILE_CHARS = 100_000

export type ClassroomFileError = 'wrongType' | 'newer' | 'damaged'
export type ClassroomParse<T> = { ok: true; value: T } | { ok: false; error: ClassroomFileError }

export interface ClassPackData {
  id: string
  name: string
  nicknames: string[]
  missionIds: string[]
  hintsEnabled: boolean
  createdAt: number
}

export interface ClassPackFile {
  format: typeof CLASS_PACK_FORMAT
  version: typeof CLASSROOM_FILE_VERSION
  data: ClassPackData
  /** FNV-1a detects accidental changes; it is not a security signature. */
  checksum: string
}

export interface ResultPrediction {
  questionId: string
  correct: boolean
  /** Present in results made by this app version; older saved progress may not include it. */
  answer?: MetalId
}

export interface MissionQuizEvidence {
  /** True when every explain/quiz question for the mission has been answered correctly. */
  quizCompleted?: boolean
  /** Present only with quizCompleted: true when every quiz question was right first try. */
  quizFirstTryAll?: boolean
  /** Quiz question ids missed on the first try; omitted when none were missed or not recorded. */
  quizFirstTryMisses?: string[]
}

export interface MissionResult extends MissionQuizEvidence {
  missionId: string
  status: MissionProgress['status']
  stars: MissionProgress['stars']
  predictions: ResultPrediction[]
}

/**
 * One experiment's formative-assessment record for the teacher. Additive in
 * result-schema v1: older files without `experiments` still import, and
 * lab completion is reported as lab completion — never as a school grade.
 */
export interface ExperimentResult {
  experimentId: string
  completed: boolean
  /** First-attempt prediction grade, or null when not yet graded. */
  predictionGrade: 'correct' | 'incorrect' | 'ungraded' | null
  /** Total explanation answers given, wrong retries included. */
  explanationAttempts: number
  /** True when every explanation item was answered correctly on its first try (completed sessions only). */
  explanationFirstTryAll?: boolean
  /** Optional open reflection in the learner's own words (unscored). */
  reflection?: string
  /** The learner's first prediction choice id, when one was made (additive: older files omit it). */
  predictionChoice?: string
  /**
   * Explanation item ids missed on the first try (additive). Evidence for
   * reteaching, never a grade. Absent when nothing was missed or the file
   * predates the field; when present it must agree with explanationFirstTryAll.
   */
  firstTryMisses?: string[]
  /**
   * Additive (C04): present and true only when the lab was completed with
   * every explanation item right on its first try. Absent means attempted or
   * completed; `completed` keeps its meaning.
   */
  mastered?: boolean
}

export interface ResultData {
  resultId: string
  classId: string
  nickname: string
  exportedAt: number
  missions: MissionResult[]
  /** Present when the learner has lab evidence to share; absent in older files. */
  experiments?: ExperimentResult[]
}

export interface ResultFile {
  format: typeof RESULT_FORMAT
  version: typeof CLASSROOM_FILE_VERSION
  data: ResultData
  /** FNV-1a detects accidental changes; it is not a security signature. */
  checksum: string
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const metalIds: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const playableMissionIds = new Set(missions.map((mission) => mission.id))

export function validNickname(value: unknown): value is string {
  return isString(value) && value.trim() === value && value.length > 0 && value.length <= 32 && !value.includes('@')
}

export function validClassId(value: unknown): value is string {
  return isString(value) && /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,79}$/.test(value)
}

function isClassPackData(value: unknown): value is ClassPackData {
  if (!isObject(value)) return false
  const keys = Object.keys(value).sort().join(',')
  if (keys !== 'createdAt,hintsEnabled,id,missionIds,name,nicknames') return false
  if (
    !validClassId(value.id) ||
    !isString(value.name) ||
    value.name.trim() !== value.name ||
    value.name.length < 1 ||
    value.name.length > 60 ||
    !Array.isArray(value.nicknames) ||
    value.nicknames.length < 1 ||
    value.nicknames.length > 60 ||
    !value.nicknames.every(validNickname) ||
    !Array.isArray(value.missionIds) ||
    value.missionIds.length < 1 ||
    value.missionIds.length > missions.length ||
    !value.missionIds.every((id) => isString(id) && playableMissionIds.has(id)) ||
    new Set(value.missionIds).size !== value.missionIds.length ||
    typeof value.hintsEnabled !== 'boolean' ||
    !isFiniteNumber(value.createdAt) ||
    value.createdAt < 0
  ) {
    return false
  }
  return new Set(value.nicknames.map((nickname) => nickname.toLocaleLowerCase())).size === value.nicknames.length
}

/** Stable key ordering lets harmless JSON formatting changes keep the checksum valid. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

export function classroomChecksum(value: unknown): string {
  const text = canonical(value)
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: ClassroomFileError } {
  if (text.length > MAX_CLASSROOM_FILE_CHARS) return { ok: false, error: 'damaged' }
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, error: 'wrongType' }
  }
}

export function classPackFromRecord(record: Omit<ClassRecord, 'schemaVersion'> | ClassRecord): ClassPackData {
  return {
    id: record.id,
    name: record.name,
    nicknames: [...record.nicknames],
    missionIds: [...record.missionIds],
    hintsEnabled: record.hintsEnabled,
    createdAt: record.createdAt,
  }
}

export function createClassPackText(record: Omit<ClassRecord, 'schemaVersion'> | ClassRecord): string {
  const data = classPackFromRecord(record)
  const file: ClassPackFile = {
    format: CLASS_PACK_FORMAT,
    version: CLASSROOM_FILE_VERSION,
    data,
    checksum: classroomChecksum(data),
  }
  return JSON.stringify(file, null, 2)
}

export function parseClassPack(text: string): ClassroomParse<ClassPackData> {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const raw = parsed.value
  if (!isObject(raw) || raw.format !== CLASS_PACK_FORMAT) return { ok: false, error: 'wrongType' }
  if (typeof raw.version === 'number' && raw.version > CLASSROOM_FILE_VERSION) return { ok: false, error: 'newer' }
  if (raw.version !== CLASSROOM_FILE_VERSION || !isClassPackData(raw.data)) return { ok: false, error: 'damaged' }
  if (raw.checksum !== classroomChecksum(raw.data)) return { ok: false, error: 'damaged' }
  return { ok: true, value: raw.data }
}

function isResultPrediction(value: unknown, allowedQuestionIds: Set<string>): value is ResultPrediction {
  if (!isObject(value)) return false
  const keys = Object.keys(value).sort().join(',')
  if (keys !== 'correct,questionId' && keys !== 'answer,correct,questionId') return false
  return (
    isString(value.questionId) &&
    allowedQuestionIds.has(value.questionId) &&
    typeof value.correct === 'boolean' &&
    (value.answer === undefined || (typeof value.answer === 'string' && metalIds.includes(value.answer as MetalId)))
  )
}

export const knownExperimentIds = new Set(experimentDefs.map((def) => def.experimentId))

const EXPERIMENT_RESULT_KEYS: ReadonlySet<string> = new Set([
  'completed',
  'experimentId',
  'explanationAttempts',
  'explanationFirstTryAll',
  'firstTryMisses',
  'predictionChoice',
  'predictionGrade',
  'reflection',
  'mastered',
])

function isExperimentResult(value: unknown): value is ExperimentResult {
  if (!isObject(value)) return false
  // Additive fields: the four core keys are required and no unknown keys are
  // allowed, so older files still validate and newer fields can be added
  // without enumerating every combination.
  const keys = Object.keys(value)
  if (!keys.every((key) => EXPERIMENT_RESULT_KEYS.has(key))) return false
  if (!('completed' in value && 'experimentId' in value && 'explanationAttempts' in value && 'predictionGrade' in value)) return false
  if (
    !isString(value.experimentId) ||
    !knownExperimentIds.has(value.experimentId) ||
    typeof value.completed !== 'boolean' ||
    !(value.predictionGrade === null || value.predictionGrade === 'correct' || value.predictionGrade === 'incorrect' || value.predictionGrade === 'ungraded') ||
    !Number.isInteger(value.explanationAttempts) ||
    (value.explanationAttempts as number) < 0 ||
    (value.explanationAttempts as number) > 1000 ||
    (value.explanationFirstTryAll !== undefined && typeof value.explanationFirstTryAll !== 'boolean') ||
    (value.mastered !== undefined && !(value.mastered === true && value.completed === true)) ||
    (value.reflection !== undefined && !(isString(value.reflection) && value.reflection.length <= 1000))
  ) {
    return false
  }
  const def = experimentDefs.find((d) => d.experimentId === value.experimentId)!
  if (
    value.predictionChoice !== undefined &&
    !(isString(value.predictionChoice) && def.prediction.choices.some((c) => c.id === value.predictionChoice))
  ) {
    return false
  }
  if (value.firstTryMisses !== undefined) {
    const itemIds = new Set(def.explanation.map((item) => item.id))
    if (
      !Array.isArray(value.firstTryMisses) ||
      value.firstTryMisses.length > def.explanation.length ||
      !value.firstTryMisses.every((id) => isString(id) && itemIds.has(id)) ||
      new Set(value.firstTryMisses).size !== value.firstTryMisses.length ||
      // A clean-first-try claim with recorded misses is contradictory.
      (value.explanationFirstTryAll === true && value.firstTryMisses.length > 0)
    ) {
      return false
    }
  }
  return true
}

export function isResultData(value: unknown): value is ResultData {
  if (!isObject(value)) return false
  const keys = Object.keys(value).sort().join(',')
  if (keys !== 'classId,exportedAt,missions,nickname,resultId' && keys !== 'classId,experiments,exportedAt,missions,nickname,resultId') return false
  if (
    !isString(value.resultId) ||
    value.resultId.length < 4 ||
    value.resultId.length > 100 ||
    !validClassId(value.classId) ||
    !validNickname(value.nickname) ||
    !isFiniteNumber(value.exportedAt) ||
    value.exportedAt < 0 ||
    !Array.isArray(value.missions) ||
    value.missions.length < 1 ||
    value.missions.length > missions.length
  ) {
    return false
  }
  if (value.experiments !== undefined) {
    if (!Array.isArray(value.experiments) || value.experiments.length > experimentDefs.length) return false
    if (!value.experiments.every(isExperimentResult)) return false
    if (new Set(value.experiments.map((e) => e.experimentId)).size !== value.experiments.length) return false
  }
  const seenMissions = new Set<string>()
  for (const candidate of value.missions) {
    if (!isObject(candidate)) return false
    const mission = missions.find((item) => item.id === candidate.missionId)
    const candidateKeys = Object.keys(candidate)
    const allowedMissionKeys = new Set([
      'missionId',
      'predictions',
      'quizCompleted',
      'quizFirstTryAll',
      'quizFirstTryMisses',
      'stars',
      'status',
    ])
    if (
      !mission ||
      !candidateKeys.every((key) => allowedMissionKeys.has(key)) ||
      !('missionId' in candidate && 'predictions' in candidate && 'stars' in candidate && 'status' in candidate) ||
      seenMissions.has(mission.id) ||
      !['not-started', 'in-progress', 'solved'].includes(candidate.status as string) ||
      !Number.isInteger(candidate.stars) ||
      ![0, 1, 2, 3].includes(candidate.stars as number) ||
      (candidate.status !== 'solved' && candidate.stars !== 0) ||
      !Array.isArray(candidate.predictions) ||
      !candidate.predictions.every((prediction) => isResultPrediction(prediction, new Set([mission.prediction.id])))
    ) {
      return false
    }
    if (candidate.quizCompleted !== undefined && typeof candidate.quizCompleted !== 'boolean') return false
    if (candidate.quizFirstTryAll !== undefined && (typeof candidate.quizFirstTryAll !== 'boolean' || candidate.quizCompleted !== true)) return false
    if (candidate.quizCompleted === true && typeof candidate.quizFirstTryAll !== 'boolean') return false
    if (candidate.quizFirstTryMisses !== undefined) {
      const allowedQuizIds = new Set(mission.explainQuestionIds)
      if (
        !Array.isArray(candidate.quizFirstTryMisses) ||
        candidate.quizFirstTryMisses.length > mission.explainQuestionIds.length ||
        !candidate.quizFirstTryMisses.every((id) => isString(id) && allowedQuizIds.has(id)) ||
        new Set(candidate.quizFirstTryMisses).size !== candidate.quizFirstTryMisses.length ||
        (candidate.quizFirstTryAll === true && candidate.quizFirstTryMisses.length > 0)
      ) {
        return false
      }
    }
    if (candidate.quizFirstTryAll === false && !(Array.isArray(candidate.quizFirstTryMisses) && candidate.quizFirstTryMisses.length > 0)) return false
    if (new Set(candidate.predictions.map((prediction) => (prediction as ResultPrediction).questionId)).size !== candidate.predictions.length) return false
    seenMissions.add(mission.id)
  }
  return true
}

export function createResultText(data: ResultData): string {
  const file: ResultFile = {
    format: RESULT_FORMAT,
    version: CLASSROOM_FILE_VERSION,
    data,
    checksum: classroomChecksum(data),
  }
  return JSON.stringify(file, null, 2)
}

export function parseResultFile(text: string): ClassroomParse<ResultData> {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const raw = parsed.value
  if (!isObject(raw) || raw.format !== RESULT_FORMAT) return { ok: false, error: 'wrongType' }
  if (typeof raw.version === 'number' && raw.version > CLASSROOM_FILE_VERSION) return { ok: false, error: 'newer' }
  if (raw.version !== CLASSROOM_FILE_VERSION || !isResultData(raw.data)) return { ok: false, error: 'damaged' }
  if (raw.checksum !== classroomChecksum(raw.data)) return { ok: false, error: 'damaged' }
  return { ok: true, value: raw.data }
}

/** Build a compact result file payload from actual profile progress, including empty assignments. */
export function resultDataFromProgress(args: {
  resultId: string
  classId: string
  nickname: string
  exportedAt: number
  missionIds: readonly string[]
  progress: readonly MissionProgress[]
  /** Optional experiment records, already shaped by the caller (see service). */
  experiments?: readonly ExperimentResult[]
  /** Optional mission quiz evidence by mission id, derived by the caller from saved checkpoints. */
  quizByMission?: Readonly<Record<string, MissionQuizEvidence>>
}): ResultData {
  const byMission = new Map(args.progress.map((record) => [record.missionId, record]))
  return {
    resultId: args.resultId,
    classId: args.classId,
    nickname: args.nickname,
    exportedAt: args.exportedAt,
    missions: args.missionIds.map((missionId) => {
      const record = byMission.get(missionId)
      const quiz = args.quizByMission?.[missionId]
      return {
        missionId,
        status: record?.status ?? 'not-started',
        stars: record?.stars ?? 0,
        predictions: (record?.predictions ?? []).map((p) => ({
          questionId: p.questionId,
          correct: p.correct,
          ...(p.answer ? { answer: p.answer } : {}),
        })),
        ...(quiz?.quizCompleted !== undefined ? { quizCompleted: quiz.quizCompleted } : {}),
        ...(quiz?.quizFirstTryAll !== undefined ? { quizFirstTryAll: quiz.quizFirstTryAll } : {}),
        ...(quiz?.quizFirstTryMisses && quiz.quizFirstTryMisses.length > 0
          ? { quizFirstTryMisses: [...quiz.quizFirstTryMisses] }
          : {}),
      }
    }),
    ...(args.experiments && args.experiments.length > 0 ? { experiments: args.experiments.map((e) => ({ ...e })) } : {}),
  }
}
