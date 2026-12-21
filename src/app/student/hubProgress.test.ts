import { describe, expect, it } from 'vitest'
import { experiments, type Experiment } from '../../content/experiments'
import type { MissionProgress } from '../../data/schema'
import { experimentMissionId, labStatus, notebookEvidence, recentInvestigations } from './hubProgress'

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

const built = experiments.find((e) => e.number === 3)!
const completeLab = experiments.find((e) => e.number === 1)!
const basicLab: Experiment = { ...completeLab, status: 'in-design' } // synthetic: all six shipped labs are complete now

describe('experimentMissionId', () => {
  it('parses the bench mission from the href', () => {
    expect(experimentMissionId(built)).toBe('shipyard')
  })

  it('is null when the experiment has no mission bench (its lab still runs)', () => {
    expect(experimentMissionId(completeLab)).toBeNull()
  })

  it('is null for a malformed href', () => {
    const weird: Experiment = { ...built, benchHref: '#/elsewhere' }
    expect(experimentMissionId(weird)).toBeNull()
  })
})

describe('labStatus', () => {
  it('labs without a mission bench report their own verified availability, never upcoming', () => {
    expect(labStatus(completeLab, record(), null)).toBe('lab-ready')
    expect(labStatus(completeLab, undefined, new Set(['shipyard']))).toBe('lab-ready')
    expect(labStatus(basicLab, undefined, null)).toBe('lab-basic')
    expect(labStatus(basicLab, record(), new Set())).toBe('lab-basic')
  })

  it('starts, resumes and reviews the built bench from real progress', () => {
    expect(labStatus(built, undefined, null)).toBe('start')
    expect(labStatus(built, record({ status: 'not-started' }), null)).toBe('start')
    expect(labStatus(built, record({ status: 'in-progress' }), null)).toBe('resume')
    expect(labStatus(built, record({ status: 'solved', stars: 2 }), null)).toBe('review')
  })

  it('gates unassigned benches for class profiles only', () => {
    expect(labStatus(built, undefined, new Set())).toBe('assigned-only')
    expect(labStatus(built, undefined, new Set(['shipyard']))).toBe('start')
    expect(labStatus(built, record(), new Set(['other']))).toBe('assigned-only')
  })
})

describe('recentInvestigations', () => {
  it('sorts newest first, maps the experiment, and caps the list', () => {
    const rows = recentInvestigations(
      [
        record({ missionId: 'shipyard', updatedAt: 10 }),
        record({ missionId: 'bridge', updatedAt: 30 }),
        record({ missionId: 'shipyard', updatedAt: 20 }),
      ],
      experiments,
      2,
    )
    expect(rows.map((r) => r.record.updatedAt)).toEqual([30, 20])
    expect(rows[0]!.missionId).toBe('bridge')
    expect(rows[0]!.exp).toBeNull()
    expect(rows[1]!.exp?.number).toBe(3)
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
