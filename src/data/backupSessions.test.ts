// V3.1 C03: official lab sessions in .rustcoast backups (file v4).
// Fixtures drive the real lab definitions through the real reducer; nothing
// here asserts a scientific value.
import { beforeEach, describe, expect, it } from 'vitest'
import { strings } from '../content/strings'
import { experimentDefFor } from '../content/experimentDefs'
import { experimentReducer, initialExperimentState, toSessionCheckpoint, type ExperimentAction } from '../sim/experiment'
import { BACKUP_FILE_VERSION, backupChecksum, backupPreview, exportBackup, parseBackup, restoreBackup, type BackupFile } from './backup'
import { db } from './db'
import { loadExperimentSession, saveExperimentSession } from './experimentSessions'
import { putRecord } from './records'
import { SCHEMA_VERSION } from './schema'
import { evaluateCompletion } from '../sim/completion'
import { completeOfficially } from '../test/completionKit'

const exp1 = experimentDefFor('corrosion-exposure')!
const exp4 = experimentDefFor('poly-coat')!
const CLASS_PROFILE = 'student:c1:ama'

const run = (def: typeof exp1, actions: ExperimentAction[]) =>
  actions.reduce((s, a) => experimentReducer(s, a, def), initialExperimentState(def))

/** Exp1 part-way: salt water set up, prediction made, trial run to the 15–20-minute look. */
const exp1Mid = () =>
  run(exp1, [
    { type: 'setVariable', id: 'medium', value: 'saltWater' },
    { type: 'next' },
    { type: 'predict', choiceId: 'peroxideSalt' },
    { type: 'next' },
    { type: 'advanceTime', minutes: 20 },
  ])

/** Exp4 at setup only. */
const exp4Setup = () => run(exp4, [])

async function seedLearners() {
  await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
  await putRecord('profiles', { id: CLASS_PROFILE, nickname: 'Ama', classId: 'c1', createdAt: 2 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['corrosion-exposure', 'fruit-juice-objective'], hintsEnabled: true, createdAt: 3 })
}

function parsed(text: string): BackupFile {
  const r = parseBackup(text)
  if (!r.ok) throw new Error(r.error)
  return r.backup
}

/** Re-sign a hand-edited file so only the session validator can reject it. */
function resigned(file: BackupFile): string {
  return JSON.stringify({ ...file, checksum: backupChecksum(file) })
}

async function wipeDevice() {
  await db.delete()
  await db.open()
}

beforeEach(wipeDevice)

