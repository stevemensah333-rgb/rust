import { beforeEach, describe, expect, it } from 'vitest'
import { strings } from '../content/strings'
import {
  BACKUP_FILE_VERSION,
  BACKUP_FORMAT,
  MAX_BACKUP_CHARS,
  backupChecksum,
  backupFileName,
  backupPreview,
  clearAllData,
  exportBackup,
  parseBackup,
  previewDateLabel,
  previewNamesLabel,
  restoreBackup,
  type BackupFile,
} from './backup'
import { db } from './db'
import { putRecord } from './records'
import { SCHEMA_VERSION } from './schema'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

async function seed() {
  await putRecord('profiles', { id: 'p1', nickname: 'Ama', classId: 'c1', createdAt: 1 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['corrosion-exposure'], hintsEnabled: true, createdAt: 3 })
  await putRecord('results', { id: 'r1', classId: 'c1', nickname: 'Ama', importedAt: 4, payload: { a: 1 } })
  await db.meta.put({ key: 'note', value: 'x', schemaVersion: SCHEMA_VERSION })
}

async function snapshot() {
  return {
    profiles: await db.profiles.toArray(),
    classes: await db.classes.toArray(),
    results: await db.results.toArray(),
  }
}

function parsed(text: string): BackupFile {
  const r = parseBackup(text)
  if (!r.ok) throw new Error(r.error)
  return r.backup
}

