import { strings } from '../content/strings'
import { classroomChecksum } from '../classroom/contracts'
import { loadTier, parseTier, type QualityTier } from '../ui/render/quality'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, isOfficialExperimentId } from '../content/investigations'
import { fromSessionCheckpoint, toSessionCheckpoint, type ExperimentSessionCheckpoint } from '../sim/experiment'
import { experimentSessionKey } from './sessionKey'
import { VOYAGE_KEY_PREFIX, voyageKey } from './voyages'
import { validVoyageRecord, type VoyageRecord } from '../game/voyage/voyageModel'
import { PLATING_KEY_PREFIX, platingKey, readPlating } from './platings'
import type { PlatingRecord } from '../game/plating/platingModel'
import { STUDIO_KEY_PREFIX, studioKey, readStudio } from './studios'
import type { StudioRecord } from '../game/studio/studioModel'
import { MARKET_KEY_PREFIX, marketKey, readMarket } from './markets'
import type { MarketRecord } from '../game/market/marketModel'
import { BAY_KEY_PREFIX, bayKey, readBay } from './bays'
import type { BayRecord } from '../game/bay/bayModel'
import { FOUNDRY_KEY_PREFIX, foundryKey, readFoundry } from './foundries'
import type { FoundryRecord } from '../game/foundry/foundryModel'
import { validFieldObservation, type FieldObservationRecord } from '../tasks/fieldObservation'
import { CHALLENGE_DECISIONS } from '../town/challenge'
import { validTownChallengeRecord, type TownChallengeRecord } from '../town/challenge'
import { db, type RustCoastDb } from './db'
import { listTownChallenges, townChallengeKey, TOWN_CHALLENGE_KEY_PREFIX } from './townChallenges'
import { ensureExploreProfile } from './records'
import {
  SCHEMA_VERSION,
  type ClassRecord,
  type DataTableName,
  type Profile,
  type ResultRecord,
} from './schema'

export const BACKUP_FORMAT = 'rust-coast-backup'

/**
 * The backup file's own version. Files up to v3 used the database
 * SCHEMA_VERSION; v4 (V3.1 C03) adds official lab sessions without any
 * database change, so the file version moves on its own from here. v5 (V3.1)
 * retires the pre-cKit shipyard mission: no mission progress, and classes
 * assign official investigations. v6 (V3.1 C08) adds Field Scan notes, with
 * no database change. v7 (V3.2) makes application (town challenge) decisions
 * per learner and carries them, again with no database change. v13 also carries
 * the progress and best score of the six experiment games. Test builds of the
 * games wrote v7–v12 files with those fields too, so both kinds of v7+ file
 * restore: each field is checked on its own, and a missing one leaves this
 * device's records alone. v1–v12 files still restore (see MIGRATIONS).
 */
export const BACKUP_FILE_VERSION = 13

const SESSION_KEY_PREFIX = 'experimentSession:'
const FIELD_KEY_PREFIX = 'fieldObservation:'
const fieldKey = (r: FieldObservationRecord) => `${FIELD_KEY_PREFIX}${r.profileId}:${r.id}`

/** One learner's Experiment 1 voyage (v7+): game progress and rewards, never lab evidence. */
export interface VoyageBackup {
  profileId: string
  record: VoyageRecord
}

/** One learner's Experiment 2 foundry game (v8+). */
export interface FoundryBackup {
  profileId: string
  record: FoundryRecord
}

/** One learner's Experiment 3 electrical bay game (v9+). */
export interface BayBackup {
  profileId: string
  record: BayRecord
}

/** One learner's Experiment 4 market game (v10+). */
export interface MarketBackup {
  profileId: string
  record: MarketRecord
}

/** One learner's Experiment 5 studio game (v11+). */
export interface StudioBackup {
  profileId: string
  record: StudioRecord
}

/** One learner's Experiment 6 plating game (v12+). */
export interface PlatingBackup {
  profileId: string
  record: PlatingRecord
}

