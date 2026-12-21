// Pure derivations for the student hub: lab availability and notebook
// evidence from real saved progress. No React, no DOM — unit-tested with
// fixture records. Every catalogue lab is openable in the lab frame today
// (basic or complete), so no row is ever described as merely upcoming:
// mission benches gate only their own button, never the lab link.
import type { Experiment } from '../../content/experiments'
import type { MissionProgress } from '../../data/schema'

export type LabStatus = 'start' | 'resume' | 'review' | 'assigned-only' | 'lab-ready' | 'lab-basic'

/** The mission behind an experiment's bench, parsed from its href (`#/mission/shipyard` → `shipyard`). */
export function experimentMissionId(exp: Experiment): string | null {
  if (!exp.benchHref) return null
  const m = /^#\/mission\/([^/?]+)/.exec(exp.benchHref)
  return m ? decodeURIComponent(m[1]!) : null
}

/**
 * Availability for one catalogue row.
 * - `assignedMissionIds` null means the free Explore profile (no teacher gate);
 *   a set means a class profile, where only assigned mission benches open.
 * - No mission bench behind the experiment → its lab availability straight
 *   from the catalogue status: a complete lab ('lab-ready') or a completable
 *   basic lab ('lab-basic'). The lab link shows either way.
 */
export function labStatus(
  exp: Experiment,
  record: MissionProgress | undefined,
  assignedMissionIds: ReadonlySet<string> | null,
): LabStatus {
  const missionId = experimentMissionId(exp)
  if (missionId === null) return exp.status === 'lab-ready' ? 'lab-ready' : 'lab-basic'
  if (assignedMissionIds !== null && !assignedMissionIds.has(missionId)) return 'assigned-only'
  if (record?.status === 'solved') return 'review'
  if (record?.status === 'in-progress') return 'resume'
  return 'start'
}

export interface RecentInvestigation {
  missionId: string
  exp: Experiment | null
  record: MissionProgress
}

/** Saved investigations, most recently touched first. */
export function recentInvestigations(
  records: readonly MissionProgress[],
  experiments: readonly Experiment[],
  limit = 4,
): RecentInvestigation[] {
  const byMission = new Map<string, Experiment>()
  for (const e of experiments) {
    const id = experimentMissionId(e)
    if (id !== null) byMission.set(id, e)
  }
  return [...records]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit)
    .map((record) => ({ missionId: record.missionId, exp: byMission.get(record.missionId) ?? null, record }))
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
