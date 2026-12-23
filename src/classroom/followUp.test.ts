import { describe, expect, it } from 'vitest'
import { createResultText, parseResultFile, type ExperimentResult } from './contracts'
import { followUpOf } from './followUp'

const base: ExperimentResult = { experimentId: 'corrosion-exposure', completed: false, predictionGrade: 'correct', explanationAttempts: 0 }
const file = (exp: Record<string, unknown>) =>
  parseResultFile(createResultText({ resultId: 'result-1', classId: 'class-abc-123', nickname: 'Ama', exportedAt: 1, experiments: [exp as unknown as ExperimentResult] }))

describe('A17/C09: missing evidence is kept apart from wrong answers', () => {
  it('no file, missing evidence, unfinished explanation, older file', () => {
    expect(followUpOf(undefined)).toEqual({ kind: 'no-file' })
    expect(followUpOf({ ...base, evidence: { met: 2, required: 8 } })).toEqual({ kind: 'evidence-missing', met: 2, required: 8 })
    expect(followUpOf({ ...base, evidence: { met: 8, required: 8 } })).toEqual({ kind: 'explanation-unfinished' })
    expect(followUpOf(base)).toEqual({ kind: 'not-finished' })
  })

  it('finished labs: wrong first answers, retries, all right, unknown detail', () => {
    const done = { ...base, completed: true, evidence: { met: 8, required: 8 } }
    expect(followUpOf({ ...done, explanationFirstTryAll: false, firstTryMisses: ['a', 'b'] })).toEqual({ kind: 'wrong-first-try', count: 2 })
    expect(followUpOf({ ...done, explanationFirstTryAll: false })).toEqual({ kind: 'retries' })
    expect(followUpOf({ ...done, mastered: true, explanationFirstTryAll: true })).toEqual({ kind: 'all-right-first-try' })
    expect(followUpOf({ ...base, completed: true })).toEqual({ kind: 'finished' })
  })
})

describe('result file evidence count (additive)', () => {
  it('files without it still import; a valid count imports', () => {
    expect(file({ ...base }).ok).toBe(true)
    expect(file({ ...base, evidence: { met: 3, required: 8 } }).ok).toBe(true)
    expect(file({ ...base, completed: true, evidence: { met: 8, required: 8 } }).ok).toBe(true)
  })

  it('refuses impossible or contradictory counts', () => {
    for (const evidence of [{ met: 9, required: 8 }, { met: -1, required: 8 }, { met: 1.5, required: 8 }, { met: 1, required: 8, extra: 1 }, { met: 1 }, 'all', null]) {
      expect(file({ ...base, evidence }).ok).toBe(false)
    }
    // Completed but evidence missing is a contradiction.
    expect(file({ ...base, completed: true, evidence: { met: 7, required: 8 } }).ok).toBe(false)
  })
})
