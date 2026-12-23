import { describe, expect, it } from 'vitest'
import type { ClassRecord } from '../data/schema'
import {
  CLASSROOM_FILE_VERSION,
  classroomChecksum,
  createClassPackText,
  createResultText,
  inCatalogueOrder,
  parseClassPack,
  parseResultFile,
  resultDataFrom,
  validExperimentIds,
} from './contracts'

const classroom: ClassRecord = {
  id: 'class-abc-123',
  name: 'Year 9',
  nicknames: ['Ama', 'Kofi'],
  experimentIds: ['corrosion-exposure', 'fruit-juice-objective', 'poly-coat'],
  hintsEnabled: false,
  createdAt: 1,
  schemaVersion: 4,
}

describe('versioned class pack files', () => {
  it('round-trips a class pack without carrying device-only fields', () => {
    const parsed = parseClassPack(createClassPackText(classroom))
    expect(parsed).toEqual({ ok: true, value: {
      id: classroom.id,
      name: classroom.name,
      nicknames: classroom.nicknames,
      experimentIds: classroom.experimentIds,
      hintsEnabled: false,
      createdAt: 1,
    } })
  })

  it('keeps its checksum valid if JSON object keys are reordered', () => {
    const file = JSON.parse(createClassPackText(classroom)) as Record<string, unknown>
    const data = file.data as Record<string, unknown>
    file.data = { createdAt: data.createdAt, experimentIds: data.experimentIds, name: data.name, id: data.id, hintsEnabled: data.hintsEnabled, nicknames: data.nicknames }
    expect(parseClassPack(JSON.stringify(file)).ok).toBe(true)
  })

  it('rejects corrupted, unsupported and non-class files, and names files from the mission era as older', () => {
    const text = createClassPackText(classroom)
    const altered = JSON.parse(text)
    altered.data.name = 'Changed without checksum'
    const newer = JSON.parse(text)
    newer.version = 99
    const older = JSON.parse(text)
    older.version = 1
    expect(CLASSROOM_FILE_VERSION).toBe(2)
    expect(parseClassPack('{')).toEqual({ ok: false, error: 'wrongType' })
    expect(parseClassPack(JSON.stringify({ format: 'some-other-file' }))).toEqual({ ok: false, error: 'wrongType' })
    expect(parseClassPack(JSON.stringify(newer))).toEqual({ ok: false, error: 'newer' })
    expect(parseClassPack(JSON.stringify(older))).toEqual({ ok: false, error: 'older' })
    expect(parseClassPack(JSON.stringify(altered))).toEqual({ ok: false, error: 'damaged' })
  })

  it('rejects duplicate names, email addresses and anything but official investigations', () => {
    for (const change of [
      (data: Record<string, unknown>) => { data.nicknames = ['Ama', 'ama'] },
      (data: Record<string, unknown>) => { data.nicknames = ['teacher@example.com'] },
      (data: Record<string, unknown>) => { data.experimentIds = ['shipyard'] },
      (data: Record<string, unknown>) => { data.experimentIds = [] },
      (data: Record<string, unknown>) => { data.experimentIds = ['poly-coat', 'corrosion-exposure'] },
      (data: Record<string, unknown>) => { data.experimentIds = ['poly-coat', 'poly-coat'] },
      (data: Record<string, unknown>) => { delete data.experimentIds; data.missionIds = ['shipyard'] },
      (data: Record<string, unknown>) => { data.hintsEnabled = 'yes' },
    ]) {
      const file = JSON.parse(createClassPackText(classroom)) as { data: Record<string, unknown>; checksum: string }
      change(file.data)
      file.checksum = classroomChecksum(file.data)
      expect(parseClassPack(JSON.stringify(file)).ok).toBe(false)
    }
  })

  it('keeps assignments in catalogue order', () => {
    expect(inCatalogueOrder(['poly-coat', 'shipyard', 'corrosion-exposure', 'poly-coat'])).toEqual(['corrosion-exposure', 'poly-coat'])
    expect(validExperimentIds(['corrosion-exposure', 'silver-pennies'])).toBe(true)
    expect(validExperimentIds(['silver-pennies', 'corrosion-exposure'])).toBe(false)
  })
})

