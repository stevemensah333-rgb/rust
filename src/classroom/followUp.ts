// What a teacher should follow up for one learner and one lab, from the
// latest result file. Keeps "evidence is missing" (the bench work isn't
// done) separate from "answers were wrong" (the explanation needed retries).
// Pure; no React.
import type { ExperimentResult } from './contracts'

export type FollowUp =
  | { kind: 'no-file' }
  | { kind: 'evidence-missing'; met: number; required: number }
  | { kind: 'explanation-unfinished' }
  | { kind: 'not-finished' }
  | { kind: 'wrong-first-try'; count: number }
  | { kind: 'retries' }
  | { kind: 'all-right-first-try' }
  | { kind: 'finished' }

export function followUpOf(record: ExperimentResult | undefined): FollowUp {
  if (!record) return { kind: 'no-file' }
  if (!record.completed) {
    // Older files carry no evidence count: say only that it isn't finished.
    if (!record.evidence) return { kind: 'not-finished' }
    const { met, required } = record.evidence
    return met < required ? { kind: 'evidence-missing', met, required } : { kind: 'explanation-unfinished' }
  }
  if (record.mastered || record.explanationFirstTryAll === true) return { kind: 'all-right-first-try' }
  if (record.firstTryMisses && record.firstTryMisses.length > 0) return { kind: 'wrong-first-try', count: record.firstTryMisses.length }
  if (record.explanationFirstTryAll === false) return { kind: 'retries' }
  return { kind: 'finished' }
}
