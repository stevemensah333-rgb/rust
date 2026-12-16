import { Suspense, lazy, useEffect, useRef } from 'react'
import { missions } from '../content/missions'
import { strings } from '../content/strings'
import { town } from '../content/town'
import { routeHref, type Route } from './router'
import { UpdatePrompt } from './UpdatePrompt'
import { StorageWarning } from './StorageWarning'
import { useStorageState } from './useStorageState'
import { BeingBuiltScreen } from './screens/BeingBuiltScreen'
import { DataScreen } from './screens/DataScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { StudentScreen } from './screens/StudentScreen'
import { TeacherScreen } from './screens/TeacherScreen'
import { useMissionId, useRoute } from './useRoute'

// The mission screen carries the dive, the atom view and Motion, so it loads only when a mission opens.
const MissionScreen = lazy(() => import('./mission/MissionScreen').then((m) => ({ default: m.MissionScreen })))

const SCREENS: Record<Exclude<Route, 'data'>, () => React.JSX.Element> = {
  explore: ExploreScreen,
  student: StudentScreen,
  teacher: TeacherScreen,
}

const NAV: Route[] = ['explore', 'student', 'teacher', 'data']

export default function App() {
  const route = useRoute()
  const missionId = useMissionId()
  const storage = useStorageState()
  const unbuilt = missionId === null || missions.some((m) => m.id === missionId) ? undefined : town.structures.find((st) => st.id === missionId)
  const rootRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  // Move focus to the new screen's heading on navigation, but not on first load.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    rootRef.current?.querySelector<HTMLElement>('h1')?.focus()
  }, [route, missionId])

  return (
    <div ref={rootRef} data-storage={storage}>
      <UpdatePrompt />
      {storage === 'unavailable' && <StorageWarning />}
      <nav aria-label={strings.appName}>
        <ul>
          {NAV.map((r) => (
            <li key={r}>
              <a href={routeHref(r)} aria-current={r === route ? 'page' : undefined}>
                {strings.nav[r]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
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
          <MissionScreen missionId={missionId} />
        </Suspense>
      ) : route === 'data' ? (
        <DataScreen storage={storage} />
      ) : (
        <ScreenFor route={route} />
      )}
    </div>
  )
}

function ScreenFor({ route }: { route: Exclude<Route, 'data'> }) {
  const Screen = SCREENS[route]
  return <Screen />
}
