import { Suspense, lazy, useEffect, useRef } from 'react'
import { missions } from '../content/missions'
import { strings } from '../content/strings'
import { town } from '../content/town'
import { unlockOnGesture } from '../audio/sound'
import { parseExperimentProfileId, parseMissionProfileId, parseNotebookProfileId, routeHref, studentHref, type Route } from './router'
import { TopBar } from './TopBar'
import { UpdatePrompt } from './UpdatePrompt'
import { StorageWarning } from './StorageWarning'
import { useStorageState } from './useStorageState'
import { LandingScreen } from './landing/LandingScreen'
import { BeingBuiltScreen } from './screens/BeingBuiltScreen'
import { DataScreen } from './screens/DataScreen'
import { StudentScreen } from './screens/StudentScreen'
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

const SCREENS: Record<Exclude<Route, 'data'>, (props: { storage: ReturnType<typeof useStorageState> }) => React.JSX.Element> = {
  home: LandingScreen,
  explore: TownScreen,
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
  const experimentReturnHref = experimentProfileId === 'explore' ? routeHref('home') : studentHref(experimentProfileId)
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
          <a href={experimentReturnHref}>{strings.lab.leave}</a>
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
        <TopBar
          route={missionId === null && notebookId === null && experimentId === null && challengeId === null ? route : null}
          refreshKey={`${route}:${missionId ?? ''}:${notebookId ?? ''}:${experimentId ?? ''}:${challengeId ?? ''}`}
        />
      )}
      {unbuilt ? (
        <BeingBuiltScreen structure={unbuilt} />
      ) : missionId !== null ? (
        <Suspense
          fallback={
            <main>
              <p role="status">{strings.mission.loading}</p>
            </main>
          }
        >
          <MissionScreen missionId={missionId} profileId={missionProfileId} />
        </Suspense>
      ) : notebookId !== null ? (
        <Suspense
          fallback={
            <main>
              <p role="status">{strings.mission.loading}</p>
            </main>
          }
        >
          <NotebookScreen missionId={notebookId} profileId={parseNotebookProfileId(window.location.hash)} />
        </Suspense>
      ) : experimentId !== null ? (
        <Suspense
          fallback={
            <main>
              <p role="status">{strings.lab.loading}</p>
            </main>
          }
        >
          <ExperimentScreen experimentId={experimentId} profileId={experimentProfileId} />
        </Suspense>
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
