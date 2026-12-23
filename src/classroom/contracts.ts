import { experimentDefs } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, isOfficialExperimentId } from '../content/investigations'
import type { ClassRecord } from '../data/schema'

export const CLASS_PACK_FORMAT = 'rust-coast-class-pack'
export const RESULT_FORMAT = 'rust-coast-student-results'
/**
 * v2 (V3.1): class packs assign official investigations and results carry
 * lab evidence only. v1 files assigned the retired shipyard mission; they are
 * reported as made by an older version rather than half-imported.
 */
export const CLASSROOM_FILE_VERSION = 2
export const MAX_CLASSROOM_FILE_CHARS = 100_000

export type ClassroomFileError = 'wrongType' | 'newer' | 'older' | 'damaged'
export type ClassroomParse<T> = { ok: true; value: T } | { ok: false; error: ClassroomFileError }

export interface ClassPackData {
  id: string
  name: string
  nicknames: string[]
  /** Official investigation ids, unique, in catalogue order. */
  experimentIds: string[]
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

/**
 * One experiment's formative-assessment record for the teacher. Lab
 * completion is reported as lab completion — never as a school grade.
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
  /**
   * Additive (C09): how many of the lab's required evidence checks were met
   * (the canonical C04 validator's requirements). Lets the teacher tell
   * missing evidence from wrong answers. Older files omit it.
   */
  evidence?: { met: number; required: number }
}

export interface ResultData {
  resultId: string
  classId: string
  nickname: string
  exportedAt: number
  /** Assigned labs with any evidence; empty when nothing has been started yet. */
  experiments: ExperimentResult[]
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

export function validNickname(value: unknown): value is string {
  return isString(value) && value.trim() === value && value.length > 0 && value.length <= 32 && !value.includes('@')
}

export function validClassId(value: unknown): value is string {
  return isString(value) && /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,79}$/.test(value)
}

/** One to six official investigation ids, no repeats, in catalogue order. */
export function validExperimentIds(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > OFFICIAL_EXPERIMENT_IDS.length) return false
  if (!value.every((id) => isString(id) && isOfficialExperimentId(id))) return false
  const order = value.map((id) => OFFICIAL_EXPERIMENT_IDS.indexOf(id as (typeof OFFICIAL_EXPERIMENT_IDS)[number]))
  return order.every((n, i) => i === 0 || n > order[i - 1]!)
}

/** Puts chosen ids into catalogue order and drops anything unofficial or repeated. */
export function inCatalogueOrder(ids: readonly string[]): string[] {
  return OFFICIAL_EXPERIMENT_IDS.filter((id) => ids.includes(id))
}

function isClassPackData(value: unknown): value is ClassPackData {
  if (!isObject(value)) return false
  const keys = Object.keys(value).sort().join(',')
  if (keys !== 'createdAt,experimentIds,hintsEnabled,id,name,nicknames') return false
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
    !validExperimentIds(value.experimentIds) ||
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
    experimentIds: [...record.experimentIds],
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
  if (typeof raw.version === 'number' && raw.version >= 1 && raw.version < CLASSROOM_FILE_VERSION) return { ok: false, error: 'older' }
  if (raw.version !== CLASSROOM_FILE_VERSION || !isClassPackData(raw.data)) return { ok: false, error: 'damaged' }
  if (raw.checksum !== classroomChecksum(raw.data)) return { ok: false, error: 'damaged' }
  return { ok: true, value: raw.data }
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
  'evidence',
])

function validEvidenceCount(value: unknown, completed: boolean): boolean {
  if (!isObject(value)) return false
  if (Object.keys(value).sort().join(',') !== 'met,required') return false
  const { met, required } = value
  if (!Number.isInteger(met) || !Number.isInteger(required)) return false
  if ((met as number) < 0 || (required as number) < 0 || (required as number) > 200 || (met as number) > (required as number)) return false
  // A completed lab has met every required check.
  return !completed || met === required
}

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
    (value.reflection !== undefined && !(isString(value.reflection) && value.reflection.length <= 1000)) ||
    (value.evidence !== undefined && !validEvidenceCount(value.evidence, value.completed))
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
  if (keys !== 'classId,experiments,exportedAt,nickname,resultId') return false
  if (
    !isString(value.resultId) ||
    value.resultId.length < 4 ||
    value.resultId.length > 100 ||
    !validClassId(value.classId) ||
    !validNickname(value.nickname) ||
    !isFiniteNumber(value.exportedAt) ||
    value.exportedAt < 0 ||
    !Array.isArray(value.experiments) ||
    value.experiments.length > experimentDefs.length ||
    !value.experiments.every(isExperimentResult)
  ) {
    return false
  }
  return new Set(value.experiments.map((e) => e.experimentId)).size === value.experiments.length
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
  if (typeof raw.version === 'number' && raw.version >= 1 && raw.version < CLASSROOM_FILE_VERSION) return { ok: false, error: 'older' }
  if (raw.version !== CLASSROOM_FILE_VERSION || !isResultData(raw.data)) return { ok: false, error: 'damaged' }
  if (raw.checksum !== classroomChecksum(raw.data)) return { ok: false, error: 'damaged' }
  return { ok: true, value: raw.data }
}

/** A result file payload: the learner's lab records for the class's assigned investigations only. */
export function resultDataFrom(args: {
  resultId: string
  classId: string
  nickname: string
  exportedAt: number
  experimentIds: readonly string[]
  experiments: readonly ExperimentResult[]
}): ResultData {
  const assigned = new Set(args.experimentIds)
  return {
    resultId: args.resultId,
    classId: args.classId,
    nickname: args.nickname,
    exportedAt: args.exportedAt,
    experiments: args.experiments.filter((e) => assigned.has(e.experimentId)).map((e) => ({ ...e, ...(e.evidence ? { evidence: { ...e.evidence } } : {}) })),
  }
}
