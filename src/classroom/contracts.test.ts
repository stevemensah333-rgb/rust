import { describe, expect, it } from 'vitest'
import type { ClassRecord, MissionProgress } from '../data/schema'
import {
  classroomChecksum,
  createClassPackText,
  createResultText,
  parseClassPack,
  parseResultFile,
  resultDataFromProgress,
} from './contracts'

const classroom: ClassRecord = {
  id: 'class-abc-123',
  name: 'Year 9',
  nicknames: ['Ama', 'Kofi'],
  missionIds: ['shipyard'],
  hintsEnabled: false,
  createdAt: 1,
  schemaVersion: 2,
}

const solved: MissionProgress = {
  id: 'student:class-abc-123:ama:shipyard',
  profileId: 'student:class-abc-123:ama',
  missionId: 'shipyard',
  status: 'solved',
  stars: 2,
  checkpoint: null,
  predictions: [{ questionId: 'shipyard-anode', correct: false, answer: 'Cu' }],
  updatedAt: 10,
  schemaVersion: 2,
}

describe('versioned class pack files', () => {
  it('round-trips a class pack without carrying device-only fields', () => {
    const parsed = parseClassPack(createClassPackText(classroom))
    expect(parsed).toEqual({ ok: true, value: {
      id: classroom.id,
      name: classroom.name,
      nicknames: classroom.nicknames,
      missionIds: classroom.missionIds,
      hintsEnabled: false,
      createdAt: 1,
    } })
  })

  it('keeps its checksum valid if JSON object keys are reordered', () => {
    const file = JSON.parse(createClassPackText(classroom)) as Record<string, unknown>
    const data = file.data as Record<string, unknown>
    file.data = { createdAt: data.createdAt, missionIds: data.missionIds, name: data.name, id: data.id, hintsEnabled: data.hintsEnabled, nicknames: data.nicknames }
    expect(parseClassPack(JSON.stringify(file)).ok).toBe(true)
  })

  it('rejects corrupted, unsupported and non-class files', () => {
    const text = createClassPackText(classroom)
    const altered = JSON.parse(text)
    altered.data.name = 'Changed without checksum'
    const newer = JSON.parse(text)
    newer.version = 99
    expect(parseClassPack('{')).toEqual({ ok: false, error: 'wrongType' })
    expect(parseClassPack(JSON.stringify({ format: 'some-other-file' }))).toEqual({ ok: false, error: 'wrongType' })
    expect(parseClassPack(JSON.stringify(newer))).toEqual({ ok: false, error: 'newer' })
    expect(parseClassPack(JSON.stringify(altered))).toEqual({ ok: false, error: 'damaged' })
  })

  it('rejects duplicate names, email addresses and missions not playable in this build', () => {
    for (const change of [
      (data: Record<string, unknown>) => { data.nicknames = ['Ama', 'ama'] },
      (data: Record<string, unknown>) => { data.nicknames = ['teacher@example.com'] },
      (data: Record<string, unknown>) => { data.missionIds = ['pipeline'] },
      (data: Record<string, unknown>) => { data.hintsEnabled = 'yes' },
    ]) {
      const file = JSON.parse(createClassPackText(classroom)) as { data: Record<string, unknown>; checksum: string }
      change(file.data)
      file.checksum = classroomChecksum(file.data)
      expect(parseClassPack(JSON.stringify(file)).ok).toBe(false)
    }
  })
})