describe('backup', () => {
  it('round-trips every table through export, parse and restore', async () => {
    await seed()
    const before = await snapshot()
    const text = await exportBackup()
    await Promise.all([db.profiles.clear(), db.classes.clear(), db.results.clear()])
    await restoreBackup(parsed(text))
    expect(await snapshot()).toEqual(before)
  })

  it('leaves device meta and retired mission progress out of the backup (lab sessions are carried separately)', async () => {
    await seed()
    const file = JSON.parse(await exportBackup())
    expect(file.format).toBe(BACKUP_FORMAT)
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(Object.keys(file.data).sort()).toEqual(['bays', 'classes', 'experimentSessions', 'fieldObservations', 'foundries', 'markets', 'platings', 'profiles', 'results', 'studios', 'townChallenges', 'voyages'])
    expect(file.data.experimentSessions).toEqual([])
    expect(file.data.fieldObservations).toEqual([])
    expect(file.data.townChallenges).toEqual([])
    expect(JSON.stringify(file)).not.toContain('"note"')
  })

  it('rejects non-JSON, wrong format and missing version with notBackup', () => {
    for (const text of [
      'not json',
      '{"nope":1}',
      JSON.stringify({ format: 'other', schemaVersion: 1, data: {} }),
      JSON.stringify({ format: BACKUP_FORMAT, data: {} }),
      JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 0, data: {} }),
      'null',
    ]) {
      expect(parseBackup(text)).toEqual({ ok: false, error: strings.backup.notBackup })
    }
  })

  it('rejects a newer schemaVersion with newer', async () => {
    const file = JSON.parse(await exportBackup())
    file.schemaVersion = BACKUP_FILE_VERSION + 1
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.newer })
  })

  it('rejects a record without schemaVersion with damaged', async () => {
    await seed()
    const file = JSON.parse(await exportBackup())
    delete file.data.profiles[0].schemaVersion
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.damaged })

    const noTable = JSON.parse(await exportBackup())
    delete noTable.data.results
    expect(parseBackup(JSON.stringify(noTable))).toEqual({ ok: false, error: strings.backup.damaged })
  })

  it.each([
    ['profiles', (r: Record<string, unknown>): void => { delete r.nickname }],
    ['profiles', (r: Record<string, unknown>): void => { r.classId = 5 }],
    ['classes', (r: Record<string, unknown>): void => { r.experimentIds = ['shipyard'] }],
    ['classes', (r: Record<string, unknown>): void => { delete r.experimentIds }],
    ['classes', (r: Record<string, unknown>): void => { delete r.nicknames }],
    ['classes', (r: Record<string, unknown>): void => { r.nicknames = [1, 2] }],
    ['results', (r: Record<string, unknown>): void => { r.importedAt = 'yesterday' }],
    ['results', (r: Record<string, unknown>): void => { delete r.classId }],
  ] as const)('rejects a %s record with a missing or mistyped field', async (table, damage) => {
    await seed()
    const file = JSON.parse(await exportBackup())
    damage(file.data[table][0])
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.damaged })
  })

  it('accepts its own export when a result payload is undefined', async () => {
    // JSON drops keys whose value is undefined, so these fields vanish on export.
    await putRecord('results', { id: 'r2', classId: 'c1', nickname: 'Ama', importedAt: 1, payload: undefined })
    expect(parseBackup(await exportBackup()).ok).toBe(true)
  })

  it('rejects a record whose schemaVersion is newer than the file', async () => {
    await seed()
    const file = JSON.parse(await exportBackup())
    file.data.classes[0].schemaVersion = SCHEMA_VERSION + 60
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.damaged })
  })

  it('restore replaces existing data rather than merging', async () => {
    await seed()
    const text = await exportBackup()
    await putRecord('profiles', { id: 'extra', nickname: 'Kofi', classId: null, createdAt: 9 })
    await restoreBackup(parsed(text))
    expect(await db.profiles.get('extra')).toBeUndefined()
    expect(await db.profiles.count()).toBe(1)
  })

  it('restore leaves data untouched when the file is rejected', async () => {
    await seed()
    const before = await snapshot()
    const bad = parsed(await exportBackup())
    bad.data.profiles = [{ ...bad.data.profiles[0]!, id: 'new' }]
    // A class row without an id makes the write fail part-way through.
    bad.data.classes = [{ ...bad.data.classes[0]!, id: undefined as unknown as string }]
    await expect(restoreBackup(bad)).rejects.toThrow()
    expect(await snapshot()).toEqual(before)
  })

  it('migrates a valid version 1 backup, giving its class all six official labs', () => {
    const legacy = {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date(1).toISOString(),
      data: {
        profiles: [{ id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1, schemaVersion: 1 }],
        progress: [],
        classes: [{ id: 'class-legacy-123', name: 'Year 9', nicknames: ['Ama'], createdAt: 2, schemaVersion: 1 }],
        results: [],
      },
    }
    const migrated = parseBackup(JSON.stringify(legacy))
    expect(migrated.ok).toBe(true)
    if (migrated.ok) {
      expect(migrated.backup.schemaVersion).toBe(BACKUP_FILE_VERSION)
      expect(migrated.backup.data.profiles[0]?.schemaVersion).toBe(SCHEMA_VERSION)
      expect(migrated.backup.data.classes[0]).toMatchObject({ schemaVersion: SCHEMA_VERSION, experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: true })
      expect(migrated.backup.data.classes[0]).not.toHaveProperty('missionIds')
    }
  })

  it('exports a current-version file with a verifiable checksum and the render setting', async () => {
    await seed()
    const file = JSON.parse(await exportBackup()) as BackupFile
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(file.checksum).toBe(backupChecksum(file))
    expect(file.settings?.renderTier).toBeDefined()
    expect(parseBackup(JSON.stringify(file)).ok).toBe(true)
  })

  it('rejects a tampered v3 backup with checksumMismatch, before any restore', async () => {
    await seed()
    const file = JSON.parse(await exportBackup())
    file.data.profiles[0].nickname = 'Mallory'
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.checksumMismatch })

    const stripped = JSON.parse(await exportBackup())
    delete stripped.checksum
    expect(parseBackup(JSON.stringify(stripped))).toEqual({ ok: false, error: strings.backup.checksumMismatch })
  })

  it('restoreBackup itself re-verifies the checksum and leaves data untouched', async () => {
    await seed()
    const before = await snapshot()
    const tampered = parsed(await exportBackup())
    tampered.data.profiles[0] = { ...tampered.data.profiles[0]!, nickname: 'Mallory' }
    await expect(restoreBackup(tampered)).rejects.toThrow('checksum mismatch')
    expect(await snapshot()).toEqual(before)
  })

  it('rejects an oversized file with tooLarge before parsing', () => {
    expect(parseBackup('x'.repeat(MAX_BACKUP_CHARS + 1))).toEqual({ ok: false, error: strings.backup.tooLarge })
  })

  it('rejects a backup whose settings carry an unknown tier', async () => {
    await seed()
    const file = JSON.parse(await exportBackup())
    file.settings = { renderTier: 'ultra' }
    // Recompute so only the settings validation can reject it.
    file.checksum = backupChecksum(file)
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.damaged })
  })

  it('migrates a version 2 backup to the current version, dropping retired mission progress and results', async () => {
    // Shaped exactly as the v2 exporter wrote: records stamped 2, classes
    // with missionIds/hintsEnabled, no checksum, no settings.
    const v2 = {
      format: BACKUP_FORMAT,
      schemaVersion: 2,
      exportedAt: new Date(2).toISOString(),
      data: {
        profiles: [{ id: 'p1', nickname: 'Ama', classId: 'c1', createdAt: 1, schemaVersion: 2 }],
        progress: [
          {
            id: 'p1:shipyard', profileId: 'p1', missionId: 'shipyard', status: 'solved', stars: 2,
            checkpoint: { step: 'run' }, predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }],
            updatedAt: 5, schemaVersion: 2,
          },
        ],
        classes: [{ id: 'c1', name: '9B', nicknames: ['Ama'], missionIds: ['shipyard'], hintsEnabled: false, createdAt: 3, schemaVersion: 2 }],
        results: [{ id: 'r1', classId: 'c1', nickname: 'Ama', importedAt: 4, payload: { a: 1 }, schemaVersion: 2 }],
      },
    }
    const migrated = parseBackup(JSON.stringify(v2))
    expect(migrated.ok).toBe(true)
    if (migrated.ok) {
      expect(migrated.backup.schemaVersion).toBe(BACKUP_FILE_VERSION)
      expect(migrated.backup.checksum).toBe(backupChecksum(migrated.backup))
      // A pre-v4 file carries no lab sessions: the field stays absent, so restore keeps this device's.
      expect(migrated.backup.data.experimentSessions).toBeUndefined()
      expect(migrated.backup.data).not.toHaveProperty('progress')
      expect(migrated.backup.data.results).toEqual([])
      expect(migrated.backup.data.classes[0]).toMatchObject({ experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: false })
      await restoreBackup(migrated.backup)
      expect(await db.profiles.get('p1')).toMatchObject({ nickname: 'Ama', schemaVersion: SCHEMA_VERSION })
    }
  })

  it('previews safe metadata: names, counts, exported date', async () => {
    await seed()
    const file = parsed(await exportBackup())
    const preview = backupPreview(file)
    expect(preview).toMatchObject({
      profiles: 1,
      classes: 1,
      results: 1,
      profileNames: ['Ama'],
      exportedAt: file.exportedAt,
      schemaVersion: BACKUP_FILE_VERSION,
      labSessions: 0,
    })
    expect(previewNamesLabel(preview)).toContain('Profiles: Ama')
    // The export is stamped now, so expect its own year (a fixed year broke on 1 Jan 2027).
    expect(previewDateLabel(file.exportedAt)).toContain(String(new Date(file.exportedAt).getFullYear()))
    expect(previewDateLabel('not a date')).toBe('')
  })

  it('clearAllData wipes every table and recreates only the explore profile', async () => {
    await seed()
    await clearAllData()
    expect(await db.profiles.count()).toBe(1)
    expect(await db.profiles.get('explore')).toMatchObject({ nickname: 'Explorer', classId: null })
    expect(await db.profiles.get('p1')).toBeUndefined()
    expect(await db.classes.count()).toBe(0)
    expect(await db.results.count()).toBe(0)
    expect(await db.meta.count()).toBe(0)
  })

  it('backupFileName uses the local date', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('rust-coast-backup-2026-12-05.rustcoast')
  })
})
