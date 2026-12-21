// Pure aggregation of imported student results into teacher-facing lab
// evidence summaries. Input is the latest submission per student (the
// dashboard's own rule); output counts only what the records actually hold.
// Older v1 files may lack predictionChoice / firstTryMisses /
// explanationFirstTryAll — those learners land in the "not recorded"
// buckets instead of being silently dropped or guessed at.

import type { ExperimentResult, ResultData } from './contracts'

export interface ExperimentChoiceCount {
  choiceId: string
  /** Learners whose first prediction was this choice. */
  count: number
  /** Of those, how many were right on the first try. */
  correctFirstTry: number
}

export interface ExperimentItemMiss {
  itemId: string
  /** Learners who missed this explanation item on their first try. */
  count: number
}

export interface ExperimentEvidence {
  experimentId: string
  /** Students whose latest submission includes any evidence for this lab. */
  evidenceLearners: number
  completed: number
  prediction: {
    correct: number
    incorrect: number
    /** A first prediction was recorded but this lab does not grade it. */
    ungraded: number
    /** No first-prediction grade in the record (older files / not yet predicted). */
    notRecorded: number
  }
  predictionChoices: ExperimentChoiceCount[]
  explanation: {
    /** Total explanation answers, retries included, across these learners. */
    attemptsTotal: number
    /** Completed labs where every explanation item was right first try. */
    firstTryAll: number
    /** Completed labs that needed at least one retry. */
    hadFirstTryMiss: number
    /** Completed labs whose first-try detail the file does not record. */
    firstTryNotRecorded: number
    /** Records carrying item-level first-try misses. */
    missDetailLearners: number
    missesByItem: ExperimentItemMiss[]
  }
  reflections: { nickname: string; text: string }[]
}

function emptyEvidence(experimentId: string): ExperimentEvidence {
  return {
    experimentId,
    evidenceLearners: 0,
    completed: 0,
    prediction: { correct: 0, incorrect: 0, ungraded: 0, notRecorded: 0 },
    predictionChoices: [],
    explanation: {
      attemptsTotal: 0,
      firstTryAll: 0,
      hadFirstTryMiss: 0,
      firstTryNotRecorded: 0,
      missDetailLearners: 0,
      missesByItem: [],
    },
    reflections: [],
  }
}

function addRecord(evidence: ExperimentEvidence, nickname: string, record: ExperimentResult): void {
  evidence.evidenceLearners += 1
  if (record.completed) evidence.completed += 1

  if (record.predictionGrade === 'correct') evidence.prediction.correct += 1
  else if (record.predictionGrade === 'incorrect') evidence.prediction.incorrect += 1
  else if (record.predictionGrade === 'ungraded') evidence.prediction.ungraded += 1
  else evidence.prediction.notRecorded += 1

  if (record.predictionChoice) {
    const existing = evidence.predictionChoices.find((c) => c.choiceId === record.predictionChoice)
    if (existing) {
      existing.count += 1
      if (record.predictionGrade === 'correct') existing.correctFirstTry += 1
    } else {
      evidence.predictionChoices.push({
        choiceId: record.predictionChoice,
        count: 1,
        correctFirstTry: record.predictionGrade === 'correct' ? 1 : 0,
      })
    }
  }

  evidence.explanation.attemptsTotal += record.explanationAttempts
  if (record.completed) {
    if (record.explanationFirstTryAll === true) evidence.explanation.firstTryAll += 1
    else if (record.explanationFirstTryAll === false) evidence.explanation.hadFirstTryMiss += 1
    else evidence.explanation.firstTryNotRecorded += 1
  }
  if (record.firstTryMisses && record.firstTryMisses.length > 0) {
    evidence.explanation.missDetailLearners += 1
    for (const itemId of record.firstTryMisses) {
      const existing = evidence.explanation.missesByItem.find((m) => m.itemId === itemId)
      if (existing) existing.count += 1
      else evidence.explanation.missesByItem.push({ itemId, count: 1 })
    }
  }

  const reflection = record.reflection?.trim()
  if (reflection) evidence.reflections.push({ nickname, text: reflection })
}

export interface MissionQuizPattern {
  missionId: string
  questionId: string
  count: number
}

export interface MissionQuizSummary {
  missionId: string
  /** Latest submissions that include this mission result. */
  submitted: number
  completed: number
  firstTryAll: number
  hadMiss: number
  /** Completed quizzes whose first-try flag a file did not record. */
  notRecorded: number
}

export function missionQuizSummaries(submissions: readonly ResultData[]): MissionQuizSummary[] {
  const byMission = new Map<string, MissionQuizSummary>()
  for (const submission of submissions) {
    for (const mission of submission.missions) {
      let summary = byMission.get(mission.missionId)
      if (!summary) {
        summary = { missionId: mission.missionId, submitted: 0, completed: 0, firstTryAll: 0, hadMiss: 0, notRecorded: 0 }
        byMission.set(mission.missionId, summary)
      }
      summary.submitted += 1
      if (mission.quizCompleted) {
        summary.completed += 1
        if (mission.quizFirstTryAll === true) summary.firstTryAll += 1
        else if (mission.quizFirstTryAll === false) summary.hadMiss += 1
        else summary.notRecorded += 1
      }
    }
  }
  return [...byMission.values()]
}

/** First-try quiz misses by question, most frequent first. */
export function missionQuizPatterns(submissions: readonly ResultData[]): MissionQuizPattern[] {
  const counts = new Map<string, MissionQuizPattern>()
  for (const submission of submissions) {
    for (const mission of submission.missions) {
      for (const questionId of mission.quizFirstTryMisses ?? []) {
        const key = `${mission.missionId}:${questionId}`
        const existing = counts.get(key)
        if (existing) existing.count += 1
        else counts.set(key, { missionId: mission.missionId, questionId, count: 1 })
      }
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.missionId.localeCompare(b.missionId) || a.questionId.localeCompare(b.questionId),
  )
}

const byCountDesc = <T extends { count: number }>(a: T, b: T): number => b.count - a.count

/**
 * One summary per experiment that appears in the submissions, in the order
 * experiments first appear. Choice and item lists are sorted by count
 * (descending), then by id for stability.
 */
export function experimentEvidenceSummaries(submissions: readonly ResultData[]): ExperimentEvidence[] {
  const byId = new Map<string, ExperimentEvidence>()
  for (const submission of submissions) {
    for (const record of submission.experiments ?? []) {
      let evidence = byId.get(record.experimentId)
      if (!evidence) {
        evidence = emptyEvidence(record.experimentId)
        byId.set(record.experimentId, evidence)
      }
      addRecord(evidence, submission.nickname, record)
    }
  }
  const summaries = [...byId.values()]
  for (const evidence of summaries) {
    evidence.predictionChoices.sort((a, b) => byCountDesc(a, b) || a.choiceId.localeCompare(b.choiceId))
    evidence.explanation.missesByItem.sort((a, b) => byCountDesc(a, b) || a.itemId.localeCompare(b.itemId))
  }
  return summaries
}
