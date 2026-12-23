import { Component, Suspense, lazy, useEffect, useRef, type ReactNode } from 'react'
import { missions } from '../content/missions'
import { strings } from '../content/strings'
import { town } from '../content/town'
import { unlockOnGesture } from '../audio/sound'
import { parseExperimentOrigin, parseExperimentProfileId, parseMissionProfileId, parseNotebookProfileId, routeHref, studentHref, type Route } from './router'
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
import { ChallengeScreen } from './screens/ChallengeScreen'
import { useChallengeId, useExperimentId, useMissionId, useNotebookId, useRoute } from './useRoute'

// The mission screen carries the dive, the atom view and Motion, so it loads only when a mission opens.
const MissionScreen = lazy(() => import('./mission/MissionScreen').then((m) => ({ default: m.MissionScreen })))
// The notebook page reads mission state, so it shares the mission's lazy chunk.
const NotebookScreen = lazy(() => import('./notebook/NotebookScreen').then((m) => ({ default: m.NotebookScreen })))
// The lab frame carries the bench adapters, so it loads only when an experiment opens.
const ExperimentScreen = lazy(() => import('./screens/ExperimentScreen').then((m) => ({ default: m.ExperimentScreen })))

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

const SCREENS: Record<Exclude<Route, 'data'>, (props: { storage: ReturnType<typeof useStorageState> }) => React.JSX.Element> = {
  home: LandingScreen,
  explore: TownScreen,
  tasks: TasksScreen,
  student: StudentScreen,
  teacher: TeacherScreen,
}

export default function App() {
  const route = useRoute()
  const missionId = useMissionId()
  const notebookId = useNotebookId()
  const experimentId = useExperimentId()
  const challengeId = useChallengeId()
  const storage = useStorageState()
  const missionProfileId = parseMissionProfileId(window.location.hash)
  const missionReturnHref = missionProfileId === 'explore' ? routeHref('explore') : studentHref(missionProfileId)
  const missionReturnLabel = missionProfileId === 'explore' ? strings.mission.leave : strings.mission.backToStudent
  const experimentProfileId = parseExperimentProfileId(window.location.hash)
  // Back from a lab follows how the learner arrived (C02); the lab and its saved attempt do not depend on it.
  const experimentReturn = labReturnFor(parseExperimentOrigin(window.location.hash), experimentProfileId)
  const unbuilt = missionId === null || missions.some((m) => m.id === missionId) ? undefined : town.structures.find((st) => st.id === missionId)
  const rootRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)
  // Inside a mission the screen is the mission's own (with its own way back); everywhere else, the bar.
  const inMission = missionId !== null && unbuilt === undefined
  // The lab is likewise its own screen with its own way back.
  const inExperiment = experimentId !== null
  // The town challenge screen likewise (its way back is the town).
  const inChallenge = challengeId !== null
  // The landing page carries its own header (V2 §5.3); everywhere else the bar is the way home.
  const onLanding = missionId === null && notebookId === null && experimentId === null && challengeId === null && route === 'home'

  // Old structure routes that never had a mission go to the town hub (C05), selecting the place they illustrate.
  const unbuiltId = unbuilt?.id
  useEffect(() => {
    if (unbuiltId === undefined) return
    const redirect = legacyRedirectFor(unbuiltId)
    if (redirect?.select) writeSelected(redirect.select)
    window.location.replace(redirect?.href ?? routeHref('explore'))
  }, [unbuiltId])

  // Sound can start only after a gesture; the first press anywhere unlocks it.
  useEffect(() => unlockOnGesture(), [])

  // Move focus to the new screen's heading on navigation, but not on first load.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    rootRef.current?.querySelector<HTMLElement>('h1')?.focus()
  }, [route, missionId, notebookId, experimentId, challengeId])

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
          <a href={routeHref('explore')}>{strings.challenge.leave}</a>
        </nav>
      ) : inMission ? (
        // Missions keep their own layout; this is the one way out at every step (the payoff also links back).
        <nav className="mission-exit" aria-label={strings.mission.leaveNav}>
          <a href={missionReturnHref}>{missionReturnLabel}</a>
        </nav>
      ) : onLanding ? null : (
        <AppShell
          route={missionId === null && notebookId === null && experimentId === null && challengeId === null ? route : null}
          refreshKey={`${route}:${missionId ?? ''}:${notebookId ?? ''}:${experimentId ?? ''}:${challengeId ?? ''}`}
        />
      )}
      {unbuilt ? (
        <main>
          <p role="status">{strings.townHub.loading}</p>
        </main>
      ) : missionId !== null ? (
        <LazyScreenBoundary key={`mission:${missionId}`}>
          <Suspense
            fallback={
              <main>
                <p role="status">{strings.mission.loading}</p>
              </main>
            }
          >
            <MissionScreen missionId={missionId} profileId={missionProfileId} />
          </Suspense>
        </LazyScreenBoundary>
      ) : notebookId !== null ? (
        <LazyScreenBoundary key={`notebook:${notebookId}`}>
          <Suspense
            fallback={
              <main>
                <p role="status">{strings.mission.loading}</p>
              </main>
            }
          >
            <NotebookScreen missionId={notebookId} profileId={parseNotebookProfileId(window.location.hash)} />
          </Suspense>
        </LazyScreenBoundary>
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
      ) : route === 'data' ? (
        <DataScreen storage={storage} />
      ) : (
        <ScreenFor route={route} storage={storage} />
      )}
    </div>
  )
}

function ScreenFor({ route, storage }: { route: Exclude<Route, 'data'>; storage: ReturnType<typeof useStorageState> }) {
  const Screen = SCREENS[route]
  return <Screen storage={storage} />
}
