// Pure derivations for the student hub: lab availability and notebook
// evidence from real saved progress. No React, no DOM — unit-tested with
// fixture records. Every catalogue lab is openable in the lab frame today
// (basic or complete), so no row is ever described as merely upcoming.
import type { Experiment } from '../../content/experiments'
import type { MissionProgress } from '../../data/schema'

export type LabStatus = 'lab-ready' | 'lab-basic'

/**
 * Availability for one catalogue row, from the catalogue's verified status.
 * Every official lab opens directly for every learner scope (V3.1: no story
 * gate; an assigned lab can start immediately). Legacy town missions are never
 * a catalogue row's bench or status (C02).
 */
export function labStatus(exp: Experiment): LabStatus {
  return exp.status === 'lab-ready' ? 'lab-ready' : 'lab-basic'
}

export interface RecentInvestigation {
  missionId: string
  record: MissionProgress
}

/** Saved legacy mission records, most recently touched first. They are history, not official investigations. */
export function recentInvestigations(records: readonly MissionProgress[], limit = 4): RecentInvestigation[] {
  return [...records]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit)
    .map((record) => ({ missionId: record.missionId, record }))
}

export interface EvidenceEntry {
  missionId: string
  questionId: string
  correct: boolean
  answer?: string
  updatedAt: number
}

/** Saved predictions across records, newest records first, capped for the notebook list. */
export function notebookEvidence(records: readonly MissionProgress[], limit = 8): EvidenceEntry[] {
  const out: EvidenceEntry[] = []
  for (const r of [...records].sort((a, b) => b.updatedAt - a.updatedAt)) {
    for (const p of r.predictions) {
      out.push({
        missionId: r.missionId,
        questionId: p.questionId,
        correct: p.correct,
        answer: p.answer,
        updatedAt: r.updatedAt,
      })
    }
  }
  return out.slice(0, limit)
}