const platingDef = experimentDefFor('silver-pennies')!
const studioDef = experimentDefFor('quick-silver')!
const marketDef = experimentDefFor('poly-coat')!
const bayDef = experimentDefFor('fruit-juice-objective')!
const foundryDef = experimentDefFor('mr-copper-miss-sulfate')!
const voyageDef = experimentDefFor('corrosion-exposure')!
const readVoyage = (value: unknown) =>
  validVoyageRecord(value, (voyageDef.looks ?? []).map((l) => l.id), voyageDef.explanation.length)

/** One learner's saved attempt at one official lab, as carried in a v4+ backup. */
export interface ExperimentSessionBackup {
  /** 'explore' or a class profile id; keeps independent and class learners apart. */
  profileId: string
  experimentId: string
  /** The domain checkpoint, normalised through the same validator the lab uses on load. */
  checkpoint: ExperimentSessionCheckpoint
}

/** One learner's saved application (town challenge) decision, as carried in a v7+ backup. */
export interface TownChallengeBackup {
  /** 'explore' or a class profile id. */
  profileId: string
  record: TownChallengeRecord
}

export interface BackupSettings {
  /** The display-quality preference at export time; absent in backups before v3. */
  renderTier?: QualityTier
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  schemaVersion: number
  exportedAt: string
  /** Optional device settings carried with the backup (v3+). */
  settings?: BackupSettings
  /** FNV-1a over {schemaVersion, exportedAt, data, settings} (v3+; absent in v1/v2). */
  checksum?: string
  data: {
    profiles: Profile[]
    /** Retired mission progress: only in v1–v4 files, dropped on migration. */
    progress?: unknown[]
    classes: ClassRecord[]
    results: ResultRecord[]
    /**
     * Official lab sessions (v4+). Absent in older files: restoring one of those
     * keeps the lab sessions already on this device instead of erasing them.
     */
    experimentSessions?: ExperimentSessionBackup[]
    /**
     * Field Scan notes (v6+), every learner's, words and tags only: no photo
     * and no model result is ever carried (both slots are null today). Absent
     * in older files: restoring one keeps this device's field notes.
     */
    fieldObservations?: FieldObservationRecord[]
    /**
     * Application (town challenge) decisions (v7+), per learner. Absent in
     * older files: restoring one keeps this device's decisions.
     */
    townChallenges?: TownChallengeBackup[]
    /** Voyage game progress (v13). Absent in older files: restoring one keeps this device's. */
    voyages?: VoyageBackup[]
    /** Foundry game progress (v13). Absent in older files: restoring one keeps this device's. */
    foundries?: FoundryBackup[]
    /** Electrical bay game progress (v13). Absent in older files: restoring one keeps this device's. */
    bays?: BayBackup[]
    /** Market game progress (v13). Absent in older files: restoring one keeps this device's. */
    markets?: MarketBackup[]
    /** Studio game progress (v13). Absent in older files: restoring one keeps this device's. */
    studios?: StudioBackup[]
    /** Plating game progress (v13). Absent in older files: restoring one keeps this device's. */
    platings?: PlatingBackup[]
  }
}

/** Refuse absurd files before parsing: a whole-device backup is far smaller. */
export const MAX_BACKUP_CHARS = 10_000_000

/**
 * The backup integrity checksum: the classroom files' canonical FNV-1a
 * (docs/storage.md). The JSON round-trip makes DB rows and parsed files
 * canonicalize identically (undefined fields drop out on both sides).
 */
export function backupChecksum(b: {
  schemaVersion: number
  exportedAt: string
  data: BackupFile['data']
  settings?: BackupSettings
}): string {
  const roundTripped = JSON.parse(
    JSON.stringify({
      schemaVersion: b.schemaVersion,
      exportedAt: b.exportedAt,
      data: b.data,
      ...(b.settings ? { settings: b.settings } : {}),
    }),
  ) as unknown
  return classroomChecksum(roundTripped)
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: string }

const TABLES: readonly DataTableName[] = ['profiles', 'classes', 'results']
/** Tables a file of this version must carry (mission progress only before v5). */
const tablesFor = (version: number): readonly string[] => (version < 5 ? [...TABLES, 'progress'] : TABLES)
type LegacyClass = ClassRecord & { missionIds?: string[] }

