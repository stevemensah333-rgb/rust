// V3.2 marks, achievements and ranks (G03-G05). Pure: no React, no DOM, no
// storage. Everything is derived from the existing canonical evidence on
// every call (the C16 projection, evaluateCompletion, field observations and
// application records), so repeating, replaying or re-importing the same
// evidence gives the same answer. Nothing is stored or counted, and nothing
// here can change the official 6/6. The canonical first-try `mastered`
// status is not used: wrong first answers, wrong predictions and extra
// attempts never cost anything.
import { ACHIEVEMENT_IDS, type AchievementId } from '../content/achievements'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { ranks, type RankDef } from '../content/ranks'
import { APPLICATION_FOR_EXPERIMENT } from '../content/tasks'
import { evaluateCompletion } from '../sim/completion'
import type { ExperimentSessionState } from '../sim/experiment'
import { appliedExperiments } from '../town/route'
import { projectTasks, type TaskEvidenceInput } from './projection'

export interface LabMarks {
  /** Completed by the official validator (no first-try rule). */
  completed: boolean
  /** Linked application decision done; null when the lab has no application. */
  applied: boolean | null
}

export type MarksByLab = Record<OfficialExperimentId, LabMarks>

export function marksFor(evidence: TaskEvidenceInput): MarksByLab {
  const projection = projectTasks(evidence)
  const applied = appliedExperiments(projection)
  const completed = new Set(projection.tasks.filter((t) => t.category === 'official' && t.status === 'done').map((t) => t.experimentId))
  return Object.fromEntries(
    OFFICIAL_EXPERIMENT_IDS.map((id) => [
      id,
      { completed: completed.has(id), applied: APPLICATION_FOR_EXPERIMENT[id] === undefined ? null : applied.has(id) },
    ]),
  ) as MarksByLab
}

export function rankFor(evidence: TaskEvidenceInput): RankDef {
  const count = projectTasks(evidence).official.completed
  return [...ranks].reverse().find((r) => count >= r.minCompleted) ?? ranks[0]!
}

const PROTECTION_ITEMS = ['exposure-protect-choice', 'polycoat-protect-panel', 'fruit-juice-transfer-shipyard']
const OBSERVATION_FIRST_ITEMS = ['exposure-observation-first', 'polycoat-observation-first']

const answeredCorrectly = (s: ExperimentSessionState, items: readonly string[]) =>
  s.explainAttempts.some((a) => a.correct && items.includes(a.itemId))

export function achievementsFor(evidence: TaskEvidenceInput): Set<AchievementId> {
  const earned = new Set<AchievementId>()
  const projection = projectTasks(evidence)
  const completed = (id: OfficialExperimentId) =>
    projection.tasks.some((t) => t.category === 'official' && t.experimentId === id && t.status === 'done')
  const sessions = OFFICIAL_EXPERIMENT_IDS.flatMap((id) => {
    const state = evidence.labSessions[id]
    const def = experimentDefFor(id)
    return state && def ? [{ def, state }] : []
  })

  if (sessions.some(({ def, state }) => evaluateCompletion(def, state).requirements.some((r) => r.evidence.kind === 'learner-note' && r.met))) {
    earned.add('keen-observer')
  }
  if (completed('corrosion-exposure')) earned.add('corrosion-detective')
  if (completed('mr-copper-miss-sulfate')) earned.add('metal-master')
  if (completed('fruit-juice-objective')) earned.add('circuit-explorer')
  if (
    sessions.some(({ state }) => answeredCorrectly(state, PROTECTION_ITEMS)) ||
    Object.values(evidence.applications).some((r) => r?.completed === true)
  ) {
    earned.add('protection-specialist')
  }
  if (evidence.fieldObservations.some((o) => o.profileId === evidence.scope && o.confirmed && (o.provenance === 'field-manual' || o.provenance === 'field-photo'))) {
    earned.add('field-researcher')
  }
  if (sessions.some(({ state }) => state.predictionHistory.length > 0 && answeredCorrectly(state, OBSERVATION_FIRST_ITEMS))) {
    earned.add('scientific-thinker')
  }
  // The pier decision is added in a later task; until Exp1 has an application
  // this is never earned.
  const pierApplication = APPLICATION_FOR_EXPERIMENT['corrosion-exposure']
  if (pierApplication !== undefined && appliedExperiments(projection).has('corrosion-exposure')) earned.add('harbour-protector')

  return new Set(ACHIEVEMENT_IDS.filter((id) => earned.has(id)))
}
