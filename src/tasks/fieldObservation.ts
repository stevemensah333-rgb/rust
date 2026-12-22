// The field-observation record contract (V3.1 C16), ahead of Field Scan
// (C08), which will create and store these. Nothing writes them yet, so
// every field task is honestly "not started" until Field Scan exists.
//
// Provenance is explicit and never upgraded: a manual description or a
// curated example satisfies a field assignment but is always shown as what
// it is, never as a real field photo. Tags are the learner's own claim about
// what they saw; nothing here infers material, mechanism or safety from a
// photo. A photo is optional and referenced by id only (photo bytes, if the
// learner opts in, live elsewhere and are excluded from default backups).
import { isOfficialExperimentId, type OfficialExperimentId } from '../content/investigations'
import { isTaskId, type FieldObservationTag, type FieldTaskId } from '../content/tasks'

export type FieldProvenance = 'field-photo' | 'field-manual' | 'curated-example'

export const FIELD_PROVENANCES: readonly FieldProvenance[] = ['field-photo', 'field-manual', 'curated-example']
export const FIELD_TAGS: readonly FieldObservationTag[] = ['visible-corrosion', 'protective-coating', 'coated-object', 'uncoated-object']

export interface FieldObservationRecord {
  version: 1
  /** Stable id; the same id saved twice is the same observation. */
  id: string
  /** Learner scope: 'explore' or a class profile 'student:…'. */
  profileId: string
  /** The assignment this observation answers, when the learner linked one. */
  taskId: FieldTaskId | null
  tags: readonly FieldObservationTag[]
  provenance: FieldProvenance
  /** The learner's own words (or the curated example's caption). */
  description: string
  /** Only confirmed observations count as evidence. */
  confirmed: boolean
  relatedExperimentId: OfficialExperimentId | null
  /** Opt-in local photo reference; null when there is no photo. */
  photoId: string | null
  createdAt: number
}

const MAX_DESCRIPTION = 1000

/** Strict validation for a stored or imported record; null when it is not a valid observation. */
export function validFieldObservation(value: unknown): FieldObservationRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (r.version !== 1) return null
  if (typeof r.id !== 'string' || r.id === '' || r.id.length > 200) return null
  if (typeof r.profileId !== 'string' || r.profileId === '') return null
  if (r.taskId !== null && !(isTaskId(r.taskId) && r.taskId.startsWith('field:'))) return null
  if (!Array.isArray(r.tags) || !r.tags.every((t) => (FIELD_TAGS as readonly unknown[]).includes(t))) return null
  if (!(FIELD_PROVENANCES as readonly unknown[]).includes(r.provenance)) return null
  if (typeof r.description !== 'string' || r.description.length > MAX_DESCRIPTION) return null
  // A manual or curated entry must say something; a photo entry may rely on its tags.
  if (r.provenance !== 'field-photo' && r.description.trim() === '') return null
  if (typeof r.confirmed !== 'boolean') return null
  if (r.relatedExperimentId !== null && !(typeof r.relatedExperimentId === 'string' && isOfficialExperimentId(r.relatedExperimentId))) return null
  if (r.photoId !== null && typeof r.photoId !== 'string') return null
  // A photo reference only makes sense for a photo observation.
  if (r.photoId !== null && r.provenance !== 'field-photo') return null
  if (typeof r.createdAt !== 'number' || !Number.isFinite(r.createdAt)) return null
  return {
    version: 1,
    id: r.id,
    profileId: r.profileId,
    taskId: r.taskId as FieldTaskId | null,
    tags: [...new Set(r.tags as FieldObservationTag[])],
    provenance: r.provenance as FieldProvenance,
    description: r.description,
    confirmed: r.confirmed,
    relatedExperimentId: r.relatedExperimentId as OfficialExperimentId | null,
    photoId: r.photoId as string | null,
    createdAt: r.createdAt,
  }
}
