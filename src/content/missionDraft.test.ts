import { describe, expect, it } from 'vitest'
import type { MissionFlowDraft } from './missionDraft'
import { missionFlowDraftProblems } from './missionDraft'

const shipyardDraft = {
  experiment: { kind: 'galvanic-pair' },
  prediction: { kind: 'galvanic-pair', prompt: 'Which metal will corrode?', pair: ['Fe', 'Cu'] },
} satisfies MissionFlowDraft

const bridgeCandidate = {
  experiment: { kind: 'surface-comparison', pendingGuide: true },
  prediction: {
    kind: 'qualitative-outcome',
    prompt: 'What do you expect to happen?',
    choices: [
      { id: 'first', text: 'The first outcome' },
      { id: 'second', text: 'The second outcome' },
    ],
    graded: false,
    pendingGuide: true,
    pendingScience: true,
  },
} satisfies MissionFlowDraft

const pipelineCandidate = {
  experiment: { kind: 'protection-scenario', pendingGuide: true },
  prediction: {
    kind: 'qualitative-outcome',
    prompt: 'What do you expect to happen?',
    choices: [
      { id: 'first', text: 'The first outcome' },
      { id: 'second', text: 'The second outcome' },
    ],
    graded: false,
    pendingGuide: true,
    pendingScience: true,
  },
} satisfies MissionFlowDraft

describe('pre-guide mission flow drafts', () => {
  it('keeps the current Shipyard pair shape distinct and validates the confirmed fixture', () => {
    expect(shipyardDraft.prediction.kind).toBe('galvanic-pair')
    expect(missionFlowDraftProblems(shipyardDraft)).toEqual([])
  })

  it('represents Bridge and Pipeline as ungraded, evidence-pending candidates, not production answers', () => {
    expect(bridgeCandidate.experiment.kind).toBe('surface-comparison')
    expect(pipelineCandidate.experiment.kind).toBe('protection-scenario')
    for (const candidate of [bridgeCandidate, pipelineCandidate]) {
      expect(candidate.prediction).toMatchObject({
        kind: 'qualitative-outcome',
        graded: false,
        pendingGuide: true,
        pendingScience: true,
      })
      expect(missionFlowDraftProblems(candidate)).toEqual([])
    }
  })

  it('rejects duplicate/empty choice details and identical galvanic metals', () => {
    expect(
      missionFlowDraftProblems({
        ...bridgeCandidate,
        prediction: {
          ...bridgeCandidate.prediction,
          choices: [
            { id: 'same', text: 'One' },
            { id: 'same', text: '' },
          ],
        },
      }),
    ).toEqual([
      'Duplicate qualitative-outcome choice id "same"',
      'Qualitative-outcome choice "same" must have text',
    ])

    expect(
      missionFlowDraftProblems({
        experiment: { kind: 'galvanic-pair' },
        prediction: { kind: 'galvanic-pair', prompt: '', pair: ['Fe', 'Fe'] },
      }),
    ).toEqual(['Prediction prompt must not be empty', 'A galvanic-pair draft needs two different metals'])
  })
})