describe('versioned student result files', () => {
  const base = () =>
    resultDataFrom({
      resultId: 'result-1234',
      classId: classroom.id,
      nickname: 'Ama',
      exportedAt: 50,
      experimentIds: classroom.experimentIds,
      experiments: [],
    })

  it('round-trips experiments with completion, attempts and reflection', () => {
    const data = base()
    data.experiments = [
      { experimentId: 'corrosion-exposure', completed: true, predictionGrade: 'correct', explanationAttempts: 3, reflection: 'The scratched one rusted first.' },
      { experimentId: 'fruit-juice-objective', completed: false, predictionGrade: null, explanationAttempts: 0 },
      { experimentId: 'poly-coat', completed: true, predictionGrade: 'incorrect', explanationAttempts: 10, explanationFirstTryAll: true, reflection: 'The liner stayed behind.' },
    ]
    expect(parseResultFile(createResultText(data))).toEqual({ ok: true, value: data })
  })

  it('round-trips explanationFirstTryAll with and without a reflection, and rejects non-booleans', () => {
    const withBoth = base()
    withBoth.experiments = [
      { experimentId: 'fruit-juice-objective', completed: true, predictionGrade: 'correct', explanationAttempts: 9, explanationFirstTryAll: false, reflection: 'Glass fooled me first.' },
    ]
    expect(parseResultFile(createResultText(withBoth))).toEqual({ ok: true, value: withBoth })
    const firstTryOnly = base()
    firstTryOnly.experiments = [
      { experimentId: 'fruit-juice-objective', completed: true, predictionGrade: 'correct', explanationAttempts: 8, explanationFirstTryAll: true },
    ]
    expect(parseResultFile(createResultText(firstTryOnly))).toEqual({ ok: true, value: firstTryOnly })
    const bad = base()
    bad.experiments = [
      { experimentId: 'fruit-juice-objective', completed: true, predictionGrade: 'correct', explanationAttempts: 8, explanationFirstTryAll: 'yes' as never },
    ]
    expect(parseResultFile(createResultText(bad)).ok).toBe(false)
  })

  it('round-trips the first prediction choice and first-try misses, and rejects invalid ones', () => {
    const entry = {
      experimentId: 'corrosion-exposure',
      completed: false,
      predictionGrade: 'incorrect' as const,
      explanationAttempts: 2,
      predictionChoice: 'water',
      firstTryMisses: ['exposure-acme-labels'],
    }
    const data = base()
    data.experiments = [entry]
    expect(parseResultFile(createResultText(data))).toEqual({ ok: true, value: data })

    const badChoice = base()
    badChoice.experiments = [{ ...entry, predictionChoice: 'lava' }]
    expect(parseResultFile(createResultText(badChoice))).toEqual({ ok: false, error: 'damaged' })

    const badMiss = base()
    badMiss.experiments = [{ ...entry, firstTryMisses: ['not-an-item'] }]
    expect(parseResultFile(createResultText(badMiss))).toEqual({ ok: false, error: 'damaged' })

    const duplicateMiss = base()
    duplicateMiss.experiments = [{ ...entry, firstTryMisses: ['exposure-acme-labels', 'exposure-acme-labels'] }]
    expect(parseResultFile(createResultText(duplicateMiss))).toEqual({ ok: false, error: 'damaged' })

    const contradictory = base()
    contradictory.experiments = [{ ...entry, completed: true, explanationFirstTryAll: true }]
    expect(parseResultFile(createResultText(contradictory))).toEqual({ ok: false, error: 'damaged' })
  })

  it('round-trips an empty result (nothing started yet) and rejects damage or wrong files', () => {
    expect(parseResultFile(createResultText(base()))).toEqual({ ok: true, value: base() })
    const corrupted = JSON.parse(createResultText(base()))
    corrupted.checksum = 'fnv1a-00000000'
    expect(parseResultFile(JSON.stringify(corrupted)).ok).toBe(false)
    const missionEra = JSON.parse(createResultText(base()))
    missionEra.version = 1
    expect(parseResultFile(JSON.stringify(missionEra))).toEqual({ ok: false, error: 'older' })
    const withMissions = JSON.parse(createResultText(base()))
    withMissions.data.missions = []
    withMissions.checksum = classroomChecksum(withMissions.data)
    expect(parseResultFile(JSON.stringify(withMissions)).ok).toBe(false)
    expect(parseResultFile(JSON.stringify({ format: 'rust-coast-class-pack' }))).toEqual({ ok: false, error: 'wrongType' })
  })

  it('rejects unknown experiments, bad grades and oversized reflections', () => {
    const mutate = (fn: (data: ReturnType<typeof base>) => void) => {
      const data = base()
      data.experiments = [{ experimentId: 'fruit-juice-objective', completed: true, predictionGrade: 'correct', explanationAttempts: 1 }]
      fn(data)
      data.experiments[0]!.experimentId = data.experiments[0]!.experimentId // no-op anchor
      return parseResultFile(createResultText(data)).ok
    }
    expect(mutate((d) => { d.experiments[0]!.experimentId = 'no-such-experiment' })).toBe(false)
    expect(mutate((d) => { d.experiments[0]!.predictionGrade = 'excellent' as never })).toBe(false)
    expect(mutate((d) => { d.experiments[0]!.reflection = 'x'.repeat(1001) })).toBe(false)
    expect(mutate((d) => { d.experiments[0]!.explanationAttempts = -1 })).toBe(false)
    expect(mutate((d) => { d.experiments.push({ ...d.experiments[0]! }) })).toBe(false)
  })

  it('resultDataFrom carries only the labs assigned to the class', () => {
    const data = resultDataFrom({
      resultId: 'result-1234', classId: classroom.id, nickname: 'Ama', exportedAt: 50,
      experimentIds: ['poly-coat'],
      experiments: [
        { experimentId: 'corrosion-exposure', completed: true, predictionGrade: 'correct', explanationAttempts: 8 },
        { experimentId: 'poly-coat', completed: false, predictionGrade: 'ungraded', explanationAttempts: 2 },
      ],
    })
    expect(data.experiments).toEqual([{ experimentId: 'poly-coat', completed: false, predictionGrade: 'ungraded', explanationAttempts: 2 }])
    expect(parseResultFile(createResultText(data)).ok).toBe(true)
  })
})
