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
  }
}

export const db = new RustCoastDb()
