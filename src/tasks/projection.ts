// The expedition task projection (V3.1 C16). Pure: no React, no storage.
//
// Status is computed from existing evidence every time — never stored,
// never incremented — so projecting the same records twice (after a repeat
// save, a re-import, a reload) gives the same answer, and there is no
// second score to drift from the evidence. Official tasks read only the
// canonical C04 validator; the official count is those tasks and nothing
// else. Field and application tasks are optional, skippable, and never
// touch the official count. The active objective is a preference, not
// evidence: it chooses what to suggest next and proves nothing.
import type { FixId } from '../content/exp1Voyage'
import { experimentDefFor } from '../content/experimentDefs'
import type { OfficialExperimentId } from '../content/investigations'
import {
  applicationTasks,
  fieldTasks,
  isTaskId,
  officialTasks,
  type ApplicationTaskId,
  type TaskCategory,
  type TaskId,
} from '../content/tasks'
import { experimentSessionKey } from '../data/sessionKey'
import { evaluateCompletion, type InvestigationStatus } from '../sim/completion'
import type { ExperimentSessionState } from '../sim/experiment'
import type { TownChallengeRecord } from '../town/challenge'
import type { FieldObservationRecord, FieldProvenance } from './fieldObservation'

export type TaskStatus = 'not-started' | 'in-progress' | 'done'

/** A scoped pointer to the evidence behind a task's status. */
export type TaskEvidenceRef =
  | { kind: 'lab-session'; scope: string; experimentId: OfficialExperimentId; sessionKey: string; trialCheckpoints: number[] }
  | { kind: 'field-observation'; scope: string; observationId: string; provenance: FieldProvenance }
  | { kind: 'application-record'; scope: string; challengeId: ApplicationTaskId }

/** Everything the projection reads, for one learner scope. */
export interface TaskEvidenceInput {
  scope: string
  labSessions: Partial<Record<OfficialExperimentId, ExperimentSessionState>>
  fieldObservations: readonly FieldObservationRecord[]
  applications: Partial<Record<ApplicationTaskId, TownChallengeRecord>>
  /** The protection the learner chose in the Experiment 1 game, once the ship reached harbour. Game progress, never lab evidence. */
  hullPlan?: FixId | null
}

/** A local suggestion preference. Never evidence; never a gate. */
export interface TaskPreference {
  version: 1
  activeTaskId: TaskId | null
  /** Optional tasks the learner chose to skip for now. Official tasks cannot be skipped. */
  skipped: TaskId[]
}

export const EMPTY_TASK_PREFERENCE: TaskPreference = { version: 1, activeTaskId: null, skipped: [] }

export interface ProjectedTask {
  id: TaskId
  category: TaskCategory
  optional: boolean
  status: TaskStatus
  skipped: boolean
  evidence: TaskEvidenceRef[]
  /** Official only: the canonical validator's status, including 'mastered'. */
  investigationStatus?: InvestigationStatus
  /** Official only: required conditions still missing evidence, plus one if the explanation is not passed. */
  missingCount?: number
  /** Official only: the first condition still missing, for "what to do next". */
  nextConditionLabel?: string | null
  /** Field only: which provenance kinds back it (so the view can label manual/curated honestly). */
  provenances?: FieldProvenance[]
  /**
   * Application only: false while the decision waits for its linked
   * investigation to be officially completed (V3.2 pier). Derived, never stored.
   */
  available?: boolean
  experimentId?: OfficialExperimentId
}

export interface TaskProjection {
  scope: string
  tasks: ProjectedTask[]
  /** Official investigations completed under the canonical rule, of six. */
  official: { completed: number; total: number }
  active: TaskId | null
  /** Exp1's protection decision: a plan that reached harbour in its game, or a pier decision saved before v3. */
  protectionDone: boolean
}

function projectOfficial(input: TaskEvidenceInput): ProjectedTask[] {
  return officialTasks.map((task) => {
    const def = experimentDefFor(task.experimentId)!
    const state = input.labSessions[task.experimentId]
    const evaluation = state ? evaluateCompletion(def, state) : null
    const investigationStatus: InvestigationStatus = evaluation?.status ?? 'not-started'
    const trialCheckpoints = state ? state.checkpoints.filter((c) => c.kind === 'trial').map((c) => c.seq) : []
    const evidence: TaskEvidenceRef[] =
      state && investigationStatus !== 'not-started'
        ? [
            {
              kind: 'lab-session',
              scope: input.scope,
              experimentId: task.experimentId,
              sessionKey: experimentSessionKey(input.scope, task.experimentId),
              trialCheckpoints,
            },
          ]
        : []
    const missing = evaluation
      ? new Set(evaluation.missing.map((r) => r.conditionId)).size + (evaluation.explanationPassed ? 0 : 1)
      : null
    return {
      id: task.id,
      category: 'official',
      optional: false,
      status: investigationStatus === 'completed' || investigationStatus === 'mastered' ? 'done' : investigationStatus === 'attempted' ? 'in-progress' : 'not-started',
      skipped: false,
      evidence,
      investigationStatus,
      missingCount: missing ?? undefined,
      nextConditionLabel: evaluation ? (evaluation.missing[0]?.conditionLabel ?? null) : null,
      experimentId: task.experimentId,
    }
  })
}