describe('.rustcoast v4 carries official lab sessions (C03)', () => {
  it('device A → file → empty device B restores every learner’s lab attempt exactly', async () => {
    await seedLearners()
    await saveExperimentSession('explore', exp1Mid())
    await saveExperimentSession(CLASS_PROFILE, exp4Setup())
    const before = {
      explore: (await loadExperimentSession('explore', exp1)).state,
      cls: (await loadExperimentSession(CLASS_PROFILE, exp4)).state,
    }
    const text = await exportBackup()

    await wipeDevice()
    await restoreBackup(parsed(text))
    expect((await loadExperimentSession('explore', exp1)).state).toEqual(before.explore)
    expect((await loadExperimentSession(CLASS_PROFILE, exp4)).state).toEqual(before.cls)
  })

  it('keeps independent and class learners apart through the round trip', async () => {
    await seedLearners()
    await saveExperimentSession(CLASS_PROFILE, exp1Mid())
    const text = await exportBackup()
    await wipeDevice()
    await restoreBackup(parsed(text))
    expect((await loadExperimentSession(CLASS_PROFILE, exp1)).state.phase).toBe('run')
    expect((await loadExperimentSession('explore', exp1)).state.phase).toBe('setup')
  })

  it('restoring the same file twice gives the same device state (no duplicated attempts)', async () => {
    await seedLearners()
    await saveExperimentSession('explore', exp1Mid())
    const text = await exportBackup()
    await restoreBackup(parsed(text))
    const once = await db.meta.where('key').startsWith('experimentSession:').toArray()
    await restoreBackup(parsed(text))
    const twice = await db.meta.where('key').startsWith('experimentSession:').toArray()
    expect(twice).toEqual(once)
    expect(twice).toHaveLength(1)
  })

  it('a v4 restore replaces this device’s lab sessions (the preview counts them first)', async () => {
    await seedLearners()
    await saveExperimentSession('explore', exp1Mid())
    const text = await exportBackup()
    await saveExperimentSession('explore', exp4Setup()) // made after the backup
    const backup = parsed(text)
    expect(backupPreview(backup).labSessions).toBe(1)
    await restoreBackup(backup)
    expect(await db.meta.get('experimentSession:explore:poly-coat')).toBeUndefined()
    expect((await loadExperimentSession('explore', exp1)).state.phase).toBe('run')
  })

  it('restoring an older v3 file never erases lab sessions already on the device', async () => {
    await seedLearners()
    await saveExperimentSession('explore', exp1Mid())
    const v3: Record<string, unknown> = {
      format: 'rust-coast-backup',
      schemaVersion: 3,
      exportedAt: '2026-12-19T10:00:00.000Z',
      data: {
        profiles: [{ id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1, schemaVersion: 3 }],
        progress: [],
        classes: [],
        results: [],
      },
    }
    v3.checksum = backupChecksum(v3 as unknown as BackupFile)
    const backup = parsed(JSON.stringify(v3))
    expect(backupPreview(backup).labSessions).toBeNull()
    await restoreBackup(backup)
    expect((await loadExperimentSession('explore', exp1)).state.phase).toBe('run')
  })

  it('retired mission progress in an older v4 file is dropped and never becomes a lab session or completion', async () => {
    const v4: Record<string, unknown> = {
      format: 'rust-coast-backup',
      schemaVersion: 4,
      exportedAt: '2026-12-21T10:00:00.000Z',
      data: {
        profiles: [{ id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1, schemaVersion: 3 }],
        progress: [{ id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: 'solved', stars: 3, checkpoint: null, predictions: [], updatedAt: 9, schemaVersion: 3 }],
        classes: [],
        results: [],
        experimentSessions: [],
      },
    }
    v4.checksum = backupChecksum(v4 as unknown as BackupFile)
    const backup = parsed(JSON.stringify(v4))
    expect(backup.schemaVersion).toBe(13)
    expect(backup.data).not.toHaveProperty('progress')
    await restoreBackup(backup)
    expect((await loadExperimentSession('explore', experimentDefFor('fruit-juice-objective')!)).state.phase).toBe('setup')
  })

  it('leaves out a damaged on-device session instead of exporting it as evidence', async () => {
    await seedLearners()
    await db.meta.put({ key: 'experimentSession:explore:poly-coat', value: { version: 4, bogus: true }, schemaVersion: SCHEMA_VERSION })
    await saveExperimentSession('explore', exp1Mid())
    const file = JSON.parse(await exportBackup()) as BackupFile
    expect(file.data.experimentSessions?.map((s) => s.experimentId)).toEqual(['corrosion-exposure'])
  })

  describe('rejects unsafe session data as damaged (nothing is restored)', () => {
    async function exported(): Promise<BackupFile> {
      await seedLearners()
      await saveExperimentSession('explore', exp1Mid())
      return JSON.parse(await exportBackup()) as BackupFile
    }
    const damaged = { ok: false, error: strings.backup.damaged }

    it('a forged "complete" with no explanation done', async () => {
      const file = await exported()
      const forged = { ...exp1Mid(), phase: 'complete' as const, explainDone: false }
      file.data.experimentSessions![0]!.checkpoint = toSessionCheckpoint(forged)
      expect(parseBackup(resigned(file))).toEqual(damaged)
    })

    it('a session for a class profile the file does not carry', async () => {
      const file = await exported()
      file.data.experimentSessions![0]!.profileId = 'student:other:kofi'
      expect(parseBackup(resigned(file))).toEqual(damaged)
    })

    it('a non-official or legacy experiment id', async () => {
      const file = await exported()
      file.data.experimentSessions![0]!.experimentId = 'shipyard'
      expect(parseBackup(resigned(file))).toEqual(damaged)
    })

    it('two sessions for the same learner and lab', async () => {
      const file = await exported()
      file.data.experimentSessions!.push(file.data.experimentSessions![0]!)
      expect(parseBackup(resigned(file))).toEqual(damaged)
    })

    it('a sessions field inside a pre-v4 file', async () => {
      const file = await exported()
      file.schemaVersion = 3
      expect(parseBackup(resigned(file))).toEqual(damaged)
    })

    it('an edited session without re-signing fails the checksum', async () => {
      const file = await exported()
      file.data.experimentSessions![0]!.checkpoint.state.reflection = 'edited'
      expect(parseBackup(JSON.stringify(file))).toEqual({ ok: false, error: strings.backup.checksumMismatch })
    })
  })

  describe('canonical completion status through a backup (C04)', () => {
    it('an officially completed lab restores completed, and a partial one restores in progress', async () => {
      await seedLearners()
      await saveExperimentSession('explore', completeOfficially(exp1, { missFirst: [exp1.explanation[0]!.id] }))
      await saveExperimentSession(CLASS_PROFILE, completeOfficially(exp1, { only: ['water'] }))
      const text = await exportBackup()
      await wipeDevice()
      await restoreBackup(parsed(text))
      const done = (await loadExperimentSession('explore', exp1)).state
      const partial = (await loadExperimentSession(CLASS_PROFILE, exp1)).state
      expect(evaluateCompletion(exp1, done).status).toBe('completed')
      expect(done.phase).toBe('complete')
      expect(evaluateCompletion(exp1, partial).status).toBe('attempted')
      expect(partial.phase).toBe('observe')
    })

    it('a legacy "complete" from before C04 (one liquid plus the explanation) restores in progress, evidence kept', async () => {
      await seedLearners()
      const oneLiquid = completeOfficially(exp1, { only: ['water'] })
      // What the C01-era rule saved: phase complete after one trial and the explanation.
      const legacy = { ...oneLiquid, phase: 'complete' as const }
      await saveExperimentSession('explore', exp1Mid())
      const file = JSON.parse(await exportBackup()) as BackupFile
      file.data.experimentSessions![0]!.checkpoint = { ...toSessionCheckpoint(legacy), version: 4 } as unknown as ReturnType<typeof toSessionCheckpoint>
      await wipeDevice()
      await restoreBackup(parsed(resigned(file)))
      const restored = (await loadExperimentSession('explore', exp1)).state
      expect(restored.phase).toBe('observe')
      expect(evaluateCompletion(exp1, restored).complete).toBe(false)
      expect(restored.checkpoints).toEqual(oneLiquid.checkpoints)
      expect(restored.learnerObservations).toEqual(oneLiquid.learnerObservations)
    })
  })

  describe('Exp1 rules version 2: the trial stamp just round-trips (no file version change)', () => {
    const NOTE = 'fifteen-twenty-look'
    /** Exp1 as it was before rules version 2: what a learner's device saved until now. */
    const oldExp1 = {
      ...exp1,
      channels: exp1.channels.filter((c) => c.id !== NOTE),
      completion: {
        ...exp1.completion,
        rulesVersion: undefined,
        conditions: exp1.completion.conditions.map((c) => ({ ...c, evidence: c.evidence.filter((e) => e.channelId !== NOTE) })),
      },
    }
    const stampsOf = (s: { checkpoints: { kind: string; rulesVersion?: number }[] }) =>
      s.checkpoints.filter((c) => c.kind === 'trial').map((c) => c.rulesVersion)

    it('the backup file version is 13', () => {
      expect(BACKUP_FILE_VERSION).toBe(13)
    })

    it('stamped and unstamped sessions restore exactly, each learner kept apart', async () => {
      await seedLearners()
      const old = completeOfficially(oldExp1) // explore: completed before the change
      const fresh = completeOfficially(exp1, { only: ['water'] }) // class learner: a new, stamped trial
      await saveExperimentSession('explore', old)
      await saveExperimentSession(CLASS_PROFILE, fresh)
      const text = await exportBackup()
      await wipeDevice()
      await restoreBackup(parsed(text))
      const explore = (await loadExperimentSession('explore', exp1)).state
      const cls = (await loadExperimentSession(CLASS_PROFILE, exp1)).state
      expect(explore).toEqual(old)
      expect(cls).toEqual(fresh)
      expect(stampsOf(explore).every((v) => v === undefined)).toBe(true)
      expect(stampsOf(cls).every((v) => v === 2)).toBe(true)
      expect(evaluateCompletion(exp1, explore)).toMatchObject({ complete: true, status: 'mastered' })
      // The class learner's stamped trial needed its own 15–20 note, which the kit wrote; the explore record's waiver never leaks to it.
      expect(evaluateCompletion(exp1, cls).missing.every((r) => r.conditionId !== 'water')).toBe(true)
      const withoutNote = { ...cls, learnerObservations: cls.learnerObservations.filter((o) => o.channelId !== NOTE) }
      expect(evaluateCompletion(exp1, withoutNote).missing.map((r) => r.id)).toContain(`water:learner-note:${NOTE}`)
    })

    it('an older v6 file restores old completed work as completed, with no stamp added', async () => {
      await seedLearners()
      await saveExperimentSession('explore', completeOfficially(oldExp1, { missFirst: [exp1.explanation[0]!.id] }))
      const file = JSON.parse(await exportBackup()) as BackupFile
      file.schemaVersion = 6
      for (const key of ['townChallenges', 'voyages', 'foundries', 'bays', 'markets', 'studios', 'platings'] as const) delete file.data[key]
      await wipeDevice()
      const backup = parsed(resigned(file))
      expect(backup.schemaVersion).toBe(BACKUP_FILE_VERSION)
      await restoreBackup(backup)
      const restored = (await loadExperimentSession('explore', exp1)).state
      expect(stampsOf(restored).every((v) => v === undefined)).toBe(true)
      expect(evaluateCompletion(exp1, restored)).toMatchObject({ complete: true, status: 'completed' })
      expect(restored.phase).toBe('complete')
    })
  })

  it('exports at the current file version', async () => {
    const file = JSON.parse(await exportBackup()) as BackupFile
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
  })
})
