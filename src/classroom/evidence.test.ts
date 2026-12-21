import { describe, expect, it } from 'vitest'
import { experimentEvidenceSummaries, missionQuizPatterns, missionQuizSummaries } from './evidence'
import type { ResultData } from './contracts'

function submission(nickname: string, experiments: ResultData['experiments']): ResultData {
  return {
    resultId: `result-${nickname}`,
    classId: 'class-abc-123',
    nickname,
    exportedAt: 100,
    missions: [
      {
        missionId: 'shipyard',
        status: 'solved',
        stars: 3,
        predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }],
      },
    ],
    ...(experiments ? { experiments } : {}),
  }
}

describe('experimentEvidenceSummaries', () => {
  it('returns nothing when no lab evidence was submitted', () => {
    expect(experimentEvidenceSummaries([])).toEqual([])
    expect(experimentEvidenceSummaries([submission('Ama', undefined)])).toEqual([])
  })

  it('counts completion, prediction grades, choices, misses and reflections per lab', () => {
    const summaries = experimentEvidenceSummaries([
      submission('Ama', [
        {
          experimentId: 'fruit-juice-objective',
          completed: true,
          predictionGrade: 'correct',
          predictionChoice: 'sample',
          explanationAttempts: 9,
          explanationFirstTryAll: false,
          firstTryMisses: ['fruit-juice-why-difference'],
          reflection: 'Glass fooled me first.',
        },
        {
          experimentId: 'corrosion-exposure',
          completed: true,
          predictionGrade: 'correct',
          predictionChoice: 'peroxideSalt',
          explanationAttempts: 8,
          explanationFirstTryAll: true,
        },
      ]),
      submission('Kojo', [
        {
          experimentId: 'fruit-juice-objective',
          completed: true,
          predictionGrade: 'incorrect',
          predictionChoice: 'copper',
          explanationAttempts: 10,
          explanationFirstTryAll: false,
          firstTryMisses: ['fruit-juice-why-difference', 'fruit-juice-pathways'],
        },
      ]),
      submission('Esi', [
        {
          experimentId: 'fruit-juice-objective',
          completed: false,
          predictionGrade: 'incorrect',
          predictionChoice: 'copper',
          explanationAttempts: 2,
          firstTryMisses: ['fruit-juice-why-difference'],
        },
      ]),
    ])

    expect(summaries.map((s) => s.experimentId)).toEqual(['fruit-juice-objective', 'corrosion-exposure'])

    const fruit = summaries[0]!
    expect(fruit.evidenceLearners).toBe(3)
    expect(fruit.completed).toBe(2)
    expect(fruit.prediction).toEqual({ correct: 1, incorrect: 2, ungraded: 0, notRecorded: 0 })
    // Sorted by count, then choice id.
    expect(fruit.predictionChoices).toEqual([
      { choiceId: 'copper', count: 2, correctFirstTry: 0 },
      { choiceId: 'sample', count: 1, correctFirstTry: 1 },
    ])
    expect(fruit.explanation.attemptsTotal).toBe(21)
    expect(fruit.explanation.firstTryAll).toBe(0)
    // Only the two completed labs count toward first-try outcomes; Esi is mid-lab.
    expect(fruit.explanation.hadFirstTryMiss).toBe(2)
    expect(fruit.explanation.firstTryNotRecorded).toBe(0)
    expect(fruit.explanation.missDetailLearners).toBe(3)
    expect(fruit.explanation.missesByItem).toEqual([
      { itemId: 'fruit-juice-why-difference', count: 3 },
      { itemId: 'fruit-juice-pathways', count: 1 },
    ])
    expect(fruit.reflections).toEqual([{ nickname: 'Ama', text: 'Glass fooled me first.' }])

    const corrosion = summaries[1]!
    expect(corrosion.completed).toBe(1)
    expect(corrosion.explanation.firstTryAll).toBe(1)
    expect(corrosion.explanation.missesByItem).toEqual([])
  })

  it('puts older records without the additive fields into the not-recorded buckets', () => {
    const summaries = experimentEvidenceSummaries([
      submission('Ama', [
        {
          experimentId: 'poly-coat',
          completed: true,
          predictionGrade: null,
          explanationAttempts: 10,
          explanationFirstTryAll: false,
        },
      ]),
    ])
    const poly = summaries[0]!
    expect(poly.prediction).toEqual({ correct: 0, incorrect: 0, ungraded: 0, notRecorded: 1 })
    expect(poly.predictionChoices).toEqual([])
    expect(poly.explanation.hadFirstTryMiss).toBe(1)
    expect(poly.explanation.missDetailLearners).toBe(0)
    expect(poly.explanation.missesByItem).toEqual([])
  })

  it('counts ungraded predictions separately from missing ones', () => {
    const summaries = experimentEvidenceSummaries([
      submission('Ama', [
        {
          experimentId: 'fruit-juice-objective',
          completed: false,
          predictionGrade: 'ungraded',
          predictionChoice: 'sample',
          explanationAttempts: 0,
        },
      ]),
    ])
    expect(summaries[0]!.prediction).toEqual({ correct: 0, incorrect: 0, ungraded: 1, notRecorded: 0 })
    expect(summaries[0]!.predictionChoices).toEqual([{ choiceId: 'sample', count: 1, correctFirstTry: 0 }])
  })
})

describe('mission quiz evidence', () => {
  function withQuiz(nickname: string, quiz: ResultData['missions'][number] extends infer _T ? Partial<ResultData['missions'][number]> : never): ResultData {
    const base = submission(nickname, undefined)
    return { ...base, missions: [{ ...base.missions[0]!, ...quiz }] }
  }

  it('summarises completed quizzes and counts first-try misses by question', () => {
    const submissions = [
      withQuiz('Ama', { quizCompleted: true, quizFirstTryAll: false, quizFirstTryMisses: ['shipyard-why-steel'] }),
      withQuiz('Kofi', { quizCompleted: true, quizFirstTryAll: true }),
      withQuiz('Esi', {}),
    ]
    expect(missionQuizSummaries(submissions)).toEqual([
      { missionId: 'shipyard', submitted: 3, completed: 2, firstTryAll: 1, hadMiss: 1, notRecorded: 0 },
    ])
    expect(missionQuizPatterns(submissions)).toEqual([
      { missionId: 'shipyard', questionId: 'shipyard-why-steel', count: 1 },
    ])
  })

  it('returns empty patterns for legacy results without quiz fields', () => {
    const submissions = [submission('Ama', undefined)]
    expect(missionQuizPatterns(submissions)).toEqual([])
    expect(missionQuizSummaries(submissions)).toEqual([
      { missionId: 'shipyard', submitted: 1, completed: 0, firstTryAll: 0, hadMiss: 0, notRecorded: 0 },
    ])
  })
})
