// V3.1 C16: loading task evidence from real storage — scope isolation,
// repeated saves and backup round trips stay idempotent, legacy work is
// never auto-credited, and preferences are suggestions only.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { completeOfficially } from '../test/completionKit'
import { toSessionCheckpoint } from '../sim/experiment'
import { exportBackup, parseBackup, restoreBackup, backupChecksum, type BackupFile } from './backup'
import { db } from './db'
import { saveExperimentSession } from './experimentSessions'
import { putRecord } from './records'
import { loadAssignedExperimentIds, loadTaskEvidence, loadTaskPreference, loadTaskProjection, saveTaskPreference } from './tasks'
import { saveTownChallenge } from './townChallenges'
import { voyageKey } from './voyages'
import { newVoyage } from '../game/voyage/voyageModel'
import { SCHEMA_VERSION } from './schema'

const exp1 = experimentDefFor('corrosion-exposure')!
const exp3 = experimentDefFor('fruit-juice-objective')!
const CLASS = 'student:c1:ama'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

async function seedLearners() {
  await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
  await putRecord('profiles', { id: CLASS, nickname: 'Ama', classId: 'c1', createdAt: 2 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['corrosion-exposure', 'fruit-juice-objective'], hintsEnabled: true, createdAt: 3 })
}

const status = async (scope: string, id: string) => (await loadTaskProjection(scope)).tasks.find((t) => t.id === id)!.status

describe('loadTaskProjection', () => {
  it('starts with nothing done and the first investigation suggested', async () => {
    const p = await loadTaskProjection('explore')
    expect(p.official).toEqual({ completed: 0, total: 6 })
    expect(p.tasks.every((t) => t.status === 'not-started')).toBe(true)
    expect(p.active).toBe('official:corrosion-exposure')
  })

  it('keeps independent and class learners apart', async () => {
    await saveExperimentSession(CLASS, completeOfficially(exp3))
    expect(await status(CLASS, 'official:fruit-juice-objective')).toBe('done')
    expect(await status('explore', 'official:fruit-juice-objective')).toBe('not-started')
  })

  it('reads each learner’s own application decision (V3.2, backup v7)', async () => {
    await saveTownChallenge('explore', { version: 1, challengeId: 'shipyard-anode', completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1 })
    expect(await status('explore', 'application:shipyard-anode')).toBe('done')
    expect(await status(CLASS, 'application:shipyard-anode')).toBe('not-started')
    await saveTownChallenge(CLASS, { version: 1, challengeId: 'shipyard-anode', completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1 })
    expect(await status(CLASS, 'application:shipyard-anode')).toBe('done')
    expect((await loadTaskProjection('explore')).official.completed).toBe(0)
  })

  it('reads each learner’s own protection plan from the Exp1 game, and a pier decision saved before v3', async () => {
    await db.meta.put({ key: voyageKey('explore'), value: { version: 1, current: newVoyage(), best: { points: 100, stars: 1 }, plan: 'zinc' }, schemaVersion: SCHEMA_VERSION })
    expect((await loadTaskEvidence('explore')).hullPlan).toBe('zinc') // kept while a new game is open
    expect((await loadTaskEvidence(CLASS)).hullPlan).toBeNull()
    await saveTownChallenge(CLASS, { version: 1, challengeId: 'pier-protection', completed: true, firstTryComplete: true, choiceId: 'paint-coat', justificationId: 'keeps-water-off', attempts: 1, updatedAt: 1 })
    expect((await loadTaskProjection(CLASS)).protectionDone).toBe(true)
    expect((await loadTaskProjection('explore')).protectionDone).toBe(true)
  })

  it('saving the same session twice gives the same projection (idempotent)', async () => {
    const done = completeOfficially(exp1)
    await saveExperimentSession('explore', done)
    const once = await loadTaskProjection('explore')
    await saveExperimentSession('explore', done)
    expect(await loadTaskProjection('explore')).toEqual(once)
    expect(once.official.completed).toBe(1)
  })

  it('a backup restored twice gives the same projection on a new device', async () => {
    await seedLearners()
    await saveExperimentSession('explore', completeOfficially(exp1))
    await saveExperimentSession(CLASS, completeOfficially(exp3, { only: ['mg'] }))
    const before = { explore: await loadTaskProjection('explore'), cls: await loadTaskProjection(CLASS) }
    const parsed = parseBackup(await exportBackup())
    if (!parsed.ok) throw new Error(parsed.error)
    await db.delete()
    await db.open()
    await restoreBackup(parsed.backup)
    await restoreBackup(parsed.backup)
    expect(await loadTaskProjection('explore')).toEqual(before.explore)
    expect(await loadTaskProjection(CLASS)).toEqual(before.cls)
  })

  it('a legacy backup “complete” that fails the C04 rule is never credited', async () => {
    await seedLearners()
    await saveExperimentSession('explore', completeOfficially(exp1, { only: ['water'] }))
    const file = JSON.parse(await exportBackup()) as BackupFile
    const legacy = { ...completeOfficially(exp1, { only: ['water'] }), phase: 'complete' as const }
    file.data.experimentSessions![0]!.checkpoint = { ...toSessionCheckpoint(legacy), version: 4 } as unknown as ReturnType<typeof toSessionCheckpoint>
    const parsed = parseBackup(JSON.stringify({ ...file, checksum: backupChecksum(file) }))
    if (!parsed.ok) throw new Error(parsed.error)
    await db.delete()
    await db.open()
    await restoreBackup(parsed.backup)
    const p = await loadTaskProjection('explore')
    expect(p.official.completed).toBe(0)
    expect(p.tasks.find((t) => t.id === 'official:corrosion-exposure')!.status).toBe('in-progress')
  })

  it('a damaged session is no evidence, never a guess', async () => {
    await db.meta.put({ key: 'experimentSession:explore:poly-coat', value: { version: 5, bogus: true }, schemaVersion: 3 })
    expect(await status('explore', 'official:poly-coat')).toBe('not-started')
  })
})

