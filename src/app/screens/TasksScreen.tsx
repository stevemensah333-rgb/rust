// Tasks (V3.1 A03 layout; A19 refines the interface). A projection of real
// evidence, never a second store: the six official investigations come from
// the C16 task projection, which reads only the canonical C04 validator, and
// every action opens the same saved attempt the town and landing open.
// Optional tasks appear only where they lead somewhere real: field tasks wait
// for Field Scan (FIELD_SCAN_AVAILABLE), and application decisions live in the
// independent learner's town.
import { useEffect, useState } from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleIcon } from '@phosphor-icons/react/dist/csr/Circle'
import { CircleHalfIcon } from '@phosphor-icons/react/dist/csr/CircleHalf'
import { strings } from '../../content/strings'
import { db } from '../../data/db'
import type { TaskCardProps, TaskListProps } from '../../tasks/view'
import type { TaskStatus } from '../../tasks/projection'
import { PlaceThumb } from '../../ui/townmap/PlaceThumb'
import { writeSelected } from '../town/townSelection'
import { routeHref } from '../router'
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

function TaskRow({ task }: { task: TaskCardProps }) {
  return (
    <li className="task-row" data-status={task.status} data-active={task.isActive ? '' : undefined}>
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
      </div>
      <p className="task-status">{task.statusLabel}</p>
      {task.href !== null && (
        <a className={task.isActive ? 'task-go task-go-primary' : 'task-go'} href={task.href}>
          {task.actionLabel}
          <span className="rc-visually-hidden">: {task.title}</span>
        </a>
      )}
    </li>
  )
}

/**
 * One official investigation in the catalogue (A06): the official number and title, its place
 * (with the same picture as the town map), the question, the real state and the one action.
 */
function OfficialRow({ task, scope }: { task: TaskCardProps; scope: string }) {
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
          <a className={task.isActive ? 'task-go task-go-primary' : 'task-go'} href={task.href}>
            {task.actionLabel}
            <span className="rc-visually-hidden">: {task.title}</span>
          </a>
        )}
        {scope === 'explore' && (
          <a className="task-map" href={routeHref('explore')} onClick={() => writeSelected(o.locationId)}>
            {t.onMap}
            <span className="rc-visually-hidden">: {o.place}</span>
          </a>
        )}
      </div>
    </li>
  )
}

export function TasksScreen({ storage }: { storage: StorageStatus }) {
  const [scope, setScope] = useState(() => parseTasksProfileId(window.location.hash))
  const [tasks, setTasks] = useState<TaskListProps | null>(null)
  const [failed, setFailed] = useState(false)
  const [learnerName, setLearnerName] = useState<string | null>(null)

  useEffect(() => {
    const onHash = () => setScope(parseTasksProfileId(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    setTasks(null)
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
  }, [scope, storage])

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

  const official = tasks?.groups.find((g) => g.category === 'official')?.tasks ?? []
  const optional = (tasks?.groups ?? [])
    .filter((g) => g.category === 'application' || (g.category === 'field' && FIELD_SCAN_AVAILABLE))
    .flatMap((g) => g.tasks)
    .filter((task) => task.href !== null)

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
          <section className="tasks-section" aria-labelledby="tasks-official-title">
            <div className="tasks-head">
              <h2 id="tasks-official-title">{strings.tasks.categories.official}</h2>
              <p className="tasks-count">{tasks.officialProgressLabel}</p>
            </div>
            {scope !== 'explore' && <p className="tasks-assign">{t.noClassAssignments}</p>}
            <ol className="task-list task-catalogue">
              {official.map((task) =>
                task.official ? <OfficialRow key={task.id} task={task} scope={scope} /> : <TaskRow key={task.id} task={task} />,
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
                  <TaskRow key={task.id} task={task} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </PageLayout>
  )
}
