// V3.1 C08: Field Scan notes in .rustcoast backups (file v6). Learner
// isolation, older-file compatibility and no duplicate task evidence.
import { beforeEach, describe, expect, it } from 'vitest'
import { BACKUP_FILE_VERSION, backupChecksum, backupPreview, exportBackup, parseBackup, restoreBackup, type BackupFile } from './backup'
import { db } from './db'
import { loadFieldObservations, saveFieldObservation } from './fieldObservations'
import { putRecord } from './records'
import { loadTaskEvidence } from './tasks'
import { projectTasks } from '../tasks/projection'
import type { FieldObservationRecord } from '../tasks/fieldObservation'

const CLASS_PROFILE = 'student:c1:ama'

const note = (over: Partial<FieldObservationRecord> = {}): FieldObservationRecord => ({
  version: 2,
  id: 'obs-1',
  profileId: 'explore',
  taskId: 'field:visible-corrosion',
  tags: ['visible-corrosion'],
  provenance: 'field-manual',
  description: 'TEST: orange flakes on a gate',
  confirmed: true,
  relatedExperimentId: 'corrosion-exposure',
  photo: null,
  classification: null,
  createdAt: 1,
  ...over,
})

async function seedLearners() {
  await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
  await putRecord('profiles', { id: CLASS_PROFILE, nickname: 'Ama', classId: 'c1', createdAt: 2 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['corrosion-exposure'], hintsEnabled: true, createdAt: 3 })
}

function parsed(text: string): BackupFile {
  const r = parseBackup(text)
  if (!r.ok) throw new Error(r.error)
  return r.backup
}

/** Re-sign a hand-edited file the way a real export would. */
function signed(file: BackupFile): string {
  return JSON.stringify({ ...file, checksum: backupChecksum(file) })
}

const fieldTask = async (scope: string, id: string) =>
  projectTasks(await loadTaskEvidence(scope)).tasks.find((t) => t.id === id)!

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('.rustcoast v6 carries Field Scan notes (C08)', () => {
  it('exports every learner’s notes as words and ticks only, and restores them in their own scopes', async () => {
    await seedLearners()
    await saveFieldObservation(note())
    await saveFieldObservation(note({ id: 'obs-2', profileId: CLASS_PROFILE, taskId: 'field:protective-coating', tags: ['protective-coating'] }))
    const text = await exportBackup()
    const file = JSON.parse(text) as BackupFile
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(BACKUP_FILE_VERSION).toBe(13)
    expect(file.data.fieldObservations!.map((r) => `${r.profileId}/${r.id}`)).toEqual(['explore/obs-1', `${CLASS_PROFILE}/obs-2`])
    expect(text).not.toMatch(/data:image|blob:/)
    expect(file.data.fieldObservations!.every((r) => r.photo === null && r.classification === null)).toBe(true)

    await db.delete()
    await db.open()
    await restoreBackup(parsed(text))
    expect((await loadFieldObservations('explore')).map((r) => r.id)).toEqual(['obs-1'])
    expect((await loadFieldObservations(CLASS_PROFILE)).map((r) => r.id)).toEqual(['obs-2'])
    // Class isolation: each learner's task follows only their own note.
    expect((await fieldTask('explore', 'field:visible-corrosion')).status).toBe('done')
    expect((await fieldTask('explore', 'field:protective-coating')).status).toBe('not-started')
    expect((await fieldTask(CLASS_PROFILE, 'field:protective-coating')).status).toBe('done')
    expect((await fieldTask(CLASS_PROFILE, 'field:visible-corrosion')).status).toBe('not-started')
  })

  it('restoring the same backup twice, or saving a note again, never adds evidence', async () => {
    await seedLearners()
    await saveFieldObservation(note())
    const text = await exportBackup()
    await restoreBackup(parsed(text))
    await restoreBackup(parsed(text))
    await saveFieldObservation(note({ description: 'TEST: same note, edited' }))
    const task = await fieldTask('explore', 'field:visible-corrosion')
    expect(task.evidence).toHaveLength(1)
    expect(await loadFieldObservations('explore')).toHaveLength(1)
    // The six official investigations are untouched by field work.
    expect(projectTasks(await loadTaskEvidence('explore')).official.completed).toBe(0)
  })

  it('restore replaces this device’s notes; it does not merge them', async () => {
    await seedLearners()
    await saveFieldObservation(note())
    const text = await exportBackup()
    await saveFieldObservation(note({ id: 'later', description: 'TEST: written after the backup' }))
    await restoreBackup(parsed(text))
    expect((await loadFieldObservations('explore')).map((r) => r.id)).toEqual(['obs-1'])
  })

  it('an older v5 backup restores and keeps this device’s field notes as they are', async () => {
    await seedLearners()
    const current = JSON.parse(await exportBackup()) as BackupFile
    const { fieldObservations: _f, voyages: _v, foundries: _fo, bays: _b, markets: _m, studios: _s, platings: _pl, townChallenges: _t, ...v5data } = current.data
    void _f
    void _v
    void _t
    const v5 = { ...current, schemaVersion: 5, data: v5data } as BackupFile
    await saveFieldObservation(note())
    const backup = parsed(signed(v5))
    expect(backup.schemaVersion).toBe(13)
    expect(backup.data.fieldObservations).toBeUndefined()
    expect(backupPreview(backup).fieldNotes).toBeNull()
    await restoreBackup(backup)
    expect((await loadFieldObservations('explore')).map((r) => r.id)).toEqual(['obs-1'])
  })

  it('refuses damaged, duplicated, foreign-scope or photo/model-carrying notes', async () => {
    await seedLearners()
    await saveFieldObservation(note())
    const base = JSON.parse(await exportBackup()) as BackupFile
    const withNotes = (notes: unknown[]) => signed({ ...base, data: { ...base.data, fieldObservations: notes as FieldObservationRecord[] } })
    const bad = (text: string) => expect(parseBackup(text).ok).toBe(false)
    bad(withNotes([note(), note()]))
    bad(withNotes([note({ profileId: 'student:other:zz' })]))
    bad(withNotes([note({ description: '' })]))
    bad(withNotes([{ ...note(), photo: { version: 1, id: 'p', consentedAt: 1, mimeType: 'image/jpeg', byteLength: 10, width: 1, height: 1, metadataStripped: true, includeInBackup: true } }]))
    bad(
      withNotes([
        {
          ...note({ provenance: 'field-photo' }),
          classification: { version: 1, model: { id: 'TEST', version: '0' }, suggestedLabel: 'TEST', confidence: 0.9, uncertainty: 'low', producedAt: 1, learner: { response: 'agree', ownLabel: null } },
        },
      ]),
    )
    // Notes inside an older-version file are not accepted.
    bad(signed({ ...base, schemaVersion: 5, data: { ...base.data, voyages: undefined, foundries: undefined, bays: undefined, markets: undefined, studios: undefined, platings: undefined, fieldObservations: [note()] } }))
    // The same id under two learners is two separate notes.
    expect(parseBackup(withNotes([note(), note({ profileId: CLASS_PROFILE })])).ok).toBe(true)
  })

  it('an A15 version 1 note on this device loads and exports as version 2', async () => {
    const { photo: _p, classification: _c, ...rest } = note()
    void _p
    void _c
    await db.meta.put({ key: 'fieldObservation:explore:obs-1', value: { ...rest, version: 1, photoId: null }, schemaVersion: 4 })
    expect((await loadFieldObservations('explore'))[0]).toEqual(note())
    const file = JSON.parse(await exportBackup()) as BackupFile
    expect(file.data.fieldObservations).toEqual([note()])
  })
})