describe('loadAssignedExperimentIds (V3.2 teacher override on the town route)', () => {
  it("reads the class learner's assigned labs, and nothing for the independent learner or an unknown profile", async () => {
    await seedLearners()
    expect(await loadAssignedExperimentIds(CLASS)).toEqual(['corrosion-exposure', 'fruit-juice-objective'])
    expect(await loadAssignedExperimentIds('explore')).toBeNull()
    expect(await loadAssignedExperimentIds('student:c1:nobody')).toBeNull()
    await putRecord('profiles', { id: 'student:gone:kofi', nickname: 'Kofi', classId: 'gone', createdAt: 4 })
    expect(await loadAssignedExperimentIds('student:gone:kofi')).toBeNull()
  })
})

describe('task preference', () => {
  it('saves per scope, sanitised, and only steers the suggestion', async () => {
    await saveTaskPreference(CLASS, { version: 1, activeTaskId: 'field:protective-coating', skipped: ['field:visible-corrosion', 'official:poly-coat' as never] })
    expect(await loadTaskPreference(CLASS)).toEqual({ version: 1, activeTaskId: 'field:protective-coating', skipped: ['field:visible-corrosion'] })
    expect(await loadTaskPreference('explore')).toEqual({ version: 1, activeTaskId: null, skipped: [] })
    const p = await loadTaskProjection(CLASS)
    expect(p.active).toBe('field:protective-coating')
    expect(p.official.completed).toBe(0)
  })

  it('is not carried in backups (a suggestion, not evidence)', async () => {
    await seedLearners()
    await saveTaskPreference('explore', { version: 1, activeTaskId: 'field:protective-coating', skipped: [] })
    expect(await exportBackup()).not.toContain('taskPreference')
  })
})

describe('loadTaskView (V3.2 Task 8)', () => {
  it('returns the same evidence and projection as the separate loaders', async () => {
    const { loadTaskView, loadTaskEvidence, loadTaskProjection } = await import('./tasks')
    const view = await loadTaskView('explore')
    expect(view.evidence).toEqual(await loadTaskEvidence('explore'))
    expect(view.projection).toEqual(await loadTaskProjection('explore'))
  })
})