/** Version 1 stored classes without assignments or a hint policy. Keep old backups importable. */
function stampTo(b: BackupFile, version: number): BackupFile {
  const stamped: BackupFile = { ...b, schemaVersion: version }
  return { ...stamped, checksum: backupChecksum(stamped) }
}

const MIGRATIONS: Record<number, (b: BackupFile) => BackupFile> = {
  1: (b) => ({
    ...b,
    schemaVersion: 2,
    data: {
      profiles: b.data.profiles.map((r) => ({ ...r, schemaVersion: 2 })),
      progress: b.data.progress,
      classes: b.data.classes.map((r) => ({
        ...r,
        schemaVersion: 2,
        missionIds: Array.isArray((r as LegacyClass).missionIds) ? (r as LegacyClass).missionIds : [],
        hintsEnabled: typeof (r as ClassRecord & { hintsEnabled?: unknown }).hintsEnabled === 'boolean'
          ? (r as ClassRecord).hintsEnabled
          : true,
      })),
      results: b.data.results.map((r) => ({ ...r, schemaVersion: 2 })),
    },
  }),
  2: (b) => {
    // v3 changed no record fields; it adds the checksum (computed here over
    // the migrated content so restore can verify every era uniformly) and
    // the optional settings block. Legacy files carry no settings.
    const stamped: BackupFile = {
      ...b,
      schemaVersion: 3,
      data: {
        profiles: b.data.profiles.map((r) => ({ ...r, schemaVersion: 3 })),
        progress: b.data.progress,
        classes: b.data.classes.map((r) => ({ ...r, schemaVersion: 3 })),
        results: b.data.results.map((r) => ({ ...r, schemaVersion: 3 })),
      },
    }
    return { ...stamped, checksum: backupChecksum(stamped) }
  },
  3: (b) => {
    // v4 adds optional official lab sessions. A v3 file has none, and the
    // field stays absent so restore leaves this device's sessions alone.
    const stamped: BackupFile = { ...b, schemaVersion: 4 }
    return { ...stamped, checksum: backupChecksum(stamped) }
  },
  4: (b) => {
    // v5 retires the shipyard mission: its progress rows and old result files
    // (mission-shaped) are dropped, and each class assigns all six official
    // investigations, since no mission maps to an official lab.
    const { progress: _retired, ...rest } = b.data
    void _retired
    const stamped: BackupFile = {
      ...b,
      schemaVersion: 5,
      data: {
        ...rest,
        profiles: rest.profiles.map((r) => ({ ...r, schemaVersion: 4 })),
        classes: rest.classes.map((r) => {
          const { missionIds: _old, ...cls } = r as LegacyClass
          void _old
          return { ...cls, experimentIds: [...OFFICIAL_EXPERIMENT_IDS], schemaVersion: 4 }
        }),
        results: [],
      },
    }
    return { ...stamped, checksum: backupChecksum(stamped) }
  },
  5: (b) => {
    // v6 adds Field Scan notes. A v5 file has none: the field stays absent so
    // restore leaves this device's field notes alone (as v1–v3 do for labs).
    const stamped: BackupFile = { ...b, schemaVersion: 6 }
    return { ...stamped, checksum: backupChecksum(stamped) }
  },
  6: (b) => {
    // v7 adds per-learner application decisions. A v6 file has none: the
    // field stays absent so restore leaves this device's decisions alone.
    const stamped: BackupFile = { ...b, schemaVersion: 7 }
    return { ...stamped, checksum: backupChecksum(stamped) }
  },
  // v7–v12: every later field is optional, so nothing in the file changes.
  7: (b) => stampTo(b, 8),
  8: (b) => stampTo(b, 9),
  9: (b) => stampTo(b, 10),
  10: (b) => stampTo(b, 11),
  11: (b) => stampTo(b, 12),
  12: (b) => stampTo(b, 13),
}

