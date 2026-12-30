// The student shell (V3.1 A03): one charcoal game HUD for the expedition.
//
// - Four places: Explore (the town hub), Tasks (with the six official
//   investigations), Field Scan (only once it exists — no dead tab) and
//   Notebook. On phones they move to a labelled tab bar at the bottom.
// - Compact official progress, "2 of 6", read from the C16 task projection,
//   which reads only the canonical C04 validator. There is no second score:
//   legacy town restorations no longer count here.
// - One active objective with one resume action, from the same projection.
// - Your data and sound are secondary; the teacher workspace gets a plain
//   variant of the bar with no student HUD.
//
// - A one-time notice when an achievement or a higher rank newly appears
//   (AchievementNotice; V3.2 G04).
//
// The projection is imported lazily (as on the landing page), so the shell
// adds nothing to the first screen's script.
import { useEffect, useState } from 'react'
import { CompassIcon } from '@phosphor-icons/react/dist/csr/Compass'
import { ListChecksIcon } from '@phosphor-icons/react/dist/csr/ListChecks'
import { NotebookIcon } from '@phosphor-icons/react/dist/csr/Notebook'
import { ScanIcon } from '@phosphor-icons/react/dist/csr/Scan'
import { HardDrivesIcon } from '@phosphor-icons/react/dist/csr/HardDrives'
import { SpeakerHighIcon } from '@phosphor-icons/react/dist/csr/SpeakerHigh'
import { SpeakerSlashIcon } from '@phosphor-icons/react/dist/csr/SpeakerSlash'
import type { Icon } from '@phosphor-icons/react'
import { useSound } from '../audio/useSound'
import { strings } from '../content/strings'
import type { TaskListProps } from '../tasks/view'
import { endingText } from '../content/ending'
import { endingHref, fieldScanHref, parseShellScope, routeHref, studentHref, tasksHref, townHref, type Route } from './router'
import { Wordmark } from './landing/Wordmark'
import { AchievementNotice } from './AchievementNotice'
import './shell.css'

/**
 * Field Scan is a shell destination in V3.1. Its manual flow exists since
 * A15 (no model). Its tab appears only when this is true: never a dead control.
 */
export const FIELD_SCAN_AVAILABLE = true

type Place = 'explore' | 'tasks' | 'field-scan' | 'notebook'

interface PlaceLink {
  key: Place
  href: string
  label: string
  icon: Icon
}

const s = strings.shell

/** The shell place a route belongs to, for aria-current. */
export function placeFor(route: Route | null): Place | null {
  if (route === 'explore') return 'explore'
  if (route === 'tasks') return 'tasks'
  if (route === 'field-scan') return 'field-scan'
  if (route === 'student') return 'notebook'
  return null
}

export function shellPlaces(scope: string): PlaceLink[] {
  const places: PlaceLink[] = [
    {
      key: 'explore',
      href: townHref(scope),
      label: s.explore,
      icon: CompassIcon,
    },
    {
      key: 'tasks',
      href: tasksHref(scope),
      label: s.tasks,
      icon: ListChecksIcon,
    },
  ]
  if (FIELD_SCAN_AVAILABLE)
    places.push({
      key: 'field-scan',
      href: fieldScanHref(scope),
      label: s.fieldScan,
      icon: ScanIcon,
    })
  places.push({
    key: 'notebook',
    href: scope === 'explore' ? routeHref('student') : studentHref(scope),
    label: s.notebook,
    icon: NotebookIcon,
  })
  return places
}

type ShellTasks = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; tasks: TaskListProps }

/** The learner's real task projection, as view props. Never a guess: a failed load shows no progress at all. */
function useShellTasks(scope: string, refreshKey: string, enabled: boolean): ShellTasks {
  const [state, setState] = useState<ShellTasks>({ status: 'loading' })
  useEffect(() => {
    if (!enabled) return
    let live = true
    Promise.all([import('../data/tasks'), import('../tasks/view')])
      .then(([data, view]) => data.loadTaskProjection(scope).then((p) => view.taskListProps(p)))
      .then((tasks) => live && setState({ status: 'ready', tasks }))
      .catch(() => live && setState({ status: 'failed' }))
    return () => {
      live = false
    }
  }, [scope, refreshKey, enabled])
  return state
}

