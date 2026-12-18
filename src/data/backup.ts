import { missions } from '../content/missions'
import { strings } from '../content/strings'
import { db, type RustCoastDb } from './db'
import {
  SCHEMA_VERSION,
  type ClassRecord,
  type DataTableName,
  type MissionProgress,
  type Profile,
  type ResultRecord,
} from './schema'

export const BACKUP_FORMAT = 'rust-coast-backup'

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  schemaVersion: number
  exportedAt: string
  data: {
    profiles: Profile[]
    progress: MissionProgress[]
    classes: ClassRecord[]
    results: ResultRecord[]
  }
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: string }

const TABLES: readonly DataTableName[] = ['profiles', 'progress', 'classes', 'results']

/** Version 1 stored classes without assignments or a hint policy. Keep old backups importable. */
const MIGRATIONS: Record<number, (b: BackupFile) => BackupFile> = {
  1: (b) => ({
    ...b,
    schemaVersion: 2,
    data: {
      profiles: b.data.profiles.map((r) => ({ ...r, schemaVersion: 2 })),
      progress: b.data.progress.map((r) => ({ ...r, schemaVersion: 2 })),
      classes: b.data.classes.map((r) => ({
        ...r,
        schemaVersion: 2,
        missionIds: Array.isArray((r as ClassRecord & { missionIds?: string[] }).missionIds)
          ? (r as ClassRecord).missionIds
          : [],
        hintsEnabled: typeof (r as ClassRecord & { hintsEnabled?: unknown }).hintsEnabled === 'boolean'
          ? (r as ClassRecord).hintsEnabled
          : true,
      })),
      results: b.data.results.map((r) => ({ ...r, schemaVersion: 2 })),
    },
  }),
}

function migrateBackup(b: BackupFile): BackupFile {
  let current = b
  while (current.schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[current.schemaVersion]
    if (!step) throw new Error(`No migration from version ${current.schemaVersion}`)
    current = step(current)
  }
  return current
}

/** Every data table, as pretty-printed JSON. The meta table is device-only and never backed up. */
export async function exportBackup(database: RustCoastDb = db, now: Date = new Date()): Promise<string> {
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data: {
      profiles: await database.profiles.toArray(),
      progress: await database.progress.toArray(),
      classes: await database.classes.toArray(),
      results: await database.results.toArray(),
    },
  }
  return JSON.stringify(file, null, 2)
}

type Row = Record<string, unknown>

const isObject = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStringArray = (v: unknown) => Array.isArray(v) && v.every(isString)
const METALS = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const PLAYABLE_MISSIONS = new Set(missions.map((mission) => mission.id))

/**
 * Field-by-field checks for each table, so a damaged record is never restored.
 * `checkpoint` and `payload` are `unknown` and may be absent: JSON drops undefined values.
 */
const ROW_CHECKS: Record<DataTableName, (r: Row) => boolean> = {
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
        r.missionIds.every((id) => PLAYABLE_MISSIONS.has(id)))) &&
    (r.hintsEnabled === undefined || typeof r.hintsEnabled === 'boolean'),
  results: (r) => isString(r.classId) && isString(r.nickname) && isNumber(r.importedAt),
}

/** Reads a backup file's text. Never touches the database. */
export function parseBackup(text: string): ParseResult {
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
  if ((raw.schemaVersion as number) > SCHEMA_VERSION) return { ok: false, error: strings.backup.newer }

  const data = raw.data
  if (!isObject(data)) return { ok: false, error: strings.backup.damaged }
  for (const table of TABLES) {
    const rows = data[table]
    if (!Array.isArray(rows)) return { ok: false, error: strings.backup.damaged }
    for (const row of rows) {
      if (
        !isObject(row) ||
        !isString(row.id) ||
        !Number.isInteger(row.schemaVersion) ||
        (row.schemaVersion as number) < 1 ||
        (row.schemaVersion as number) > (raw.schemaVersion as number) ||
        !ROW_CHECKS[table](row) ||
        (table === 'classes' &&
          row.schemaVersion === 2 &&
          (!isStringArray(row.missionIds) || typeof row.hintsEnabled !== 'boolean'))
      ) {
        return { ok: false, error: strings.backup.damaged }
      }
    }
  }
  try {
    return { ok: true, backup: migrateBackup(raw as unknown as BackupFile) }
  } catch {
    return { ok: false, error: strings.backup.damaged }
  }
}

/** Replaces all four data tables with the backup, in one transaction: all or nothing. */
export async function restoreBackup(backup: BackupFile, database: RustCoastDb = db): Promise<void> {
  const { profiles, progress, classes, results } = database
  await database.transaction('rw', [profiles, progress, classes, results], async () => {
    await Promise.all([profiles.clear(), progress.clear(), classes.clear(), results.clear()])
    await profiles.bulkPut(backup.data.profiles)
    await progress.bulkPut(backup.data.progress)
    await classes.bulkPut(backup.data.classes)
    await results.bulkPut(backup.data.results)
  })
}

const pad = (n: number) => String(n).padStart(2, '0')

export function backupFileName(now: Date): string {
  // The proposal (§7.3) names the progress backup a .rustcoast file, like the
  // class-pack and result files. The content is unchanged JSON in the versioned
  // backup format, and older `.json` backups still load: the parser checks the
  // content, never the extension.
  return `rust-coast-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.rustcoast`
}