function migrateBackup(b: BackupFile): BackupFile {
  let current = b
  while (current.schemaVersion < BACKUP_FILE_VERSION) {
    const step = MIGRATIONS[current.schemaVersion]
    if (!step) throw new Error(`No migration from version ${current.schemaVersion}`)
    current = step(current)
  }
  return current
}

/**
 * Official lab sessions from the meta table, each re-validated through the lab's
 * own checkpoint reader. A session the lab itself could not load (damaged) is
 * left out rather than carried as if it were evidence.
 */
async function exportSessions(database: RustCoastDb): Promise<ExperimentSessionBackup[]> {
  const rows = await database.meta.where('key').startsWith(SESSION_KEY_PREFIX).toArray()
  const out: ExperimentSessionBackup[] = []
  for (const row of rows) {
    const rest = row.key.slice(SESSION_KEY_PREFIX.length)
    const cut = rest.lastIndexOf(':')
    if (cut <= 0) continue
    const profileId = rest.slice(0, cut)
    const experimentId = rest.slice(cut + 1)
    const def = isOfficialExperimentId(experimentId) ? experimentDefFor(experimentId) : undefined
    const state = def ? fromSessionCheckpoint(row.value, def) : null
    if (!state) continue
    out.push({ profileId, experimentId, checkpoint: toSessionCheckpoint(state) })
  }
  return out.sort((a, b) => (a.profileId + a.experimentId).localeCompare(b.profileId + b.experimentId))
}

/** Field Scan notes from the meta table, each re-validated; a record the store would not load is left out. */
async function exportFieldObservations(database: RustCoastDb): Promise<FieldObservationRecord[]> {
  const rows = await database.meta.where('key').startsWith(FIELD_KEY_PREFIX).toArray()
  const out: FieldObservationRecord[] = []
  for (const row of rows) {
    const r = validFieldObservation(row.value)
    if (r && row.key === fieldKey(r)) out.push(r)
  }
  return out.sort((a, b) => (a.profileId + ':' + a.id).localeCompare(b.profileId + ':' + b.id))
}

/** Game records from the meta table, each re-validated; one the game would not load is left out. */
async function exportGames<R>(database: RustCoastDb, prefix: string, read: (value: unknown) => R | null): Promise<{ profileId: string; record: R }[]> {
  const rows = await database.meta.where('key').startsWith(prefix).toArray()
  return rows
    .flatMap((row) => {
      const record = read(row.value)
      return record ? [{ profileId: row.key.slice(prefix.length), record }] : []
    })
    .sort((a, b) => a.profileId.localeCompare(b.profileId))
}

/**
 * Every data table plus official lab sessions, field notes and application decisions, as pretty-printed JSON. Other device meta stays out.
 * Evidence is written only for learners in the file ('explore' or an exported class profile), the same rule
 * `parseBackup` applies: after an older file replaced the profiles, a class learner's leftover evidence could
 * otherwise make the saved file one that will not load. Such records stay on the device; they are only left out.
 */
export async function exportBackup(database: RustCoastDb = db, now: Date = new Date()): Promise<string> {
  const profiles = await database.profiles.toArray()
  const ids = new Set(profiles.map((p) => p.id))
  const inFile = (r: { profileId: string }) => r.profileId === 'explore' || (CLASS_PROFILE_RE.test(r.profileId) && ids.has(r.profileId))
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_FILE_VERSION,
    exportedAt: now.toISOString(),
    settings: { renderTier: loadTier() },
    data: {
      profiles,
      classes: await database.classes.toArray(),
      results: await database.results.toArray(),
      experimentSessions: (await exportSessions(database)).filter(inFile),
      fieldObservations: (await exportFieldObservations(database)).filter(inFile),
      townChallenges: (await listTownChallenges(database)).filter(inFile),
      voyages: (await exportGames(database, VOYAGE_KEY_PREFIX, readVoyage)).filter(inFile),
      foundries: (await exportGames(database, FOUNDRY_KEY_PREFIX, (x) => readFoundry(x, foundryDef))).filter(inFile),
      bays: (await exportGames(database, BAY_KEY_PREFIX, (x) => readBay(x, bayDef))).filter(inFile),
      markets: (await exportGames(database, MARKET_KEY_PREFIX, (x) => readMarket(x, marketDef))).filter(inFile),
      studios: (await exportGames(database, STUDIO_KEY_PREFIX, (x) => readStudio(x, studioDef))).filter(inFile),
      platings: (await exportGames(database, PLATING_KEY_PREFIX, (x) => readPlating(x, platingDef))).filter(inFile),
    },
  }
  file.checksum = backupChecksum(file)
  return JSON.stringify(file, null, 2)
}

