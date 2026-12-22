// Typed props for the Tasks view and hub objective (V3.1 C16 → Arena A19,
// wired in C05/C08). Built only from the real projection: no fixture state,
// no fake controls. A task with no route yet (field tasks, until Field
// Scan exists) has `href: null` and says so — never a dead button.
// Official links come from the one route resolver, so a task opens the same
// saved attempt as the town, catalogue and hub.
import { experiments } from '../content/experiments'
import { investigationFor } from '../content/investigations'
import { strings } from '../content/strings'
import { taskDefFor, type TaskCategory, type TaskId } from '../content/tasks'
import { investigationHref } from '../app/investigationRoute'
import { challengeHref } from '../app/router'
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
}

export interface TaskListProps {
  scope: string
  officialProgressLabel: string
  official: { completed: number; total: number }
  active: TaskCardProps | null
  groups: { category: TaskCategory; label: string; tasks: TaskCardProps[] }[]
}

function officialCard(task: ProjectedTask, scope: string): Pick<TaskCardProps, 'title' | 'contextTitle' | 'detail' | 'actionLabel' | 'href' | 'statusLabel' | 'note' | 'safety'> {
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
    href: investigationHref(task.experimentId ?? '', scope, 'student-hub'),
    statusLabel: task.investigationStatus === 'mastered' ? t.mastered : t.status[task.status],
    note: null,
    safety: null,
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
      actionLabel: t.action.fieldNotReady,
      // Field Scan (C08) does not exist yet: no route, no dead control.
      href: null,
      note: t.fieldNote,
      safety: def.safety,
    }
  }
  // Application decisions live in the explore town (see src/data/tasks.ts).
  return {
    ...base,
    title: def.title,
    contextTitle: null,
    detail: def.brief,
    statusLabel: task.skipped ? t.skipped : t.status[task.status],
    actionLabel: task.status === 'done' ? t.action.applicationReview : t.action.applicationStart,
    href: projection.scope === 'explore' ? challengeHref(def.challengeId) : null,
    note: t.applicationNote,
    safety: null,
  }
}

export function taskListProps(projection: TaskProjection): TaskListProps {
  const cards = projection.tasks.map((task) => taskCardProps(task, projection))
  const categories: TaskCategory[] = ['official', 'field', 'application']
  return {
    scope: projection.scope,
    officialProgressLabel: t.officialProgress(projection.official.completed, projection.official.total),
    official: projection.official,
    active: cards.find((c) => c.isActive) ?? null,
    groups: categories.map((category) => ({
      category,
      label: t.categories[category],
      tasks: cards.filter((c) => c.category === category),
    })),
  }
}
