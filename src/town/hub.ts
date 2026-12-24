// The town hub's model (V3.1 A05): the six official investigation locations,
// built only from the C16 task projection. Pure TypeScript, no React or DOM.
//
// One location per official experiment (registry in content/investigations).
// Its status, next step and action come from canonical evidence through the
// projection; its link comes from the one route resolver, so the town opens
// the same saved attempt as Tasks, the catalogue and the landing page. No
// stars, scores or legacy missions: the old structures are scenery. V3.2 adds
// the derived expedition-route state per location (route.ts), never stored.
import { experiments } from '../content/experiments'
import { investigationLocations, investigations, type InvestigationLocationId, type OfficialExperimentId } from '../content/investigations'
import { strings } from '../content/strings'
import { applicationTasks } from '../content/tasks'
import { investigationHref } from '../app/investigationRoute'
import type { TaskProjection, TaskStatus } from '../tasks/projection'
import { taskCardProps } from '../tasks/view'
import { appliedExperiments, routeStates, type RouteOptions, type RouteState } from './route'
import { DEFAULT_TOWN_VISUAL, type TownVisualState } from './townLook'

const t = strings.tasks

/** An optional decision that applies one investigation's idea. Never part of the 6. */
export interface HubApplication {
  title: string
  brief: string
  statusLabel: string
  actionLabel: string
  href: string | null
  note: string
}

export interface HubLocation {
  locationId: InvestigationLocationId
  /** The place's name, e.g. "Harbour waterfront". */
  place: string
  experimentId: OfficialExperimentId
  /** Official cKit experiment number (1–6). */
  number: number
  /** Official title, e.g. "Experiment 1: Corrosion Exposure". */
  title: string
  /** Story title beside the official one (Exp1: The Rusting Pier), when there is one. */
  contextTitle: string | null
  question: string
  status: TaskStatus
  statusLabel: string
  /** In progress: what is still needed next; otherwise null. */
  next: string | null
  actionLabel: string
  href: string
  /** True for the one current objective. */
  isObjective: boolean
  /** V3.2 expedition route state (see route.ts). */
  routeState: RouteState
  /** True for the first stop not yet completed. */
  isNext: boolean
  /** Locked only: the previous stop to finish first. */
  lockedBy: OfficialExperimentId | null
  applications: HubApplication[]
  /** What the town draws here because of the learner's own work, in words; null when nothing changed (Task 8). */
  townChange: string | null
}

export interface HubModel {
  scope: string
  locations: HubLocation[]
  official: { completed: number; total: number }
  objective: InvestigationLocationId | null
}

export interface HubOptions extends RouteOptions {
  /** The town's look for this learner (src/town/restoration.ts); the default town when missing. */
  visual?: TownVisualState
}

/** The words for what the town draws at one place, or null when it shows nothing new. */
export function townChangeAt(locationId: InvestigationLocationId, visual: TownVisualState): string | null {
  const w = strings.townHub.townChange
  switch (locationId) {
    case 'harbour':
      if (visual.pier !== 'corroded') return w.pier[visual.pier]
      return visual.pierPlanUnknown ? w.pierPlanUnknown : null
    case 'shipyard':
      return visual.shipyardAnode ? w.shipyardAnode : null
    case 'materials-workshop':
      return visual.workshopSamples ? w.workshopSamples : null
    case 'market':
      return visual.marketCoatingStall ? w.marketCoatingStall : null
    default:
      return null
  }
}

/** The six locations, in official experiment order, from the real projection. */
export function hubModel(projection: TaskProjection, opts: HubOptions = {}): HubModel {
  const visual = opts.visual ?? DEFAULT_TOWN_VISUAL
  const route = new Map(routeStates(projection, { assignedIds: opts.assignedIds, applied: opts.applied ?? appliedExperiments(projection) }).map((r) => [r.experimentId, r]))
  const byExperiment = new Map(projection.tasks.filter((task) => task.category === 'official').map((task) => [task.experimentId, task]))
  const sorted = [...investigations].sort((a, b) => a.number - b.number)
  const locations = sorted.map((inv): HubLocation => {
    const exp = experiments.find((e) => e.id === inv.experimentId)!
    const task = byExperiment.get(inv.experimentId)
    const status: TaskStatus = task?.status ?? 'not-started'
    const card = task ? taskCardProps(task, projection) : null
    // A decision waiting for its lab (the pier before Exp1 is completed) is
    // not shown at its place yet: the place's one action is the lab itself.
    const applications = applicationTasks
      .filter((def) => def.linkedExperimentId === inv.experimentId)
      .filter((def) => projection.tasks.find((p) => p.id === def.id)?.available !== false)
      .map((def): HubApplication => {
        const projected = projection.tasks.find((p) => p.id === def.id)
        const appCard = projected ? taskCardProps(projected, projection) : null
        return {
          title: def.title,
          brief: def.brief,
          statusLabel: appCard?.statusLabel ?? t.status['not-started'],
          actionLabel: appCard?.actionLabel ?? t.action.applicationStart,
          href: appCard?.href ?? null,
          note: t.applicationNote,
        }
      })
    const stop = route.get(inv.experimentId)!
    return {
      locationId: inv.locationId,
      place: investigationLocations.find((l) => l.id === inv.locationId)!.name,
      experimentId: inv.experimentId,
      number: inv.number,
      title: `Experiment ${exp.number}: ${exp.title}`,
      contextTitle: inv.contextTitle ?? null,
      question: exp.question,
      status,
      statusLabel: card?.statusLabel ?? t.status[status],
      next: status === 'in-progress' ? (task?.nextConditionLabel ? t.nextCondition(task.nextConditionLabel) : t.nextExplain) : null,
      actionLabel: status === 'done' ? t.action.officialReview : status === 'in-progress' ? t.action.officialResume : t.action.officialStart,
      // The town is its own origin, so "back" from the lab returns here.
      href: investigationHref(inv.experimentId, projection.scope, 'town'),
      isObjective: projection.active === `official:${inv.experimentId}`,
      routeState: stop.state,
      isNext: stop.isNext,
      lockedBy: stop.lockedBy ?? null,
      applications,
      townChange: townChangeAt(inv.locationId, visual),
    }
  })
  return {
    scope: projection.scope,
    locations,
    official: projection.official,
    objective: locations.find((l) => l.isObjective)?.locationId ?? null,
  }
}

/** Which place starts selected: the current objective, else the first unfinished, else the first. */
export function initialSelection(model: HubModel): InvestigationLocationId {
  return model.objective ?? model.locations.find((l) => l.status !== 'done')?.locationId ?? model.locations[0]!.locationId
}

/** True for a known location ID (e.g. from a link). */
export function isLocationId(id: string | null | undefined): id is InvestigationLocationId {
  return investigationLocations.some((l) => l.id === id)
}
