// Tasks: the expedition task view (V3.1 A03 layout, A06 catalogue, A19
// interface). A projection of real evidence, never a second store: the six
// official investigations come from the C16 task projection, which reads only
// the canonical C04 validator, and every action opens the same saved attempt
// the town and landing open.
//
// One next step at the top with the one crimson action. The learner may pick
// a different next step or skip an optional task: both are a local
// preference (taskPreference in meta), never evidence, never a lock, and
// official investigations cannot be skipped. Optional tasks appear only where
// they lead somewhere real: field tasks wait for Field Scan
// (FIELD_SCAN_AVAILABLE), and application decisions live in the independent
// learner's town.
import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleIcon } from '@phosphor-icons/react/dist/csr/Circle'
import { CircleHalfIcon } from '@phosphor-icons/react/dist/csr/CircleHalf'
import { strings } from '../../content/strings'
import { db } from '../../data/db'
import type { TaskCardProps, TaskListProps } from '../../tasks/view'
import type { TaskId } from '../../content/tasks'
import type { TaskStatus } from '../../tasks/projection'
import { PlaceThumb } from '../../ui/townmap/PlaceThumb'
import { writeSelected } from '../town/townSelection'
import { endingText } from '../../content/ending'
import { endingHref, routeHref, studentHref } from '../router'
import { FIELD_SCAN_AVAILABLE } from '../AppShell'
import { PageLayout } from '../PageLayout'
import { parseTasksProfileId } from '../router'
import type { StorageStatus } from '../useStorageState'
import './tasks-screen.css'

const t = strings.tasks.page

function StatusMark({ status }: { status: TaskStatus }) {
  const props = { 'aria-hidden': true, size: 26 } as const
  if (status === 'done') return <CheckCircleIcon {...props} weight="fill" />
  if (status === 'in-progress') return <CircleHalfIcon {...props} weight="fill" />
  return <CircleIcon {...props} weight="bold" />
}

/** What a row can ask for: a new next step, or (optional tasks) skip / bring back. */
interface RowActions {
  onMakeNext?: (task: TaskCardProps) => void
  onSkip?: (task: TaskCardProps, skip: boolean) => void
  busy: boolean
}

function PreferenceButtons({ task, actions, children }: { task: TaskCardProps; actions: RowActions; children?: React.ReactNode }) {
  const canMakeNext = !task.isActive && task.status !== 'done' && !task.skipped && task.href !== null && actions.onMakeNext
  const canSkip = task.optional && task.status !== 'done' && actions.onSkip
  if (!canMakeNext && !canSkip && !children) return null
  return (
    <span className="task-prefs">
      {children}
      {canMakeNext && (
        <button type="button" className="task-pref" disabled={actions.busy} onClick={() => actions.onMakeNext!(task)}>
          {t.makeNext}
          <span className="rc-visually-hidden">: {task.title}</span>
        </button>
      )}
      {canSkip && (
        <button type="button" className="task-pref" disabled={actions.busy} onClick={() => actions.onSkip!(task, !task.skipped)}>
          {task.skipped ? t.unskip : t.skip}
          <span className="rc-visually-hidden">: {task.title}</span>
        </button>
      )}
    </span>
  )
}

function TaskRow({ task, actions }: { task: TaskCardProps; actions: RowActions }) {
  return (
    <li className="task-row" data-status={task.status} data-active={task.isActive ? '' : undefined} data-skipped={task.skipped ? '' : undefined}>
      <span className="task-mark">
        <StatusMark status={task.status} />
      </span>
      <div className="task-main">
        {task.isActive && <p className="task-current">{t.current}</p>}
        <h3>
          {task.title}
          {task.contextTitle && <span className="task-context"> · {task.contextTitle}</span>}
        </h3>
        <p className="task-detail">{task.detail}</p>
        {task.note && <p className="task-note">{task.note}</p>}
        {task.provenanceLabels.length > 0 && <p className="task-provenance">{t.provenanceFrom(task.provenanceLabels.join(', '))}</p>}
      </div>
      <div className="task-side">
        <p className="task-status">{task.statusLabel}</p>
        {task.href !== null && !task.skipped && (
          <a className="task-go" href={task.href}>
            {task.actionLabel}
            <span className="rc-visually-hidden">: {task.title}</span>
          </a>
        )}
        <PreferenceButtons task={task} actions={actions} />
      </div>
    </li>
  )
}

