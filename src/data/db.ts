import { Dexie, type EntityTable } from 'dexie'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'
import type { ClassRecord, MetaRecord, Profile, ResultRecord } from './schema'

export class RustCoastDb extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  classes!: EntityTable<ClassRecord, 'id'>
  results!: EntityTable<ResultRecord, 'id'>
  meta!: EntityTable<MetaRecord, 'key'>

  constructor() {
    super('rust-coast')
    this.version(1).stores({
      profiles: 'id, classId',
      progress: 'id, profileId, missionId',
      classes: 'id',
      results: 'id, classId, nickname',
      meta: 'key',
    })
    this.version(2)
      .stores({
        profiles: 'id, classId',
        progress: 'id, profileId, missionId',
        classes: 'id',
        results: 'id, classId, nickname',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        for (const tableName of ['profiles', 'progress', 'classes', 'results'] as const) {
          await tx.table(tableName).toCollection().modify((row: Record<string, unknown>) => {
            row.schemaVersion = 2
            if (tableName === 'classes') {
              row.missionIds = Array.isArray(row.missionIds) ? row.missionIds : []
              row.hintsEnabled = typeof row.hintsEnabled === 'boolean' ? row.hintsEnabled : true
            }
          })
        }
      })
    this.version(3)
      .stores({
        profiles: 'id, classId',
        progress: 'id, profileId, missionId',
        classes: 'id',
        results: 'id, classId, nickname',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        // v3 changed no fields; rows are restamped so later checks can tell
        // pre-v3 rows apart. (Backups v3 add a checksum + optional settings.)
        for (const tableName of ['profiles', 'progress', 'classes', 'results'] as const) {
          await tx.table(tableName).toCollection().modify((row: Record<string, unknown>) => {
            row.schemaVersion = 3
          })
        }
      })
    this.version(4)
      .stores({
        profiles: 'id, classId',
        // The pre-cKit shipyard mission is retired (V3.1, dev phase): its
        // progress table is dropped and nothing reads it any more.
        progress: null,
        classes: 'id',
        results: 'id, classId, nickname',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        // Classes assigned missions; they now assign official investigations.
        // No mission maps to an official lab, so a class keeps all six.
        await tx.table('classes').toCollection().modify((row: Record<string, unknown>) => {
          delete row.missionIds
          row.experimentIds = [...OFFICIAL_EXPERIMENT_IDS]
          row.schemaVersion = 4
        })
        await tx.table('profiles').toCollection().modify((row: Record<string, unknown>) => {
          row.schemaVersion = 4
        })
        // Old result files carried mission rows the teacher view no longer reads.
        await tx.table('results').clear()
      })
  }
}

export const db = new RustCoastDb()
