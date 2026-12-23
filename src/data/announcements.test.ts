// V3.2 G04: the "already announced" preference against real storage —
// announce once, silent first load, per-scope isolation, never in backups or
// teacher results, and never re-announced after reload or restore.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { buildStudentResultText } from '../classroom/service'
import { completeOfficially } from '../test/completionKit'
import { loadAnnounced, seedAnnouncements, syncAnnouncements } from './announcements'
import { exportBackup, parseBackup, restoreBackup } from './backup'
import { db } from './db'
import { saveExperimentSession } from './experimentSessions'
import { putRecord } from './records'

const exp1 = experimentDefFor('corrosion-exposure')!
const CLASS = 'student:c1:ama'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

async function seedLearners() {
  await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
  await putRecord('profiles', { id: CLASS, nickname: 'Ama', classId: 'c1', createdAt: 2 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['corrosion-exposure'], hintsEnabled: true, createdAt: 3 })
}

describe('syncAnnouncements', () => {
  it('first load records silently; a lab finished afterwards is announced once with the new rank', async () => {
    const first = await syncAnnouncements('explore')
    expect(first?.achievements).toEqual([])
    expect(first?.rank).toBeNull()
    await saveExperimentSession('explore', completeOfficially(exp1))
    const next = await syncAnnouncements('explore')
    expect(next?.achievements).toContain('corrosion-detective')
    expect(next?.rank?.id).toBe('junior-investigator')
    const again = await syncAnnouncements('explore')
    expect(again?.achievements).toEqual([])
    expect(again?.rank).toBeNull()
  })

  it('old work found on the first load is never announced', async () => {
    await saveExperimentSession('explore', completeOfficially(exp1))
    const first = await syncAnnouncements('explore')
    expect(first?.achievements).toEqual([])
    expect(first?.rank).toBeNull()
  })

  it('two syncs at the same moment announce the achievement only once', async () => {
    await syncAnnouncements('explore')
    await saveExperimentSession('explore', completeOfficially(exp1))
    const [a, b] = await Promise.all([syncAnnouncements('explore'), syncAnnouncements('explore')])
    const announced = [...(a?.achievements ?? []), ...(b?.achievements ?? [])].filter((id) => id === 'corrosion-detective')
    expect(announced).toHaveLength(1)
  })

  it('keeps learners apart: a class learner has their own record', async () => {
    await seedLearners()
    await syncAnnouncements('explore')
    await syncAnnouncements(CLASS)
    await saveExperimentSession(CLASS, completeOfficially(exp1))
    expect((await syncAnnouncements('explore'))?.achievements).toEqual([])
    expect((await syncAnnouncements(CLASS))?.achievements).toContain('corrosion-detective')
  })

  it('seeding in a lab records only when nothing is stored, and never eats a pending announcement', async () => {
    await seedAnnouncements('explore')
    expect((await loadAnnounced('explore'))?.achievements).toEqual([])
    await saveExperimentSession('explore', completeOfficially(exp1))
    await seedAnnouncements('explore')
    expect((await syncAnnouncements('explore'))?.achievements).toContain('corrosion-detective')
  })

  it('is not in backups or teacher results, and a restore never re-announces', async () => {
    await seedLearners()
    await syncAnnouncements('explore')
    await syncAnnouncements(CLASS)
    await saveExperimentSession('explore', completeOfficially(exp1))
    await saveExperimentSession(CLASS, completeOfficially(exp1))
    await syncAnnouncements('explore')
    await syncAnnouncements(CLASS)
    const backup = await exportBackup()
    expect(backup).not.toContain('announcedAchievements')
    expect(await buildStudentResultText(CLASS)).not.toContain('announcedAchievements')
    const parsed = parseBackup(backup)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect((await syncAnnouncements('explore'))?.achievements).toEqual([])
    expect((await syncAnnouncements('explore'))?.rank).toBeNull()
  })

  it('restoring onto a fresh device records the restored work silently', async () => {
    await saveExperimentSession('explore', completeOfficially(exp1))
    const parsed = parseBackup(await exportBackup())
    if (!parsed.ok) throw new Error(parsed.error)
    await db.delete()
    await db.open()
    await restoreBackup(parsed.backup)
    expect((await syncAnnouncements('explore'))?.achievements).toEqual([])
  })
})