type Row = Record<string, unknown>

const isObject = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStringArray = (v: unknown) => Array.isArray(v) && v.every(isString)
const METALS = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const RETIRED_MISSIONS = new Set(['shipyard'])

/**
 * Field-by-field checks for each table, so a damaged record is never restored.
 * `checkpoint` and `payload` are `unknown` and may be absent: JSON drops undefined values.
 */
const ROW_CHECKS: Record<DataTableName | 'progress', (r: Row) => boolean> = {
  profiles: (r) =>
    isString(r.nickname) && (r.classId === null || isString(r.classId)) && isNumber(r.createdAt),
  progress: (r) =>
    isString(r.profileId) &&
    isString(r.missionId) &&
    ['not-started', 'in-progress', 'solved'].includes(r.status as string) &&
    [0, 1, 2, 3].includes(r.stars as number) &&
    Array.isArray(r.predictions) &&
    r.predictions.every(
      (p) =>
        isObject(p) &&
        isString(p.questionId) &&
        typeof p.correct === 'boolean' &&
        (p.answer === undefined || (typeof p.answer === 'string' && METALS.includes(p.answer))),
    ) &&
    isNumber(r.updatedAt),
  classes: (r) =>
    isString(r.name) &&
    isStringArray(r.nicknames) &&
    isNumber(r.createdAt) &&
    (r.missionIds === undefined ||
      (isStringArray(r.missionIds) &&
        new Set(r.missionIds).size === r.missionIds.length &&
        r.missionIds.every((id) => RETIRED_MISSIONS.has(id)))) &&
    (r.experimentIds === undefined ||
      (isStringArray(r.experimentIds) &&
        new Set(r.experimentIds).size === r.experimentIds.length &&
        r.experimentIds.every((id) => isOfficialExperimentId(id)))) &&
    (r.hintsEnabled === undefined || typeof r.hintsEnabled === 'boolean'),
  results: (r) => isString(r.classId) && isString(r.nickname) && isNumber(r.importedAt),
}

const CLASS_PROFILE_RE = /^student:.{1,172}$/

/**
 * Lab sessions are accepted only in v4+ files, only for official experiments,
 * only for a profile the backup itself carries (or Explore), at most one per
 * learner and lab, and only when the lab's own checkpoint reader accepts them —
 * the same check that guards loading. Nothing is upgraded to complete here.
 */
