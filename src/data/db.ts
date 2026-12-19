import { Dexie, type EntityTable } from 'dexie'
import type { ClassRecord, MetaRecord, MissionProgress, Profile, ResultRecord } from './schema'

export class RustCoastDb extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  progress!: EntityTable<MissionProgress, 'id'>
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
  }
}

export const db = new RustCoastDb()