/**
 * One official investigation in the catalogue (A06): the official number and title, its place
 * (with the same picture as the town map), the question, the real state and the one action.
 */
function OfficialRow({ task, scope, actions }: { task: TaskCardProps; scope: string; actions: RowActions }) {
  const o = task.official!
  return (
    <li className="task-row task-row--official" data-status={task.status} data-active={task.isActive ? '' : undefined} data-experiment-number={o.number}>
      <span className="task-thumb">
        <PlaceThumb locationId={o.locationId} />
        <span className="task-thumb-mark">
          <StatusMark status={task.status} />
        </span>
      </span>
      <div className="task-main">
        {task.isActive && <p className="task-current">{t.current}</p>}
        <h3>{task.title}</h3>
        <p className="task-place">
          {task.contextTitle ? `${task.contextTitle}, ${o.place.toLowerCase()}` : o.place}
        </p>
        <p className="task-question">{o.question}</p>
        {o.next && <p className="task-next">{o.next}</p>}
      </div>
      <div className="task-side">
        <p className="task-status">{task.statusLabel}</p>
        {task.href !== null && (
          <a className="task-go" href={task.href}>
            {task.actionLabel}
            <span className="rc-visually-hidden">: {task.title}</span>
          </a>
        )}
        <PreferenceButtons task={task} actions={actions}>
          {scope === 'explore' && (
            <a className="task-map" href={routeHref('explore')} onClick={() => writeSelected(o.locationId)}>
              {t.onMap}
              <span className="rc-visually-hidden">: {o.place}</span>
            </a>
          )}
        </PreferenceButtons>
      </div>
    </li>
  )
}

/** The one next step: the projection's active task, with the page's only crimson action. */
function NextStep({ task, scope }: { task: TaskCardProps; scope: string }) {
  return (
    <section className="tasks-next" aria-labelledby="tasks-next-title" data-status={task.status}>
      {task.official && (
        <span className="task-thumb tasks-next-thumb">
          <PlaceThumb locationId={task.official.locationId} size={88} />
        </span>
      )}
      <div className="tasks-next-main">
        <h2 id="tasks-next-title" className="tasks-next-label">
          {t.nextTitle}
        </h2>
        <p className="tasks-next-title">
          {task.title}
          {task.contextTitle && <span className="task-context">, {task.contextTitle}</span>}
        </p>
        <p className="tasks-next-detail">{task.official?.question ?? task.detail}</p>
        {task.official?.next && <p className="task-next">{task.official.next}</p>}
        {task.note && <p className="task-note">{task.note}</p>}
      </div>
      <div className="tasks-next-actions">
        <p className="task-status">{task.statusLabel}</p>
        {task.href !== null && (
          <a className="task-go task-go-primary" href={task.href}>
            {task.actionLabel}
            <span className="rc-visually-hidden">: {task.title}</span>
          </a>
        )}
      </div>
      <Returns scope={scope} />
    </section>
  )
}

/** Back to the hub and on to the notebook: the town belongs to the independent learner only. */
function Returns({ scope }: { scope: string }) {
  return (
    <nav className="tasks-returns" aria-label={strings.bar.pages}>
      {scope === 'explore' && <a href={routeHref('explore')}>{t.backToTown}</a>}
      <a href={scope === 'explore' ? routeHref('student') : studentHref(scope)}>{t.openNotebook}</a>
    </nav>
  )
}