function validSessions(value: unknown, fileVersion: number, profiles: Row[]): boolean {
  if (fileVersion < 4 || !Array.isArray(value)) return false
  const profileIds = new Set(profiles.map((p) => p.id))
  const seen = new Set<string>()
  for (const row of value) {
    if (!isObject(row) || !isString(row.profileId) || !isString(row.experimentId)) return false
    const { profileId, experimentId } = row
    if (profileId !== 'explore' && !(CLASS_PROFILE_RE.test(profileId) && profileIds.has(profileId))) return false
    if (!isOfficialExperimentId(experimentId)) return false
    const def = experimentDefFor(experimentId)
    if (!def || fromSessionCheckpoint(row.checkpoint, def) === null) return false
    const key = experimentSessionKey(profileId, experimentId)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}

/**
 * Field notes are accepted only in v6+ files, only for a profile the backup
 * carries (or Explore), each through the same contract the store uses (so no
 * photo or model result can arrive), and at most once per learner and id —
 * a repeated record would otherwise look like extra evidence.
 */
function validFieldNotes(value: unknown, fileVersion: number, profiles: Row[]): boolean {
  if (fileVersion < 6 || !Array.isArray(value)) return false
  const profileIds = new Set(profiles.map((p) => p.id))
  const seen = new Set<string>()
  for (const row of value) {
    const r = validFieldObservation(row)
    if (!r || (row as Row).version !== 2) return false
    if (r.profileId !== 'explore' && !(CLASS_PROFILE_RE.test(r.profileId) && profileIds.has(r.profileId))) return false
    const key = fieldKey(r)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}

const APPLICATION_IDS: readonly string[] = Object.keys(CHALLENGE_DECISIONS)

/**
 * Application decisions are accepted only in v7+ files, only for a known
 * challenge, only for a profile the backup carries (or Explore), at most one
 * per learner and challenge, and only through the same record validator the
 * store uses on load.
 */
function validTownChallenges(value: unknown, fileVersion: number, profiles: Row[]): boolean {
  if (fileVersion < 7 || !Array.isArray(value)) return false
  const profileIds = new Set(profiles.map((p) => p.id))
  const seen = new Set<string>()
  for (const row of value) {
    if (!isObject(row) || !isString(row.profileId) || !isObject(row.record)) return false
    const { profileId } = row
    const challengeId = row.record.challengeId
    if (!isString(challengeId) || !APPLICATION_IDS.includes(challengeId)) return false
    if (profileId !== 'explore' && !(CLASS_PROFILE_RE.test(profileId) && profileIds.has(profileId))) return false
    if (validTownChallengeRecord(row.record, challengeId) === null) return false
    const key = townChallengeKey(profileId, challengeId)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}

/** Game records are accepted only from the file version that added them, once per learner the backup carries (or Explore), through the game's own check. */
function validGames(value: unknown, fileVersion: number, since: number, profiles: Row[], read: (value: unknown) => unknown): boolean {
  if (fileVersion < since || !Array.isArray(value)) return false
  const profileIds = new Set(profiles.map((p) => p.id))
  const seen = new Set<string>()
  for (const row of value) {
    if (!isObject(row) || !isString(row.profileId) || seen.has(row.profileId)) return false
    if (row.profileId !== 'explore' && !(CLASS_PROFILE_RE.test(row.profileId) && profileIds.has(row.profileId))) return false
    if (!read(row.record)) return false
    seen.add(row.profileId)
  }
  return true
}

/** Reads a backup file's text. Never touches the database. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_CHARS) return { ok: false, error: strings.backup.tooLarge }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: strings.backup.notBackup }
  }
  if (
    !isObject(raw) ||
    raw.format !== BACKUP_FORMAT ||
    !Number.isInteger(raw.schemaVersion) ||
    (raw.schemaVersion as number) < 1
  ) {
    return { ok: false, error: strings.backup.notBackup }
  }
  if ((raw.schemaVersion as number) > BACKUP_FILE_VERSION) return { ok: false, error: strings.backup.newer }

  const data = raw.data
  if (!isObject(data)) return { ok: false, error: strings.backup.damaged }
  for (const table of tablesFor(raw.schemaVersion as number)) {
    const rows = data[table]
    if (!Array.isArray(rows)) return { ok: false, error: strings.backup.damaged }
    for (const row of rows) {
      if (
        !isObject(row) ||
        !isString(row.id) ||
        !Number.isInteger(row.schemaVersion) ||
        (row.schemaVersion as number) < 1 ||
        (row.schemaVersion as number) > (raw.schemaVersion as number) ||
        !ROW_CHECKS[table as DataTableName | 'progress'](row) ||
        (table === 'classes' &&
          row.schemaVersion === 2 &&
          (!isStringArray(row.missionIds) || typeof row.hintsEnabled !== 'boolean')) ||
        (table === 'classes' && (raw.schemaVersion as number) >= 5 && !isStringArray(row.experimentIds))
      ) {
        return { ok: false, error: strings.backup.damaged }
      }
    }
  }
  if (data.experimentSessions !== undefined && !validSessions(data.experimentSessions, raw.schemaVersion as number, data.profiles as Row[])) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.fieldObservations !== undefined && !validFieldNotes(data.fieldObservations, raw.schemaVersion as number, data.profiles as Row[])) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.townChallenges !== undefined && !validTownChallenges(data.townChallenges, raw.schemaVersion as number, data.profiles as Row[])) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.voyages !== undefined && !validGames(data.voyages, raw.schemaVersion as number, 7, data.profiles as Row[], readVoyage)) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.foundries !== undefined && !validGames(data.foundries, raw.schemaVersion as number, 7, data.profiles as Row[], (x) => readFoundry(x, foundryDef))) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.bays !== undefined && !validGames(data.bays, raw.schemaVersion as number, 7, data.profiles as Row[], (x) => readBay(x, bayDef))) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.markets !== undefined && !validGames(data.markets, raw.schemaVersion as number, 7, data.profiles as Row[], (x) => readMarket(x, marketDef))) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.studios !== undefined && !validGames(data.studios, raw.schemaVersion as number, 7, data.profiles as Row[], (x) => readStudio(x, studioDef))) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (data.platings !== undefined && !validGames(data.platings, raw.schemaVersion as number, 7, data.profiles as Row[], (x) => readPlating(x, platingDef))) {
    return { ok: false, error: strings.backup.damaged }
  }
  if (raw.settings !== undefined) {
    const settings = raw.settings
    if (
      !isObject(settings) ||
      Object.keys(settings).length !== 1 ||
      parseTier(settings.renderTier as string) === null
    ) {
      return { ok: false, error: strings.backup.damaged }
    }
  }
  // Integrity: v3 files must carry a matching checksum. v1/v2 files predate
  // it and rely on the structural checks above (see docs/storage.md).
  if (
    (raw.schemaVersion as number) >= 3 &&
    (typeof raw.checksum !== 'string' || raw.checksum !== backupChecksum(raw as unknown as BackupFile))
  ) {
    return { ok: false, error: strings.backup.checksumMismatch }
  }
  try {
    return { ok: true, backup: migrateBackup(raw as unknown as BackupFile) }
  } catch {
    return { ok: false, error: strings.backup.damaged }
  }
}

/**
 * Replaces all three data tables with the backup, in one transaction: all or
 * nothing. A v4+ backup also replaces this device's official lab sessions, and
 * a v6+ backup its field notes, and a v7+ backup its application decisions; an older backup leaves what it lacks exactly
 * as it is.
 */
export async function restoreBackup(backup: BackupFile, database: RustCoastDb = db): Promise<void> {
  // Defense in depth: re-verify integrity before touching any table, so a
  // tampered or hand-assembled object can never alter current data.
  if (backup.checksum !== undefined && backup.checksum !== backupChecksum(backup)) {
    throw new Error('backup checksum mismatch')
  }
  const sessions = backup.data.experimentSessions
  const fieldNotes = backup.data.fieldObservations
  const applications = backup.data.townChallenges
  const voyages = backup.data.voyages
  const foundries = backup.data.foundries
  const bays = backup.data.bays
  const markets = backup.data.markets
  const studios = backup.data.studios
  const platings = backup.data.platings
  const { profiles, classes, results, meta } = database
  await database.transaction('rw', [profiles, classes, results, meta], async () => {
    await Promise.all([profiles.clear(), classes.clear(), results.clear()])
    await profiles.bulkPut(backup.data.profiles)
    await classes.bulkPut(backup.data.classes)
    await results.bulkPut(backup.data.results)
    if (sessions !== undefined) {
      await meta.where('key').startsWith(SESSION_KEY_PREFIX).delete()
      await meta.bulkPut(
        sessions.map((s) => ({ key: experimentSessionKey(s.profileId, s.experimentId), value: s.checkpoint, schemaVersion: SCHEMA_VERSION })),
      )
    }
    if (fieldNotes !== undefined) {
      // Replace, never merge: restoring the same file twice gives the same notes (no duplicate evidence).
      await meta.where('key').startsWith(FIELD_KEY_PREFIX).delete()
      await meta.bulkPut(fieldNotes.map((r) => ({ key: fieldKey(r), value: r, schemaVersion: SCHEMA_VERSION })))
    }
    if (applications !== undefined) {
      // Replace, never merge (this also clears a not-yet-migrated legacy key).
      await meta.where('key').startsWith(TOWN_CHALLENGE_KEY_PREFIX).delete()
      await meta.bulkPut(
        applications.map((a) => ({ key: townChallengeKey(a.profileId, a.record.challengeId), value: a.record, schemaVersion: SCHEMA_VERSION })),
      )
    }
    if (voyages !== undefined) {
      await meta.where('key').startsWith(VOYAGE_KEY_PREFIX).delete()
      await meta.bulkPut(voyages.map((x) => ({ key: voyageKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
    if (foundries !== undefined) {
      await meta.where('key').startsWith(FOUNDRY_KEY_PREFIX).delete()
      await meta.bulkPut(foundries.map((x) => ({ key: foundryKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
    if (bays !== undefined) {
      await meta.where('key').startsWith(BAY_KEY_PREFIX).delete()
      await meta.bulkPut(bays.map((x) => ({ key: bayKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
    if (markets !== undefined) {
      await meta.where('key').startsWith(MARKET_KEY_PREFIX).delete()
      await meta.bulkPut(markets.map((x) => ({ key: marketKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
    if (studios !== undefined) {
      await meta.where('key').startsWith(STUDIO_KEY_PREFIX).delete()
      await meta.bulkPut(studios.map((x) => ({ key: studioKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
    if (platings !== undefined) {
      await meta.where('key').startsWith(PLATING_KEY_PREFIX).delete()
      await meta.bulkPut(platings.map((x) => ({ key: platingKey(x.profileId), value: x.record, schemaVersion: SCHEMA_VERSION })))
    }
  })
}

export interface BackupPreview {
  profiles: number
  classes: number
  results: number
  profileNames: string[]
  exportedAt: string
  schemaVersion: number
  /** Official lab sessions in the file; null when the file predates them (device sessions are then kept). */
  labSessions: number | null
  /** Field Scan notes in the file; null when the file predates them (device notes are then kept). */
  fieldNotes: number | null
  /** Application decisions in the file; null when the file predates them (device decisions are then kept). */
  applications: number | null
}

/** Safe metadata shown before a restore replaces anything: who, when, how much — never row contents. */
export function backupPreview(backup: BackupFile): BackupPreview {
  const { profiles, classes, results } = backup.data
  return {
    profiles: profiles.length,
    classes: classes.length,
    results: results.length,
    profileNames: profiles.map((r) => r.nickname),
    exportedAt: backup.exportedAt,
    schemaVersion: backup.schemaVersion,
    labSessions: backup.data.experimentSessions?.length ?? null,
    fieldNotes: backup.data.fieldObservations?.length ?? null,
    applications: backup.data.townChallenges?.length ?? null,
  }
}

export function previewNamesLabel(preview: BackupPreview): string {
  const shown = preview.profileNames.slice(0, 3).join(', ')
  const more = preview.profileNames.length > 3 ? ` ${strings.backup.previewMore(preview.profileNames.length - 3)}` : ''
  return strings.backup.previewProfiles(shown + more)
}

/** Human date for preview lines; empty string for an unparseable stored date. */
export function previewDateLabel(value: number | string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Deletes every local record (including device meta), then recreates the explore profile. */
export async function clearAllData(database: RustCoastDb = db): Promise<void> {
  const { profiles, classes, results, meta } = database
  await database.transaction('rw', [profiles, classes, results, meta], async () => {
    await Promise.all([profiles.clear(), classes.clear(), results.clear(), meta.clear()])
  })
  await ensureExploreProfile(database)
}

const pad = (n: number) => String(n).padStart(2, '0')

export function backupFileName(now: Date): string {
  // The proposal (§7.3) names the progress backup a .rustcoast file, like the
  // class-pack and result files. The content is unchanged JSON in the versioned
  // backup format, and older `.json` backups still load: the parser checks the
  // content, never the extension.
  return `rust-coast-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.rustcoast`
}
