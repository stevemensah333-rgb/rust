import { describe, expect, it } from 'vitest'
import { experiments, type Experiment } from '../../content/experiments'
import type { MissionProgress } from '../../data/schema'
import { labStatus, notebookEvidence, recentInvestigations } from './hubProgress'

const record = (over: Partial<MissionProgress> = {}): MissionProgress => ({
  id: 'explore:shipyard',
  profileId: 'explore',
  missionId: 'shipyard',
  status: 'in-progress',
  stars: 0,
  checkpoint: null,
  predictions: [],
  updatedAt: 100,
  schemaVersion: 2,
  ...over,
})

const completeLab = experiments.find((e) => e.number === 1)!
const basicLab: Experiment = { ...completeLab, status: 'in-design' } // synthetic: all six built labs are lab-ready now

describe('labStatus', () => {
  it('every catalogue row reports its own lab availability, never upcoming', () => {
    expect(labStatus(completeLab)).toBe('lab-ready')
    expect(labStatus(basicLab)).toBe('lab-basic')
  })

  it('no official investigation takes its status from a legacy town mission (C02)', () => {
    for (const exp of experiments) expect(labStatus(exp), exp.id).toBe('lab-ready')
  })
})

describe('recentInvestigations', () => {
  it('sorts legacy mission records newest first and caps the list, never labelling them as official labs', () => {
    const rows = recentInvestigations(
      [
        record({ missionId: 'shipyard', updatedAt: 10 }),
        record({ missionId: 'bridge', updatedAt: 30 }),
        record({ missionId: 'shipyard', updatedAt: 20 }),
      ],
      2,
    )
    expect(rows.map((r) => r.record.updatedAt)).toEqual([30, 20])
    expect(rows.map((r) => r.missionId)).toEqual(['bridge', 'shipyard'])
    expect(rows.every((r) => !('exp' in r))).toBe(true)
  })
})

describe('notebookEvidence', () => {
  it('flattens predictions newest-record first with answers kept', () => {
    const rows = notebookEvidence([
      record({
        updatedAt: 5,
        predictions: [{ questionId: 'q-old', correct: false, answer: 'Cu' }],
      }),
      record({
        updatedAt: 9,
        predictions: [
          { questionId: 'q-a', correct: true, answer: 'Zn' },
          { questionId: 'q-b', correct: false },
        ],
      }),
    ])
    expect(rows.map((r) => r.questionId)).toEqual(['q-a', 'q-b', 'q-old'])
    expect(rows[0]).toMatchObject({ correct: true, answer: 'Zn', updatedAt: 9 })
    expect(rows[2]).toMatchObject({ correct: false, answer: 'Cu' })
  })

  it('caps the list and handles empty progress', () => {
    expect(notebookEvidence([])).toEqual([])
    const many = record({
      predictions: Array.from({ length: 12 }, (_, i) => ({ questionId: `q${i}`, correct: true })),
    })
    expect(notebookEvidence([many])).toHaveLength(8)
  })
})
