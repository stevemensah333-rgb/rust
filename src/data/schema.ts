// Record types for everything stored on the device. Every record carries
// schemaVersion so older data can be migrated or rejected clearly (spec §11).
import type { MetalId } from '../content/types'

export const SCHEMA_VERSION = 2

export interface Versioned {
  schemaVersion: number
}

export interface Profile extends Versioned {
  id: string
  nickname: string
  classId: string | null
  createdAt: number
}

export interface MissionProgress extends Versioned {
  /** `${profileId}:${missionId}` */
  id: string
  profileId: string
  missionId: string
  status: 'not-started' | 'in-progress' | 'solved'
  stars: 0 | 1 | 2 | 3
  checkpoint: unknown
  predictions: { questionId: string; correct: boolean; answer?: MetalId }[]
  updatedAt: number
}

export interface ClassRecord extends Versioned {
  id: string
  name: string
  nicknames: string[]
  /** Playable missions in this class pack, in teacher-selected order. */
  missionIds: string[]
  /** Class-wide policy for explanation hints. */
  hintsEnabled: boolean
  createdAt: number
}

export interface ResultRecord extends Versioned {
  id: string
  classId: string
  nickname: string
  importedAt: number
  payload: unknown
}

export interface MetaRecord extends Versioned {
  key: string
  value: unknown
}

export type DataTableName = 'profiles' | 'progress' | 'classes' | 'results'

interface DataRecords {
  profiles: Profile
  progress: MissionProgress
  classes: ClassRecord
  results: ResultRecord
}

export type RecordOf<T extends DataTableName> = DataRecords[T]
