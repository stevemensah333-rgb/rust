import { Component, Suspense, lazy, useEffect, useRef, type ReactNode } from 'react'
import { strings } from '../content/strings'
import { unlockOnGesture } from '../audio/sound'
import { endingText } from '../content/ending'
import { parseChallengeProfileId, parseEndingProfileId, parseExperimentOrigin, parseExperimentProfileId, routeHref, tasksHref, type Route } from './router'
import { labReturnFor } from './investigationRoute'
import { AppShell } from './AppShell'
import { UpdatePrompt } from './UpdatePrompt'
import { StorageWarning } from './StorageWarning'
import { useStorageState } from './useStorageState'
import { LandingScreen } from './landing/LandingScreen'
import { legacyRedirectFor } from './legacyRedirect'
import { writeSelected } from './town/townSelection'
import { DataScreen } from './screens/DataScreen'
import { StudentScreen } from './screens/StudentScreen'
import { TasksScreen } from './screens/TasksScreen'
import { TeacherScreen } from './screens/TeacherScreen'
import { TownScreen } from './screens/TownScreen'
import { ChallengeScreen, challengeLeaveHref } from './screens/ChallengeScreen'
import { useChallengeId, useExperimentId, useRetiredRouteId, useRoute } from './useRoute'

// The lab frame carries the bench adapters, so it loads only when an experiment opens.
const ExperimentScreen = lazy(() => import('./screens/ExperimentScreen').then((m) => ({ default: m.ExperimentScreen })))
// Field Scan (A15) is a separate chunk too: nothing about it loads at startup.
const FieldScanScreen = lazy(() => import('./screens/FieldScanScreen').then((m) => ({ default: m.FieldScanScreen })))

// The summer ending uses the games' picture engine, so it is separate as well.
const EndingScreen = lazy(() => import('./screens/EndingScreen').then((m) => ({ default: m.EndingScreen })))

/**
 * A lazy screen chunk that never arrives (connection lost on a first
 * visit, before the precache completes) rejects instead of suspending.
 * Without a boundary that rejection blanks the whole app — no message,
 * no way back. The fallback says so plainly and offers a reload, which
 * is also what restarts the interrupted precache.
 */
class LazyScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // The fallback below carries the message; nothing to log or track.
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main>
        <p role="alert">{strings.screenLoad.failed}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {strings.screenLoad.reload}
        </button>
      </main>
    )
  }
}

const SCREENS: Record<Exclude<Route, 'data' | 'field-scan' | 'ending'>, (props: { storage: ReturnType<typeof useStorageState> }) => React.JSX.Element> = {
  home: LandingScreen,
  explore: TownScreen,
  tasks: TasksScreen,
  student: StudentScreen,
  teacher: TeacherScreen,
}

export default function App() {
  const route = useRoute()
  // An old #/mission/<id> or #/notebook/<id> link (retired pre-cKit routes).
  const retiredId = useRetiredRouteId()
  const experimentId = useExperimentId()
  const challengeId = useChallengeId()
  const storage = useStorageState()
  const experimentProfileId = parseExperimentProfileId(window.location.hash)
  // Back from a lab follows how the learner arrived (C02); the lab and its saved attempt do not depend on it.
  const experimentReturn = labReturnFor(parseExperimentOrigin(window.location.hash), experimentProfileId, experimentId)
  const rootRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)
  // The lab is likewise its own screen with its own way back.
  const inExperiment = experimentId !== null
  // The town challenge screen likewise (its way back is the town).
  const inChallenge = challengeId !== null
  const inEnding = !inExperiment && !inChallenge && retiredId === null && route === 'ending'
  const endingProfileId = parseEndingProfileId(window.location.hash)
  // The landing page carries its own header (V2 §5.3); everywhere else the bar is the way home.
  const onLanding = retiredId === null && experimentId === null && challengeId === null && route === 'home'

  // Old mission and structure routes go to the town hub, selecting the place they illustrate.
  useEffect(() => {
    if (retiredId === null) return
    const redirect = legacyRedirectFor(retiredId)
    if (redirect.select) writeSelected(redirect.select)
    window.location.replace(redirect.href)
  }, [retiredId])

  // Sound can start only after a gesture; the first press anywhere unlocks it.
  useEffect(() => unlockOnGesture(), [])

  // Move focus to the new screen's heading on navigation, but not on first load.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    rootRef.current?.querySelector<HTMLElement>('h1')?.focus()
  }, [route, retiredId, experimentId, challengeId])

  return (
    <div ref={rootRef} data-storage={storage}>
      <UpdatePrompt />
      {storage === 'unavailable' && <StorageWarning />}
      {inExperiment ? (
        <nav className="mission-exit" aria-label={strings.lab.leaveNav}>
          <a href={experimentReturn.href}>{experimentReturn.label}</a>
        </nav>
      ) : inChallenge ? (
        <nav className="mission-exit" aria-label={strings.challenge.leaveNav}>
          <a href={challengeLeaveHref(parseChallengeProfileId(window.location.hash))}>{strings.challenge.leave}</a>
        </nav>
      ) : inEnding ? (
        <nav className="mission-exit" aria-label={endingText.leave}>
          <a href={endingProfileId === 'explore' ? routeHref('explore') : tasksHref(endingProfileId)}>{endingProfileId === 'explore' ? endingText.toTown : strings.shell.tasks}</a>
        </nav>
      ) : onLanding ? null : (
        <AppShell
          route={retiredId === null && experimentId === null && challengeId === null ? route : null}
          refreshKey={`${route}:${retiredId ?? ''}:${experimentId ?? ''}:${challengeId ?? ''}`}
        />
      )}
      {retiredId !== null ? (
        <main>
          <p role="status">{strings.townHub.loading}</p>
        </main>
      ) : experimentId !== null ? (
        <LazyScreenBoundary key={`experiment:${experimentId}`}>
          <Suspense
            fallback={
              <main>
                <p role="status">{strings.lab.loading}</p>
              </main>
            }
          >
            <ExperimentScreen experimentId={experimentId} profileId={experimentProfileId} />
          </Suspense>
        </LazyScreenBoundary>
      ) : challengeId !== null ? (
        <ChallengeScreen challengeId={challengeId} />
      ) : route === 'ending' ? (
        <LazyScreenBoundary key="ending">
          <Suspense
            fallback={
              <main>
                <p role="status">{endingText.loading}</p>
              </main>
            }
          >
            <EndingScreen key={endingProfileId} profileId={endingProfileId} />
          </Suspense>
        </LazyScreenBoundary>
      ) : route === 'data' ? (
        <DataScreen storage={storage} />
      ) : route === 'field-scan' ? (
        <LazyScreenBoundary key="field-scan">
          <Suspense
            fallback={
              <main>
                <p role="status">{strings.student.loading}</p>
              </main>
            }
          >
            <FieldScanScreen storage={storage} />
          </Suspense>
        </LazyScreenBoundary>
      ) : (
        <ScreenFor route={route} storage={storage} />
      )}
    </div>
  )
}

function ScreenFor({ route, storage }: { route: Exclude<Route, 'data' | 'field-scan' | 'ending'>; storage: ReturnType<typeof useStorageState> }) {
  const Screen = SCREENS[route]
  return <Screen storage={storage} />
}
