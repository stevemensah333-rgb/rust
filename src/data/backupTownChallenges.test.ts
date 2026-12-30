// V3.2 (owner ruling 4): application (town challenge) decisions per learner in
// .rustcoast backups (file v7). Learner isolation, older-file compatibility and
// no duplicate evidence.
import { beforeEach, describe, expect, it } from 'vitest'
import { BACKUP_FILE_VERSION, backupChecksum, backupPreview, exportBackup, parseBackup, restoreBackup, type BackupFile } from './backup'
import { db } from './db'
import { putRecord } from './records'
import { loadTaskEvidence, loadTaskProjection } from './tasks'
import { loadTownChallenge, saveTownChallenge } from './townChallenges'
import { PIER_PROTECTION_CHALLENGE_ID, SHIPYARD_ANODE_CHALLENGE_ID, type TownChallengeRecord } from '../town/challenge'

const CLASS_PROFILE = 'student:c1:ama'
const ID = SHIPYARD_ANODE_CHALLENGE_ID

const decision = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1, challengeId: ID, completed: true, firstTryComplete: true,
  choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 7, ...over,
})

async function seedLearners() {
  await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
  await putRecord('profiles', { id: CLASS_PROFILE, nickname: 'Ama', classId: 'c1', createdAt: 2 })
  await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], experimentIds: ['fruit-juice-objective'], hintsEnabled: true, createdAt: 3 })
}

function parsed(text: string): BackupFile {
  const r = parseBackup(text)
  if (!r.ok) throw new Error(r.error)
  return r.backup
}
const signed = (file: BackupFile) => JSON.stringify({ ...file, checksum: backupChecksum(file) })

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('.rustcoast v7 carries application decisions (ruling 4)', () => {
  it('round-trips the shipyard decision for each learner in its own scope', async () => {
    await seedLearners()
    await saveTownChallenge('explore', decision())
    await saveTownChallenge(CLASS_PROFILE, decision({ completed: false, firstTryComplete: false, choiceId: 'copper-plate', justificationId: 'seals-out-water', attempts: 2 }))
    const text = await exportBackup()
    const file = JSON.parse(text) as BackupFile
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(BACKUP_FILE_VERSION).toBe(13)
    expect(file.data.townChallenges).toHaveLength(2)

    await db.delete()
    await db.open()
    await restoreBackup(parsed(text))
    expect((await loadTownChallenge('explore', ID))?.completed).toBe(true)
    expect((await loadTownChallenge(CLASS_PROFILE, ID))?.choiceId).toBe('copper-plate')
    expect(backupPreview(parsed(text)).applications).toBe(2)
  })

  it('importing the same file twice gives an identical projection', async () => {
    await seedLearners()
    await saveTownChallenge('explore', decision())
    const backup = parsed(await exportBackup())
    await restoreBackup(backup)
    const once = JSON.stringify(await loadTaskProjection('explore'))
    await restoreBackup(backup)
    expect(JSON.stringify(await loadTaskProjection('explore'))).toBe(once)
    expect((await loadTaskEvidence('explore')).applications['shipyard-anode']?.completed).toBe(true)
    expect((await loadTaskEvidence(CLASS_PROFILE)).applications['shipyard-anode']).toBeUndefined()
  })

  it('exports a not-yet-migrated legacy explore record under the explore scope', async () => {
    await seedLearners()
    await db.meta.put({ key: `townChallenge:${ID}`, value: decision(), schemaVersion: 3 })
    const file = JSON.parse(await exportBackup()) as BackupFile
    expect(file.data.townChallenges).toEqual([{ profileId: 'explore', record: decision() }])
  })

  it('a v6 file restores and keeps this device’s decisions', async () => {
    await seedLearners()
    const current = JSON.parse(await exportBackup()) as BackupFile
    const { townChallenges: _t, voyages: _v, foundries: _f, bays: _b, markets: _m, studios: _s, platings: _p, ...v6data } = current.data
    void [_t, _v, _f, _b, _m, _s, _p]
    await saveTownChallenge('explore', decision())
    const backup = parsed(signed({ ...current, schemaVersion: 6, data: v6data }))
    expect(backup.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(backup.data.townChallenges).toBeUndefined()
    expect(backupPreview(backup).applications).toBeNull()
    await restoreBackup(backup)
    expect((await loadTownChallenge('explore', ID))?.completed).toBe(true)
  })

  it('saving after an older file without a class learner still gives a file that loads', async () => {
    // Final V3.2 review: a v6 file replaces profiles but keeps this device's
    // decisions, so a class learner's decision can outlive its profile. The
    // next save must leave that unreachable record out (import refuses a
    // record whose learner is not in the file); it stays on the device.
    await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
    const current = JSON.parse(await exportBackup()) as BackupFile
    const { townChallenges: _t, voyages: _v, foundries: _f, bays: _b, markets: _m, studios: _s, platings: _p, ...v6data } = current.data
    void [_t, _v, _f, _b, _m, _s, _p]
    await seedLearners()
    await saveTownChallenge(CLASS_PROFILE, decision())
    await saveTownChallenge('explore', decision())
    await restoreBackup(parsed(signed({ ...current, schemaVersion: 6, data: v6data })))
    const again = parseBackup(await exportBackup())
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.backup.data.townChallenges?.map((r) => r.profileId)).toEqual(['explore'])
    expect((await loadTownChallenge(CLASS_PROFILE, ID))?.completed).toBe(true)
  })

  it('a v7 file replaces the device’s decisions', async () => {
    await seedLearners()
    const empty = parsed(await exportBackup())
    await saveTownChallenge('explore', decision())
    await restoreBackup(empty)
    expect(await loadTownChallenge('explore', ID)).toBeNull()
  })

  it('refuses damaged, duplicated, unknown, foreign-profile and pre-v7 application records', async () => {
    await seedLearners()
    await saveTownChallenge('explore', decision())
    const current = JSON.parse(await exportBackup()) as BackupFile
    const withApps = (townChallenges: unknown, version = 7) =>
      signed({ ...current, schemaVersion: version, data: { ...current.data, townChallenges } } as unknown as BackupFile)
    const good = { profileId: 'explore', record: decision() }
    expect(parseBackup(withApps([good])).ok).toBe(true)
    expect(parseBackup(withApps([good, good])).ok).toBe(false)
    expect(parseBackup(withApps([{ ...good, record: { ...good.record, choiceId: 'gold' } }])).ok).toBe(false)
    expect(parseBackup(withApps([{ ...good, record: { ...good.record, challengeId: 'nope' } }])).ok).toBe(false)
    expect(parseBackup(withApps([{ ...good, record: decision({ attempts: 1, choiceId: 'paint-over-rust' }) }])).ok).toBe(false)
    expect(parseBackup(withApps([{ ...good, profileId: 'student:other:x' }])).ok).toBe(false)
    expect(parseBackup(withApps([good], 6)).ok).toBe(false)
    expect(parseBackup(withApps('nope')).ok).toBe(false)
  })
})

