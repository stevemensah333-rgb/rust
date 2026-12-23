// The field-observation record contract (V3.1 C16, written by Field Scan
// since A15, versioned for C08).
//
// Provenance is explicit and never upgraded: a manual description or a
// curated example satisfies a field assignment but is always shown as what
// it is, never as a real field photo. Tags are the learner's own claim about
// what they saw; nothing here infers material, mechanism or safety.
//
// Version 2 (C08) reserves two typed slots for later features, both locked
// to null today:
// - `photo`: an optional, explicitly consented local photo attachment. No
//   photo bytes are stored yet (A15 privacy), so a record with a photo is
//   refused until FIELD_PHOTO_ATTACHMENTS_ENABLED is true.
// - `classification`: the result of an installed offline model, with model
//   version, suggestion, uncertainty and the learner's own response. No model
//   exists, so a record with a classification is refused until
//   FIELD_CLASSIFICATION_ENABLED is true. This also stops a hand-made
//   backup from injecting a fake "AI" result.
// The shape validators below are complete and tested, so turning a feature
// on is a gate change plus its UI, not a new format.
import { isOfficialExperimentId, type OfficialExperimentId } from '../content/investigations'
import { isTaskId, type FieldObservationTag, type FieldTaskId } from '../content/tasks'

export type FieldProvenance = 'field-photo' | 'field-manual' | 'curated-example'

export const FIELD_PROVENANCES: readonly FieldProvenance[] = ['field-photo', 'field-manual', 'curated-example']
export const FIELD_TAGS: readonly FieldObservationTag[] = ['visible-corrosion', 'protective-coating', 'coated-object', 'uncoated-object']

/** Off until local photo storage, consent UI, size limits and deletion ship. */
export const FIELD_PHOTO_ATTACHMENTS_ENABLED = false
/** Off until a trained, independently validated local model pack is installed. */
export const FIELD_CLASSIFICATION_ENABLED = false

export const FIELD_OBSERVATION_VERSION = 2

/**
 * A future local photo attachment. Bytes would live in their own store, never
 * in the record, and stay out of backups and teacher files unless the learner
 * explicitly includes them.
 */
export interface FieldPhotoAttachment {
  version: 1
  id: string
  /** When the learner explicitly agreed to keep this photo on the device. */
  consentedAt: number
  mimeType: 'image/jpeg' | 'image/webp'
  /** Compressed size; bounded so photos stay small. */
  byteLength: number
  width: number
  height: number
  /** Location and camera metadata are removed before saving. */
  metadataStripped: true
  /** Carried in a backup only if the learner chose that for this photo. */
  includeInBackup: boolean
}

export const MAX_PHOTO_BYTES = 600_000
export const MAX_PHOTO_SIDE = 1600

/** What the learner said about a model's suggestion. Their tags and words stay their own. */
export interface LearnerInterpretation {
  response: 'agree' | 'disagree' | 'unsure'
  /** The learner's own label, when they disagree or want to be specific. */
  ownLabel: string | null
}

/**
 * A future offline model result. It is a tentative suggestion about how the
 * surface looks, never a diagnosis of material, mechanism or safety.
 */
export interface FieldClassification {
  version: 1
  model: { id: string; version: string }
  /** The model's suggested label from its published label set; null when it abstained. */
  suggestedLabel: string | null
  /** The model's reported probability for its suggestion (0–1), when it gives one. */
  confidence: number | null
  /** 'abstained' when the model declined to suggest anything. */
  uncertainty: 'low' | 'medium' | 'high' | 'abstained'
  producedAt: number
  learner: LearnerInterpretation
}

export interface FieldObservationRecord {
  version: 2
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
  /** Reserved (see above): always null while photo attachments are off. */
  photo: FieldPhotoAttachment | null
  /** Reserved (see above): always null while no model is installed. */
  classification: FieldClassification | null
  createdAt: number
}

const MAX_DESCRIPTION = 1000
const MAX_LABEL = 80

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const shortText = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= max