function projectField(input: TaskEvidenceInput, skipped: ReadonlySet<string>): ProjectedTask[] {
  // One record per id (a repeated save or import is the same observation), in this scope only.
  const byId = new Map<string, FieldObservationRecord>()
  for (const o of input.fieldObservations) if (o.profileId === input.scope) byId.set(o.id, o)
  const observations = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id))
  return fieldTasks.map((task) => {
    const linked = observations.filter((o) => o.taskId === task.id)
    const confirmed = linked.filter((o) => o.confirmed)
    const met = task.requiresTags.every((tag) => confirmed.some((o) => o.tags.includes(tag)))
    const used = confirmed.filter((o) => o.tags.some((tag) => task.requiresTags.includes(tag)))
    return {
      id: task.id,
      category: 'field',
      optional: true,
      status: met ? 'done' : linked.length > 0 ? 'in-progress' : 'not-started',
      skipped: !met && skipped.has(task.id),
      evidence: used.map((o) => ({ kind: 'field-observation', scope: input.scope, observationId: o.id, provenance: o.provenance })),
      provenances: [...new Set(used.map((o) => o.provenance))],
    }
  })
}

function projectApplications(input: TaskEvidenceInput, skipped: ReadonlySet<string>, official: readonly ProjectedTask[]): ProjectedTask[] {
  return applicationTasks.map((task) => {
    const record = input.applications[task.challengeId]
    const status: TaskStatus = record?.completed ? 'done' : record && record.attempts > 0 ? 'in-progress' : 'not-started'
    // A decision that waits for its lab opens when the lab is officially
    // completed. Recorded work is never hidden, whatever the lab's state.
    const labDone = official.some((t) => t.experimentId === task.linkedExperimentId && t.status === 'done')
    const available = !task.opensAfterLinkedLab || labDone || status !== 'not-started'
    return {
      id: task.id,
      category: 'application',
      optional: true,
      status,
      skipped: status !== 'done' && skipped.has(task.id),
      evidence: record ? [{ kind: 'application-record', scope: input.scope, challengeId: task.challengeId }] : [],
      available,
      experimentId: task.linkedExperimentId,
    }
  })
}

/** Keeps only known task ids; official tasks are never skippable. */
export function sanitisePreference(value: unknown): TaskPreference {
  if (typeof value !== 'object' || value === null) return EMPTY_TASK_PREFERENCE
  const r = value as Record<string, unknown>
  if (r.version !== 1) return EMPTY_TASK_PREFERENCE
  const activeTaskId = isTaskId(r.activeTaskId) ? r.activeTaskId : null
  const skipped = Array.isArray(r.skipped)
    ? [...new Set(r.skipped.filter((id): id is TaskId => isTaskId(id) && !id.startsWith('official:')))]
    : []
  return { version: 1, activeTaskId, skipped }
}

/**
 * The one suggested objective: the learner's chosen task while it is still
 * open and not skipped; otherwise the first official investigation already
 * under way, then the first not started; then the first open optional task.
 * Null when everything is done or skipped. No investigation is ever locked;
 * an application waiting for its lab is simply not suggested yet.
 */
export function activeObjective(tasks: readonly ProjectedTask[], preference: TaskPreference): TaskId | null {
  const open = (t: ProjectedTask) => t.status !== 'done' && !t.skipped && t.available !== false
  const chosen = tasks.find((t) => t.id === preference.activeTaskId)
  if (chosen && open(chosen)) return chosen.id
  const official = tasks.filter((t) => t.category === 'official')
  return (
    official.find((t) => t.status === 'in-progress')?.id ??
    official.find((t) => t.status === 'not-started')?.id ??
    tasks.find((t) => t.optional && open(t))?.id ??
    null
  )
}

export function projectTasks(input: TaskEvidenceInput, preferenceValue: unknown = EMPTY_TASK_PREFERENCE): TaskProjection {
  const preference = sanitisePreference(preferenceValue)
  const skipped = new Set<string>(preference.skipped)
  const projectedOfficial = projectOfficial(input)
  const tasks = [...projectedOfficial, ...projectField(input, skipped), ...projectApplications(input, skipped, projectedOfficial)]
  const official = tasks.filter((t) => t.category === 'official')
  return {
    scope: input.scope,
    tasks,
    official: { completed: official.filter((t) => t.status === 'done').length, total: official.length },
    active: activeObjective(tasks, preference),
    protectionDone: Boolean(input.hullPlan) || input.applications['pier-protection']?.completed === true,
  }
}
