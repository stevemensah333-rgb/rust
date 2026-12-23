// Record types for everything stored on the device. Every record carries
// schemaVersion so older data can be migrated or rejected clearly (spec §11).
export const SCHEMA_VERSION = 4

export interface Versioned {
  schemaVersion: number
}

export interface Profile extends Versioned {
  id: string
  nickname: string
  classId: string | null
  createdAt: number
}

export interface ClassRecord extends Versioned {
  id: string
  name: string
  nicknames: string[]
  /** Official investigations assigned to this class, in catalogue order (v4+). */
  experimentIds: string[]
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

export type DataTableName = 'profiles' | 'classes' | 'results'

interface DataRecords {
  profiles: Profile
  classes: ClassRecord
  results: ResultRecord
}

export type RecordOf<T extends DataTableName> = DataRecords[T]
