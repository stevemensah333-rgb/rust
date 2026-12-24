// Expedition task definitions (V3.1 playbook C16; proposal §3.4).
//
// Tasks are a projection over evidence that already exists elsewhere — they
// hold no progress of their own. Three categories:
// - official: one per canonical investigation (src/content/investigations.ts).
//   Status comes only from the C04 validator (src/sim/completion.ts); these
//   are the only tasks that count toward the official 6/6.
// - field (optional): safe real-world observation assignments. Satisfied by
//   learner-confirmed field observations, or a clearly labelled manual
//   description or curated example. No camera, photo or model is required.
//   Never changes official progress.
// - application (optional): a fictional protection decision that uses an
//   official investigation's evidence. Never certifies a real structure and
//   never substitutes for lab completion.
//
// IDs are stable strings (`<category>:<id>`): saved preferences and evidence
// links refer to them, so never rename one.
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from './investigations'

export type TaskCategory = 'official' | 'field' | 'application'

export type FieldAssignmentId = 'visible-corrosion' | 'protective-coating' | 'coated-vs-uncoated'
export type ApplicationTaskId = 'shipyard-anode' | 'pier-protection'

export type OfficialTaskId = `official:${OfficialExperimentId}`
export type FieldTaskId = `field:${FieldAssignmentId}`
export type ApplicationTaskIdFull = `application:${ApplicationTaskId}`
export type TaskId = OfficialTaskId | FieldTaskId | ApplicationTaskIdFull

/** What a confirmed field observation says it shows. Learner-chosen, never inferred from a photo. */
export type FieldObservationTag = 'visible-corrosion' | 'protective-coating' | 'coated-object' | 'uncoated-object'

export interface OfficialTaskDef {
  id: OfficialTaskId
  category: 'official'
  experimentId: OfficialExperimentId
}

export interface FieldTaskDef {
  id: FieldTaskId
  category: 'field'
  title: string
  /** One short action sentence for the learner. */
  brief: string
  /** Shown with the task, always. */
  safety: string
  /**
   * Reviewed deterministic predicate: every tag must appear on at least one
   * confirmed observation linked to this task, in the learner's scope.
   */
  requiresTags: readonly FieldObservationTag[]
  /** Official investigations this assignment connects to (links only; no credit flows either way). */
  relatedExperimentIds: readonly OfficialExperimentId[]
}

export interface ApplicationTaskDef {
  id: ApplicationTaskIdFull
  category: 'application'
  title: string
  brief: string
  /** The existing town-challenge record that holds the learner's decision. */
  challengeId: ApplicationTaskId
  /** The official investigation whose evidence the decision draws on. */
  linkedExperimentId: OfficialExperimentId
  /**
   * True when the decision opens only once the linked investigation is
   * officially completed (or a decision is already recorded). Derived every
   * time from evidence, never stored. Owner ruling 24 Dec 2026 ("gate
   * both"): true for every decision.
   */
  opensAfterLinkedLab: boolean
}

export type TaskDef = OfficialTaskDef | FieldTaskDef | ApplicationTaskDef

const FIELD_SAFETY =
  'Only look at things you can reach safely and are allowed to see. Do not touch rusty, sharp or unstable things, go onto building sites or private land, or try experiments outside class. A photo is optional.'

export const officialTasks: readonly OfficialTaskDef[] = OFFICIAL_EXPERIMENT_IDS.map((experimentId) => ({
  id: `official:${experimentId}` as const,
  category: 'official' as const,
  experimentId,
}))

// Proposal §3.4 field assignment examples (V3.1, 22 December 2026).
export const fieldTasks: readonly FieldTaskDef[] = [
  {
    id: 'field:visible-corrosion',
    category: 'field',
    title: 'Spot visible corrosion',
    brief: 'Find something nearby with rust or other visible corrosion and describe what you see.',
    safety: FIELD_SAFETY,
    requiresTags: ['visible-corrosion'],
    relatedExperimentIds: ['corrosion-exposure'],
  },
  {
    id: 'field:protective-coating',
    category: 'field',
    title: 'Find a protective coating',
    brief: 'Find an object with paint, plastic, zinc or another coating that protects the metal, and describe it.',
    safety: FIELD_SAFETY,
    requiresTags: ['protective-coating'],
    relatedExperimentIds: ['poly-coat', 'silver-pennies'],
  },
  {
    id: 'field:coated-vs-uncoated',
    category: 'field',
    title: 'Compare coated and uncoated',
    brief: 'Find a coated object and an uncoated one of a similar kind, and compare how they look.',
    safety: FIELD_SAFETY,
    requiresTags: ['coated-object', 'uncoated-object'],
    relatedExperimentIds: ['poly-coat'],
  },
]

// The application decisions (src/town/challenge.ts, tables in
// src/content/challenges.ts): the shipyard applies the Exp3 cell's
// anode/cathode idea; the pier (V3.2 Task 7) applies Exp1's rust cell to the
// Rusting Pier's steel legs. Each opens once its lab is completed.
export const applicationTasks: readonly ApplicationTaskDef[] = [
  {
    id: 'application:shipyard-anode',
    category: 'application',
    title: 'Protect Kojo’s boat',
    brief: 'Choose how to protect the steel hull and say why your plan should work.',
    challengeId: 'shipyard-anode',
    linkedExperimentId: 'fruit-juice-objective',
    opensAfterLinkedLab: true,
  },
  {
    id: 'application:pier-protection',
    category: 'application',
    title: 'Protect the Rusting Pier',
    brief: 'Choose how to protect the pier’s steel legs and say why your plan should work.',
    challengeId: 'pier-protection',
    linkedExperimentId: 'corrosion-exposure',
    opensAfterLinkedLab: true,
  },
]

/**
 * Which optional application decision belongs to which official lab (V3.2).
 * Labs not listed have no application, so they top out at "completed" on the
 * route and never read "mastered".
 */
export const APPLICATION_FOR_EXPERIMENT: Readonly<Partial<Record<OfficialExperimentId, ApplicationTaskIdFull>>> = {
  'corrosion-exposure': 'application:pier-protection',
  'fruit-juice-objective': 'application:shipyard-anode',
}

export const taskDefs: readonly TaskDef[] = [...officialTasks, ...fieldTasks, ...applicationTasks]

const TASK_IDS: ReadonlySet<string> = new Set(taskDefs.map((t) => t.id))

export function isTaskId(id: unknown): id is TaskId {
  return typeof id === 'string' && TASK_IDS.has(id)
}

export function taskDefFor(id: TaskId): TaskDef {
  // Total by construction: TaskId is derived from these lists (tasks.test.ts).
  return taskDefs.find((t) => t.id === id)!
}