export function AppShell({ route, refreshKey }: { route: Route | null; refreshKey: string }) {
  const teacher = route === 'teacher'
  const [scope, setScope] = useState(() => parseShellScope(window.location.hash))
  useEffect(() => {
    const onHash = () => setScope(parseShellScope(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const shellTasks = useShellTasks(scope, `${refreshKey}:${scope}`, !teacher)
  const tasks = shellTasks.status === 'ready' ? shellTasks.tasks : null
  const { muted, toggleMuted, play } = useSound()
  const here = placeFor(route)
  const places = shellPlaces(scope)

  const onMute = () => {
    toggleMuted()
    // Unmuting answers with a soft click, so the student hears that sound is back.
    if (muted) play('click')
  }

  const mute = (
    <button type="button" className="shell-icon-btn" aria-label={muted ? strings.bar.unmute : strings.bar.mute} aria-pressed={muted} onClick={onMute}>
      {muted ? <SpeakerSlashIcon aria-hidden="true" size={22} weight="bold" /> : <SpeakerHighIcon aria-hidden="true" size={22} weight="bold" />}
    </button>
  )

  if (teacher) {
    return (
      <header className="app-bar shell-bar" data-variant="teacher">
        <a className="shell-wordmark" href={routeHref('home')} aria-label={strings.bar.home}>
          <Wordmark light />
        </a>
        <p className="shell-context">{s.teacherLabel}</p>
        <nav className="shell-secondary" aria-label={strings.bar.pages}>
          <a href={routeHref('explore')}>{s.studentView}</a>
          <a href={routeHref('data')}>{strings.nav.data}</a>
        </nav>
        {mute}
      </header>
    )
  }

  const active = tasks?.active ?? null
  const allDone = tasks !== null && tasks.official.completed === tasks.official.total
  // Tasks shows the objective in its own list; Your data is housekeeping.
  const objectivePlace = route !== 'tasks' && route !== 'data'
  // While the projection loads, the strip keeps its space, so the town never jumps.
  const showObjective = objectivePlace && (shellTasks.status === 'loading' || active !== null || allDone)

  return (
    <header className="app-bar shell-bar">
      <a className="shell-wordmark" href={routeHref('home')} aria-label={strings.bar.home}>
        <Wordmark light />
      </a>
      <nav className="shell-places" aria-label={s.navAria}>
        <ul>
          {places.map(({ key, href, label, icon: PlaceIcon }) => (
            <li key={key}>
              <a href={href} aria-current={here === key ? 'page' : undefined}>
                <PlaceIcon aria-hidden="true" size={22} weight={here === key ? 'fill' : 'bold'} />
                <span>{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {showObjective && (
        <section className="shell-objective" aria-label={s.objectiveAria} aria-busy={tasks === null ? true : undefined}>
          {tasks === null ? null : active !== null ? (
            <>
              <p className="shell-objective-text">
                <span className="shell-objective-label">{s.objectiveLabel}</span> <strong>{active.title}</strong>
                {active.contextTitle && <span className="shell-objective-context"> · {active.contextTitle}</span>}
                {active.status === 'in-progress' && <span className="shell-objective-detail"> — {active.detail}</span>}
              </p>
              {active.href !== null && (
                <a className="shell-objective-go" href={active.href}>
                  {active.actionLabel}
                </a>
              )}
            </>
          ) : (
            <>
              <p className="shell-objective-text">{s.allDone}</p>
              <a className="shell-objective-go" href={endingHref(scope)}>
                {endingText.play}
              </a>
            </>
          )}
        </section>
      )}
      <p className="shell-progress" data-loading={tasks === null ? '' : undefined}>
        {tasks !== null && (
          <>
            <span className="shell-pips" aria-hidden="true">
              {Array.from({ length: tasks.official.total }, (_, i) => (
                <span key={i} className={i < tasks.official.completed ? 'shell-pip shell-pip-done' : 'shell-pip'} />
              ))}
            </span>
            <span>{s.progress(tasks.official.completed, tasks.official.total)}</span>
            <span className="shell-progress-word"> {s.progressWord}</span>
          </>
        )}
      </p>
      <a className="shell-icon-btn shell-data" href={routeHref('data')} aria-current={route === 'data' ? 'page' : undefined} aria-label={strings.nav.data}>
        <HardDrivesIcon aria-hidden="true" size={22} weight="bold" />
        <span className="shell-data-word">{strings.nav.data}</span>
      </a>
      {mute}
      {/* New achievements and ranks, said once (V3.2 G04); only on the four places that show this learner. */}
      {here !== null && <AchievementNotice scope={scope} refreshKey={refreshKey} />}
    </header>
  )
}