/** Shape check for a photo attachment (used once attachments are enabled). */
export function validFieldPhotoAttachment(value: unknown): FieldPhotoAttachment | null {
  if (!isRow(value) || value.version !== 1) return null
  if (!shortText(value.id, 200)) return null
  if (!isFiniteNumber(value.consentedAt) || value.consentedAt <= 0) return null
  if (value.mimeType !== 'image/jpeg' && value.mimeType !== 'image/webp') return null
  if (!Number.isInteger(value.byteLength) || (value.byteLength as number) <= 0 || (value.byteLength as number) > MAX_PHOTO_BYTES) return null
  for (const side of [value.width, value.height]) {
    if (!Number.isInteger(side) || (side as number) <= 0 || (side as number) > MAX_PHOTO_SIDE) return null
  }
  if (value.metadataStripped !== true) return null
  if (typeof value.includeInBackup !== 'boolean') return null
  return {
    version: 1,
    id: value.id,
    consentedAt: value.consentedAt,
    mimeType: value.mimeType,
    byteLength: value.byteLength as number,
    width: value.width as number,
    height: value.height as number,
    metadataStripped: true,
    includeInBackup: value.includeInBackup,
  }
}

/** Shape check for a model result (used once a validated model is installed). */
export function validFieldClassification(value: unknown): FieldClassification | null {
  if (!isRow(value) || value.version !== 1) return null
  const model = value.model
  if (!isRow(model) || !shortText(model.id, MAX_LABEL) || !shortText(model.version, MAX_LABEL)) return null
  const uncertainty = value.uncertainty
  if (uncertainty !== 'low' && uncertainty !== 'medium' && uncertainty !== 'high' && uncertainty !== 'abstained') return null
  // An abstention suggests nothing and reports no confidence; anything else suggests one label.
  if (uncertainty === 'abstained') {
    if (value.suggestedLabel !== null || value.confidence !== null) return null
  } else if (!shortText(value.suggestedLabel, MAX_LABEL)) return null
  if (value.confidence !== null && !(isFiniteNumber(value.confidence) && value.confidence >= 0 && value.confidence <= 1)) return null
  if (!isFiniteNumber(value.producedAt) || value.producedAt <= 0) return null
  const learner = value.learner
  if (!isRow(learner)) return null
  if (learner.response !== 'agree' && learner.response !== 'disagree' && learner.response !== 'unsure') return null
  if (learner.ownLabel !== null && !shortText(learner.ownLabel, MAX_LABEL)) return null
  return {
    version: 1,
    model: { id: model.id as string, version: model.version as string },
    suggestedLabel: (value.suggestedLabel as string | null) ?? null,
    confidence: (value.confidence as number | null) ?? null,
    uncertainty,
    producedAt: value.producedAt,
    learner: { response: learner.response, ownLabel: (learner.ownLabel as string | null) ?? null },
  }
}

/**
 * Strict validation for a stored or imported record; null when it is not a
 * valid observation. Version 1 records (A15) are upgraded: they never held a
 * photo, so `photoId` must be null and both reserved slots become null.
 */
export function validFieldObservation(value: unknown): FieldObservationRecord | null {
  if (!isRow(value)) return null
  const r = value
  let photo: FieldPhotoAttachment | null = null
  let classification: FieldClassification | null = null
  if (r.version === 1) {
    if (r.photoId !== null) return null
  } else if (r.version === 2) {
    if (r.photo !== null) {
      if (!FIELD_PHOTO_ATTACHMENTS_ENABLED) return null
      photo = validFieldPhotoAttachment(r.photo)
      if (!photo) return null
    }
    if (r.classification !== null) {
      if (!FIELD_CLASSIFICATION_ENABLED) return null
      classification = validFieldClassification(r.classification)
      if (!classification) return null
    }
  } else {
    return null
  }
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
  // A photo, or a model result read from one, only makes sense for a photo observation.
  if ((photo !== null || classification !== null) && r.provenance !== 'field-photo') return null
  if (typeof r.createdAt !== 'number' || !Number.isFinite(r.createdAt)) return null
  return {
    version: 2,
    id: r.id,
    profileId: r.profileId,
    taskId: r.taskId as FieldTaskId | null,
    tags: [...new Set(r.tags as FieldObservationTag[])],
    provenance: r.provenance as FieldProvenance,
    description: r.description,
    confirmed: r.confirmed,
    relatedExperimentId: r.relatedExperimentId as OfficialExperimentId | null,
    photo,
    classification,
    createdAt: r.createdAt,
  }
}
