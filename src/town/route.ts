// V3.2 expedition route: the six stops in official order and their state, as a
// pure function of the C16 task projection. Nothing is stored; see
// docs/progression-rules.md. Pure TypeScript, no React or DOM.
//
// The lock is a map-only soft lock: it never gates Tasks, the catalogue, the
// landing list, teacher links, class-assigned labs or Field Scan links.
import { APPLICATION_FOR_EXPERIMENT, LABS_WITH_DECISION } from '../content/tasks'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import type { TaskProjection } from '../tasks/projection'

export type RouteState = 'locked' | 'available' | 'in-progress' | 'completed' | 'mastered'

export interface RouteStop {
  experimentId: OfficialExperimentId
  /** 1–6, official order. */
  stop: number
  state: RouteState
  /** The first stop in order that is not completed or mastered. */
  isNext: boolean
  /** Locked only: the previous stop the learner is asked to finish first. */
  lockedBy?: OfficialExperimentId
}

export interface RouteOptions {
  /** Class scope: labs the teacher assigned are always available. null/undefined = independent. */
  assignedIds?: readonly string[] | null
  /** Experiments whose linked application decision is done (see appliedExperiments). */
  applied?: ReadonlySet<string>
}

/** Experiments whose protection decision is done: a linked application task, or Exp1's, made in its game. */
export function appliedExperiments(projection: TaskProjection): Set<OfficialExperimentId> {
  const done = new Set(projection.tasks.filter((t) => t.category === 'application' && t.status === 'done').map((t) => t.id))
  return new Set(OFFICIAL_EXPERIMENT_IDS.filter((id) => {
    if (id === 'corrosion-exposure') return projection.protectionDone
    const appId = APPLICATION_FOR_EXPERIMENT[id]
    return appId !== undefined && done.has(appId)
  }))
}

export function routeStates(projection: TaskProjection, opts: RouteOptions = {}): RouteStop[] {
  const assigned = new Set(opts.assignedIds ?? [])
  const applied = opts.applied ?? new Set<string>()
  const statusOf = (id: OfficialExperimentId) => projection.tasks.find((t) => t.category === 'official' && t.experimentId === id)?.status ?? 'not-started'

  const stops: RouteStop[] = []
  let nextFound = false
  OFFICIAL_EXPERIMENT_IDS.forEach((experimentId, index) => {
    const status = statusOf(experimentId)
    const previous = index > 0 ? OFFICIAL_EXPERIMENT_IDS[index - 1]! : null
    const previousDone = previous === null || statusOf(previous) === 'done'
    let state: RouteState
    if (status === 'done') {
      state = LABS_WITH_DECISION.has(experimentId) && applied.has(experimentId) ? 'mastered' : 'completed'
    } else if (status === 'in-progress') {
      state = 'in-progress'
    } else {
      state = previousDone || assigned.has(experimentId) ? 'available' : 'locked'
    }
    const finished = state === 'completed' || state === 'mastered'
    const isNext = !nextFound && !finished
    if (isNext) nextFound = true
    const stop: RouteStop = { experimentId, stop: index + 1, state, isNext }
    if (state === 'locked' && previous) stop.lockedBy = previous
    stops.push(stop)
  })
  return stops
}

/**
 * Which legs of the route (stop 1→2 … 5→6) are walked: a leg is walked when
 * the stop it leads into is Completed or Mastered. `stops` is in official order.
 */
export function walkedLegs(stops: readonly { state: RouteState }[]): boolean[] {
  return stops.slice(1).map((s) => s.state === 'completed' || s.state === 'mastered')
}