export function TasksScreen({ storage }: { storage: StorageStatus }) {
  const [scope, setScope] = useState(() => parseTasksProfileId(window.location.hash))
  const [tasks, setTasks] = useState<TaskListProps | null>(null)
  const [failed, setFailed] = useState(false)
  const [learnerName, setLearnerName] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const sayFrame = useRef<number | null>(null)
  const say = useCallback((text: string) => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setMessage('')
    sayFrame.current = requestAnimationFrame(() => {
      sayFrame.current = null
      setMessage(text)
    })
  }, [])

  useEffect(() => {
    const onHash = () => setScope(parseTasksProfileId(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    // A preference change re-projects in place; only a new scope or storage state starts from loading.
    if (reloadKey === 0) setTasks(null)
    setFailed(false)
    if (storage === 'pending') return
    if (storage !== 'ok') {
      setFailed(true)
      return
    }
    let live = true
    Promise.all([import('../../data/tasks'), import('../../tasks/view')])
      .then(([data, view]) => data.loadTaskProjection(scope).then((p) => view.taskListProps(p)))
      .then((props) => live && setTasks(props))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [scope, storage, reloadKey])

  useEffect(() => {
    setLearnerName(null)
    if (scope === 'explore' || storage !== 'ok') return
    let live = true
    db.profiles
      .get(scope)
      .then((p) => live && setLearnerName(p?.nickname ?? null))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [scope, storage])

  /** Saves a preference change (never evidence), then re-projects. */
  const changePreference = useCallback(
    async (change: (pref: { activeTaskId: TaskId | null; skipped: TaskId[] }) => { activeTaskId: TaskId | null; skipped: TaskId[] }, said: string) => {
      setBusy(true)
      try {
        const data = await import('../../data/tasks')
        const current = await data.loadTaskPreference(scope)
        await data.saveTaskPreference(scope, { version: 1, ...change(current) })
        setReloadKey((k) => k + 1)
        say(said)
      } catch {
        say(t.choiceFailed)
      } finally {
        setBusy(false)
      }
    },
    [scope, say],
  )
  const actions: RowActions = {
    busy,
    onMakeNext: (task) => void changePreference((p) => ({ activeTaskId: task.id, skipped: p.skipped.filter((id) => id !== task.id) }), t.madeNext(task.title)),
    onSkip: (task, skip) =>
      void changePreference(
        (p) => ({
          activeTaskId: skip && p.activeTaskId === task.id ? null : p.activeTaskId,
          skipped: skip ? [...new Set([...p.skipped, task.id])] : p.skipped.filter((id) => id !== task.id),
        }),
        skip ? t.skippedSaid(task.title) : t.unskippedSaid(task.title),
      ),
  }

  const official = tasks?.groups.find((g) => g.category === 'official')?.tasks ?? []
  const optional = (tasks?.groups ?? [])
    .filter((g) => g.category === 'application' || (g.category === 'field' && FIELD_SCAN_AVAILABLE))
    .flatMap((g) => g.tasks)
    .filter((task) => task.href !== null)
  const allDone = tasks !== null && tasks.official.completed === tasks.official.total

  return (
    <PageLayout title={t.title} intro={t.intro} className="tasks-page">
      {learnerName && <p className="tasks-scope">{t.scopeClass(learnerName)}</p>}
      {failed ? (
        <p role="alert" className="coast-notice coast-notice--error">
          {t.failed}
        </p>
      ) : tasks === null ? (
        <p role="status" className="tasks-loading">
          {t.loading}
        </p>
      ) : (
        <>
          {/* All six done outranks an optional suggestion: the optional list below still offers it. */}
          {tasks.active && !allDone ? (
            <NextStep task={tasks.active} scope={scope} />
          ) : allDone ? (
            <section className="tasks-next tasks-next--done" aria-labelledby="tasks-done-title">
              <div className="tasks-next-main">
                <h2 id="tasks-done-title" className="tasks-next-title">
                  {t.allDoneTitle}
                </h2>
                <p className="tasks-next-detail">{t.allDoneBody}</p>
              </div>
              <div className="tasks-next-actions">
                <a className="task-go task-go-primary" href={endingHref(scope)}>
                  {endingText.play}
                </a>
              </div>
              <Returns scope={scope} />
            </section>
          ) : null}
          <section className="tasks-section" aria-labelledby="tasks-official-title">
            <div className="tasks-head">
              <h2 id="tasks-official-title">{strings.tasks.categories.official}</h2>
              <p className="tasks-count">{tasks.officialProgressLabel}</p>
            </div>
            {scope !== 'explore' && <p className="tasks-assign">{t.noClassAssignments}</p>}
            <ol className="task-list task-catalogue">
              {official.map((task) =>
                task.official ? <OfficialRow key={task.id} task={task} scope={scope} actions={actions} /> : <TaskRow key={task.id} task={task} actions={actions} />,
              )}
            </ol>
          </section>
          {optional.length > 0 && (
            <section className="tasks-section" aria-labelledby="tasks-optional-title">
              <div className="tasks-head">
                <h2 id="tasks-optional-title">{t.optionalTitle}</h2>
                <p className="tasks-count">{t.optionalIntro}</p>
              </div>
              <ul className="task-list">
                {optional.map((task) => (
                  <TaskRow key={task.id} task={task} actions={actions} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <p role="status" className="tasks-said rc-visually-hidden">
        {message}
      </p>
    </PageLayout>
  )
}
