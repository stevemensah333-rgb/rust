// Typed props for the Tasks view and hub objective (V3.1 C16 → Arena A19,
// wired in C05/C08). Built only from the real projection: no fixture state,
// no fake controls. A task with no route yet (an application decision that
// waits for its lab) has `href: null` and is not offered — never a dead button.
// Official links come from the one route resolver, so a task opens the same
// saved attempt as the town, catalogue and hub.
import { experiments } from '../content/experiments'
import { investigationFor, locationFor, type InvestigationLocationId } from '../content/investigations'
import { strings } from '../content/strings'
import { taskDefFor, type TaskCategory, type TaskId } from '../content/tasks'
import { investigationHref } from '../app/investigationRoute'
import { challengeHref, fieldScanHref } from '../app/router'
import type { ProjectedTask, TaskProjection, TaskStatus } from './projection'

const t = strings.tasks

export interface TaskCardProps {
  id: TaskId
  category: TaskCategory
  title: string
  /** Story title beside the official title (Exp1: The Rusting Pier), when there is one. */
  contextTitle: string | null
  /** One short line: the brief, or what is still needed. */
  detail: string
  status: TaskStatus
  statusLabel: string
  optional: boolean
  skipped: boolean
  isActive: boolean
  /** The action's visible label. */
  actionLabel: string
  /** Where the action goes; null when the destination does not exist yet. */
  href: string | null
  /** Field tasks: honest provenance labels for the evidence behind them. */
  provenanceLabels: string[]
  /** Optional tasks: why this does not change the investigation count. */
  note: string | null
  safety: string | null
  /** Official investigations only: the catalogue facts (A06); null for optional tasks. */
  official: OfficialFacts | null
}

/** What the catalogue shows for one official investigation, all from the registry and the projection. */
export interface OfficialFacts {
  /** Official cKit experiment number (1–6). */
  number: number
  locationId: InvestigationLocationId
  /** The town place, e.g. "Harbour waterfront". */
  place: string
  /** The inquiry question, always shown (even while in progress). */
  question: string
  /** In progress: what is still needed next; otherwise null. */
  next: string | null
}

export interface TaskListProps {
  scope: string
  officialProgressLabel: string
  official: { completed: number; total: number }
  active: TaskCardProps | null
  groups: { category: TaskCategory; label: string; tasks: TaskCardProps[] }[]
}

function officialCard(task: ProjectedTask, scope: string): Pick<TaskCardProps, 'title' | 'contextTitle' | 'detail' | 'actionLabel' | 'href' | 'statusLabel' | 'note' | 'safety' | 'official'> {
  const exp = experiments.find((e) => e.id === task.experimentId)
  const inv = investigationFor(task.experimentId ?? '')
  const detail =
    task.status === 'in-progress'
      ? task.nextConditionLabel
        ? t.nextCondition(task.nextConditionLabel)
        : t.nextExplain
      : (exp?.question ?? '')
  return {
    title: exp ? `Experiment ${exp.number}: ${exp.title}` : String(task.experimentId),
    contextTitle: inv?.contextTitle ?? null,
    detail,
    actionLabel: task.status === 'done' ? t.action.officialReview : task.status === 'in-progress' ? t.action.officialResume : t.action.officialStart,
    href: investigationHref(task.experimentId ?? '', scope, 'tasks'),
    statusLabel: task.investigationStatus === 'mastered' ? t.mastered : t.status[task.status],
    note: null,
    safety: null,
    official: inv
      ? {
          number: inv.number,
          locationId: inv.locationId,
          place: locationFor(inv.locationId).name,
          question: exp?.question ?? '',
          next: task.status === 'in-progress' ? detail : null,
        }
      : null,
  }
}

export function taskCardProps(task: ProjectedTask, projection: TaskProjection): TaskCardProps {
  const def = taskDefFor(task.id)
  const base = {
    id: task.id,
    category: task.category,
    status: task.status,
    optional: task.optional,
    skipped: task.skipped,
    isActive: projection.active === task.id,
    provenanceLabels: (task.provenances ?? []).map((p) => t.provenance[p]),
  }
  if (def.category === 'official') return { ...base, ...officialCard(task, projection.scope) }
  if (def.category === 'field') {
    return {
      ...base,
      title: def.title,
      contextTitle: null,
      detail: def.brief,
      statusLabel: task.skipped ? t.skipped : t.status[task.status],
      actionLabel: task.status === 'done' ? t.action.fieldReview : t.action.fieldStart,
      // Field Scan (A15) opens on this task, in this learner's scope.
      href: fieldScanHref(projection.scope, task.id),
      note: t.fieldNote,
      safety: def.safety,
      official: null,
    }
  }
  return {
    ...base,
    title: def.title,
    contextTitle: null,
    detail: def.brief,
    statusLabel: task.skipped ? t.skipped : t.status[task.status],
    actionLabel: task.status === 'done' ? t.action.applicationReview : t.action.applicationStart,
    // Waiting for its lab (V3.2 pier): no link yet, so Tasks does not list it.
    href: task.available === false ? null : challengeHref(def.challengeId, projection.scope),
    note: t.applicationNote,
    safety: null,
    official: null,
  }
}

export function taskListProps(projection: TaskProjection): TaskListProps {
  const cards = projection.tasks.map((task) => taskCardProps(task, projection))
  const categories: TaskCategory[] = ['official', 'field', 'application']
  return {
    scope: projection.scope,
    officialProgressLabel: t.officialProgress(projection.official.completed, projection.official.total),
    official: projection.official,
    // A task with nowhere to go yet (a field task before Field Scan) is never offered as the next step.
    active: cards.find((c) => c.isActive && c.href !== null) ?? null,
    groups: categories.map((category) => ({
      category,
      label: t.categories[category],
      tasks: cards.filter((c) => c.category === category),
    })),
  }
}