describe('versioned student result files', () => {
  it('builds a compact summary with the actual answer for newly recorded predictions', () => {
    const data = resultDataFromProgress({
      resultId: 'result-1234',
      classId: classroom.id,
      nickname: 'Ama',
      exportedAt: 50,
      missionIds: ['shipyard'],
      progress: [solved],
    })
    expect(data.missions[0]).toMatchObject({
      missionId: 'shipyard', status: 'solved', stars: 2,
      predictions: [{ questionId: 'shipyard-anode', correct: false, answer: 'Cu' }],
    })
    expect(parseResultFile(createResultText(data))).toEqual({ ok: true, value: data })
  })

  it('includes not-started assigned missions and keeps legacy answer data optional', () => {
    const result = resultDataFromProgress({
      resultId: 'result-1234', classId: classroom.id, nickname: 'Kofi', exportedAt: 2,
      missionIds: ['shipyard'], progress: [],
    })
    expect(result.missions).toEqual([{ missionId: 'shipyard', status: 'not-started', stars: 0, predictions: [] }])
    result.missions[0]!.predictions = [{ questionId: 'shipyard-anode', correct: false }]
    expect(parseResultFile(createResultText(result)).ok).toBe(true)
  })

  it('round-trips additive mission quiz evidence and rejects contradictions', () => {
    const data = resultDataFromProgress({
      resultId: 'result-1234', classId: classroom.id, nickname: 'Ama', exportedAt: 50,
      missionIds: ['shipyard'], progress: [solved],
      quizByMission: { shipyard: { quizCompleted: true, quizFirstTryAll: false, quizFirstTryMisses: ['shipyard-why-steel'] } },
    })
    expect(data.missions[0]).toMatchObject({
      quizCompleted: true, quizFirstTryAll: false, quizFirstTryMisses: ['shipyard-why-steel'],
    })
    expect(parseResultFile(createResultText(data))).toEqual({ ok: true, value: data })

    const badId = structuredClone(data)
    badId.missions[0]!.quizFirstTryMisses = ['not-a-quiz']
    expect(parseResultFile(createResultText(badId))).toEqual({ ok: false, error: 'damaged' })

    const duplicate = structuredClone(data)
    duplicate.missions[0]!.quizFirstTryMisses = ['shipyard-why-steel', 'shipyard-why-steel']
    expect(parseResultFile(createResultText(duplicate))).toEqual({ ok: false, error: 'damaged' })

    const firstTryAllAlone = structuredClone(data)
    delete firstTryAllAlone.missions[0]!.quizCompleted
    expect(parseResultFile(createResultText(firstTryAllAlone))).toEqual({ ok: false, error: 'damaged' })

    const completedWithoutFlag = structuredClone(data)
    delete completedWithoutFlag.missions[0]!.quizFirstTryAll
    expect(parseResultFile(createResultText(completedWithoutFlag))).toEqual({ ok: false, error: 'damaged' })

    const missWithoutIds = structuredClone(data)
    delete missWithoutIds.missions[0]!.quizFirstTryMisses
    expect(parseResultFile(createResultText(missWithoutIds))).toEqual({ ok: false, error: 'damaged' })
  })

  it('rejects damaged checksums, unknown missions and wrong result files', () => {
    const data = resultDataFromProgress({
      resultId: 'result-1234', classId: classroom.id, nickname: 'Ama', exportedAt: 50,
      missionIds: ['shipyard'], progress: [solved],
    })
    const corrupted = JSON.parse(createResultText(data))
    corrupted.checksum = 'fnv1a-00000000'
    expect(parseResultFile(JSON.stringify(corrupted)).ok).toBe(false)
    const invalid = JSON.parse(createResultText(data))
    invalid.data.missions[0].missionId = 'pipeline'
    expect(parseResultFile(JSON.stringify(invalid)).ok).toBe(false)
    expect(parseResultFile(JSON.stringify({ format: 'rust-coast-class-pack' }))).toEqual({ ok: false, error: 'wrongType' })
  })
})

describe('experiment results in result files (additive v1)', () => {
  const base = () =>
    resultDataFromProgress({
      resultId: 'result-1234',
      classId: classroom.id,
      nickname: 'Ama',
      exportedAt: 50,
      missionIds: ['shipyard'],
      progress: [solved],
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

  it('still imports older v1 files without an experiments section', () => {
    expect(parseResultFile(createResultText(base()))).toEqual({ ok: true, value: base() })
  })

  it('rejects unknown experiments, bad grades and oversized reflections', () => {
    const mutate = (fn: (data: ReturnType<typeof base>) => void) => {
      const data = base()
      data.experiments = [{ experimentId: 'fruit-juice-objective', completed: true, predictionGrade: 'correct', explanationAttempts: 1 }]
      fn(data)
      data.experiments![0]!.experimentId = data.experiments![0]!.experimentId // no-op anchor
      return parseResultFile(createResultText(data)).ok
    }
    expect(mutate((d) => { d.experiments![0]!.experimentId = 'no-such-experiment' })).toBe(false)
    expect(mutate((d) => { d.experiments![0]!.predictionGrade = 'excellent' as never })).toBe(false)
    expect(mutate((d) => { d.experiments![0]!.reflection = 'x'.repeat(1001) })).toBe(false)
    expect(mutate((d) => { d.experiments![0]!.explanationAttempts = -1 })).toBe(false)
    expect(mutate((d) => { d.experiments!.push({ ...d.experiments![0]! }) })).toBe(false)
  })

  it('resultDataFromProgress carries experiments only when provided', () => {
    const withExp = resultDataFromProgress({
      resultId: 'result-1234', classId: classroom.id, nickname: 'Ama', exportedAt: 50,
      missionIds: ['shipyard'], progress: [solved],
      experiments: [{ experimentId: 'poly-coat', completed: false, predictionGrade: 'ungraded', explanationAttempts: 2 }],
    })
    expect(withExp.experiments).toEqual([{ experimentId: 'poly-coat', completed: false, predictionGrade: 'ungraded', explanationAttempts: 2 }])
    expect(parseResultFile(createResultText(withExp)).ok).toBe(true)
    expect(base().experiments).toBeUndefined()
  })
})