describe('the pier decision travels in the same v7 format (V3.2 Task 7)', () => {
  const pier = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
    version: 1, challengeId: PIER_PROTECTION_CHALLENGE_ID, completed: true, firstTryComplete: false,
    choiceId: 'galvanise', justificationId: 'zinc-corrodes-instead', attempts: 2, updatedAt: 9, ...over,
  })

  it('round-trips both decisions per learner, in file version 7, each in its own scope', async () => {
    await seedLearners()
    await saveTownChallenge('explore', pier())
    await saveTownChallenge('explore', decision())
    await saveTownChallenge(CLASS_PROFILE, pier({ completed: false, choiceId: 'seawater-rinse', justificationId: 'harder-surface', attempts: 1 }))
    const text = await exportBackup()
    const file = JSON.parse(text) as BackupFile
    expect(file.schemaVersion).toBe(BACKUP_FILE_VERSION)
    expect(file.data.townChallenges?.map((a) => `${a.profileId}:${a.record.challengeId}`)).toEqual([
      'explore:pier-protection',
      'explore:shipyard-anode',
      `${CLASS_PROFILE}:pier-protection`,
    ])

    await db.delete()
    await db.open()
    await restoreBackup(parsed(text))
    expect(await loadTownChallenge('explore', PIER_PROTECTION_CHALLENGE_ID)).toEqual(pier())
    expect((await loadTownChallenge(CLASS_PROFILE, PIER_PROTECTION_CHALLENGE_ID))?.choiceId).toBe('seawater-rinse')
    expect((await loadTownChallenge(CLASS_PROFILE, ID))).toBeNull()
    expect(backupPreview(parsed(text)).applications).toBe(3)
    // The class learner's unfinished pier attempt never shows as the explore learner's, or the reverse.
    expect((await loadTaskEvidence('explore')).applications['pier-protection']?.completed).toBe(true)
    expect((await loadTaskEvidence(CLASS_PROFILE)).applications['pier-protection']?.completed).toBe(false)
  })

  it('re-importing the same file twice leaves one record and an identical projection', async () => {
    await seedLearners()
    await saveTownChallenge('explore', pier())
    const backup = parsed(await exportBackup())
    await restoreBackup(backup)
    const once = JSON.stringify(await loadTaskProjection('explore'))
    await restoreBackup(backup)
    expect(JSON.stringify(await loadTaskProjection('explore'))).toBe(once)
    const rows = await db.meta.where('key').startsWith('townChallenge:').toArray()
    expect(rows.map((r) => r.key)).toEqual([`townChallenge:explore:${PIER_PROTECTION_CHALLENGE_ID}`])
  })

  it('refuses a pier record with shipyard ids or an unaccepted one-attempt completion', async () => {
    await seedLearners()
    const current = JSON.parse(await exportBackup()) as BackupFile
    const withApps = (townChallenges: unknown) =>
      signed({ ...current, data: { ...current.data, townChallenges } } as unknown as BackupFile)
    expect(parseBackup(withApps([{ profileId: 'explore', record: pier() }])).ok).toBe(true)
    expect(parseBackup(withApps([{ profileId: 'explore', record: pier({ choiceId: 'zinc-anode' }) }])).ok).toBe(false)
    expect(parseBackup(withApps([{ profileId: 'explore', record: pier({ attempts: 1, choiceId: 'seawater-rinse' }) }])).ok).toBe(false)
  })
})
