import { describe, expect, it } from 'vitest'
import {
  FIELD_CLASSIFICATION_ENABLED,
  FIELD_PHOTO_ATTACHMENTS_ENABLED,
  MAX_PHOTO_BYTES,
  validFieldClassification,
  validFieldObservation,
  validFieldPhotoAttachment,
  type FieldObservationRecord,
} from './fieldObservation'

const record: FieldObservationRecord = {
  version: 2,
  id: 'obs-1',
  profileId: 'explore',
  taskId: 'field:visible-corrosion',
  tags: ['visible-corrosion'],
  provenance: 'field-photo',
  description: 'TEST: a rough orange patch',
  confirmed: true,
  relatedExperimentId: 'corrosion-exposure',
  photo: null,
  classification: null,
  createdAt: 1,
}

// Shapes only: these are format tests for the reserved slots, not model output.
const photo = { version: 1, id: 'p1', consentedAt: 5, mimeType: 'image/jpeg', byteLength: 2000, width: 800, height: 600, metadataStripped: true, includeInBackup: false }
const classification = {
  version: 1,
  model: { id: 'TEST-model', version: '0.0.0-test' },
  suggestedLabel: 'TEST-label',
  confidence: 0.5,
  uncertainty: 'medium',
  producedAt: 5,
  learner: { response: 'unsure', ownLabel: null },
}

describe('reserved photo slot (C08): typed now, switched off until photo storage ships', () => {
  it('is off, so any record carrying a photo is refused', () => {
    expect(FIELD_PHOTO_ATTACHMENTS_ENABLED).toBe(false)
    expect(validFieldObservation({ ...record, photo })).toBeNull()
  })

  it('the shape check needs consent, stripped metadata and bounded size', () => {
    expect(validFieldPhotoAttachment(photo)).toEqual(photo)
    expect(validFieldPhotoAttachment({ ...photo, consentedAt: 0 })).toBeNull()
    expect(validFieldPhotoAttachment({ ...photo, metadataStripped: false })).toBeNull()
    expect(validFieldPhotoAttachment({ ...photo, byteLength: MAX_PHOTO_BYTES + 1 })).toBeNull()
    expect(validFieldPhotoAttachment({ ...photo, mimeType: 'image/png' })).toBeNull()
    expect(validFieldPhotoAttachment({ ...photo, width: 5000 })).toBeNull()
    expect(validFieldPhotoAttachment({ ...photo, includeInBackup: 'yes' })).toBeNull()
  })
})

describe('reserved model-result slot (C08): typed now, switched off until a validated model exists', () => {
  it('is off, so no record can carry a model result (no fake or imported "AI" output)', () => {
    expect(FIELD_CLASSIFICATION_ENABLED).toBe(false)
    expect(validFieldObservation({ ...record, classification })).toBeNull()
  })

  it('the shape check carries model version, suggestion, uncertainty and the learner’s own response', () => {
    expect(validFieldClassification(classification)).toEqual(classification)
    expect(validFieldClassification({ ...classification, model: { id: 'TEST-model' } })).toBeNull()
    expect(validFieldClassification({ ...classification, confidence: 1.5 })).toBeNull()
    expect(validFieldClassification({ ...classification, uncertainty: 'certain' })).toBeNull()
    expect(validFieldClassification({ ...classification, learner: { response: 'maybe', ownLabel: null } })).toBeNull()
    expect(validFieldClassification({ ...classification, learner: { response: 'disagree', ownLabel: 'TEST-own' } })).not.toBeNull()
  })

  it('an abstention suggests nothing and reports no confidence', () => {
    const abstain = { ...classification, uncertainty: 'abstained', suggestedLabel: null, confidence: null }
    expect(validFieldClassification(abstain)).toEqual(abstain)
    expect(validFieldClassification({ ...abstain, suggestedLabel: 'TEST-label' })).toBeNull()
    expect(validFieldClassification({ ...abstain, confidence: 0.2 })).toBeNull()
  })
})
