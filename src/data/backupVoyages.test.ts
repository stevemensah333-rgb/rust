import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { newVoyage, type VoyageRecord } from '../game/voyage/voyageModel'
import { experimentDefFor } from '../content/experimentDefs'
import { backupChecksum, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from './backup'
import { db } from './db'
import { loadVoyage, saveVoyage, voyageKey } from './voyages'

const def = experimentDefFor('corrosion-exposure')!
const record: VoyageRecord = { version: 1, current: { ...newVoyage(), met: ['anode'] }, plan: null, best: { points: 325, stars: 2 } }

describe('voyages in backups (v7)', () => {
  beforeEach(async () => {
    await clearAllData()
  })
  it('brings a learner’s voyage and best score back after a wipe', async () => {
    await saveVoyage('explore', record)
    const text = await exportBackup()
    await clearAllData()
    expect(await loadVoyage('explore', def)).toBeNull()
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadVoyage('explore', def)).toEqual(record)
  })
  it('keeps this device’s voyage when an older backup is restored', async () => {
    const old = JSON.parse(await exportBackup()) as BackupFile
    old.schemaVersion = 6
    delete old.data.townChallenges
    delete old.data.voyages
    delete old.data.foundries
    delete old.data.bays
    delete old.data.markets
    delete old.data.studios
    delete old.data.platings
    old.checksum = backupChecksum(old)
    await saveVoyage('explore', record)
    const parsed = parseBackup(JSON.stringify(old))
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadVoyage('explore', def)).toEqual(record)
  })
  it('refuses a tampered score and leaves a damaged record out of the export', async () => {
    await saveVoyage('explore', record)
    const bad = JSON.parse(await exportBackup()) as BackupFile
    bad.data.voyages![0]!.record.best = { points: 99999, stars: 3 }
    bad.checksum = backupChecksum(bad)
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false)
    await db.meta.put({ key: voyageKey('explore'), value: { version: 9 }, schemaVersion: 4 })
    expect((JSON.parse(await exportBackup()) as BackupFile).data.voyages).toEqual([])
  })
})
