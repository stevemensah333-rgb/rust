// Loads the evidence the expedition task projection reads (V3.1 C16), for
// one learner scope, and the local objective preference.
//
// - Lab sessions: the canonical saved attempt per official experiment, in
//   this scope only (the same keys the labs and backups use).
// - Field observations: the learner's saved Field Scan notes in this scope
//   (src/data/fieldObservations.ts, A15). Only confirmed ones count.
// - Application decisions: each learner's own town-challenge records (the
//   shipyard, and any pier decision saved before v3), keyed by scope (src/data/townChallenges.ts, V3.2),
//   so one learner's decision never appears in another's tasks.
// - Preference (`taskPreference:<scope>` in meta): which task to suggest
//   and which optional tasks were skipped. A suggestion, never evidence; not
//   carried in backups (losing it only loses a suggestion).
// Loads never throw: an unreadable record counts as no evidence.
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { applicationTasks, type ApplicationTaskId } from '../content/tasks'
import type { ExperimentSessionState } from '../sim/experiment'
import type { TownChallengeRecord } from '../town/challenge'
import { projectTasks, sanitisePreference, type TaskEvidenceInput, type TaskPreference, type TaskProjection } from '../tasks/projection'
import { db, type RustCoastDb } from './db'
import { loadExperimentSession } from './experimentSessions'
import { loadFieldObservations } from './fieldObservations'
import { SCHEMA_VERSION } from './schema'
import { loadTownChallenge } from './townChallenges'
import { loadVoyage } from './voyages'

const preferenceKey = (scope: string) => `taskPreference:${scope}`

export async function loadTaskEvidence(scope: string, database: RustCoastDb = db): Promise<TaskEvidenceInput> {
  const labSessions: Partial<Record<OfficialExperimentId, ExperimentSessionState>> = {}
  await Promise.all(
    OFFICIAL_EXPERIMENT_IDS.map(async (id) => {
      const def = experimentDefFor(id)
      if (!def) return
      try {
        const { state, damaged } = await loadExperimentSession(scope, def, database)
        if (!damaged) labSessions[id] = state
      } catch {
        // Unreadable: no evidence, never a guess.
      }
    }),
  )
  const applications: Partial<Record<ApplicationTaskId, TownChallengeRecord>> = {}
  // The pier decision is no longer offered (v3), but one already saved still counts.
  for (const id of [...applicationTasks.map((t) => t.challengeId), 'pier-protection'] as const) {
    const record = await loadTownChallenge(scope, id, database)
    if (record) applications[id] = record
  }
  const hullPlan = (await loadVoyage(scope, experimentDefFor('corrosion-exposure')!, database))?.plan ?? null
  const fieldObservations = await loadFieldObservations(scope, database)
  return { scope, labSessions, fieldObservations, applications, hullPlan }
}

export async function loadTaskPreference(scope: string, database: RustCoastDb = db): Promise<TaskPreference> {
  try {
    const record = await database.meta.get(preferenceKey(scope))
    return sanitisePreference(record?.value)
  } catch {
    return sanitisePreference(null)
  }
}

export async function saveTaskPreference(scope: string, preference: TaskPreference, database: RustCoastDb = db): Promise<void> {
  await database.meta.put({ key: preferenceKey(scope), value: sanitisePreference(preference), schemaVersion: SCHEMA_VERSION })
}

/**
 * The official labs a class learner's teacher assigned (V3.2: always Available
 * on that learner's town route), or null for the independent learner, an
 * unknown profile or an unreadable record. Read only; never evidence.
 */
export async function loadAssignedExperimentIds(scope: string, database: RustCoastDb = db): Promise<string[] | null> {
  if (scope === 'explore') return null
  try {
    const profile = await database.profiles.get(scope)
    if (!profile?.classId) return null
    const classroom = await database.classes.get(profile.classId)
    return classroom ? [...classroom.experimentIds] : null
  } catch {
    return null
  }
}

/**
 * The learner's evidence and its task projection, read once (the town also
 * works out its look from the same evidence, V3.2 Task 8).
 */
export async function loadTaskView(scope: string, database: RustCoastDb = db): Promise<{ evidence: TaskEvidenceInput; projection: TaskProjection }> {
  const [evidence, preference] = await Promise.all([loadTaskEvidence(scope, database), loadTaskPreference(scope, database)])
  return { evidence, projection: projectTasks(evidence, preference) }
}

/** The learner's task projection: evidence and preference for this scope, projected. */
export async function loadTaskProjection(scope: string, database: RustCoastDb = db): Promise<TaskProjection> {
  return (await loadTaskView(scope, database)).projection
}
