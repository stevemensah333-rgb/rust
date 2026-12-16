import { useEffect, useRef } from 'react'
import { strings } from '../content/strings'
import { routeHref, type Route } from './router'
import { UpdatePrompt } from './UpdatePrompt'
import { StorageWarning } from './StorageWarning'
import { useStorageState } from './useStorageState'
import { DataScreen } from './screens/DataScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { StudentScreen } from './screens/StudentScreen'
import { TeacherScreen } from './screens/TeacherScreen'
import { MissionScreen } from './mission/MissionScreen'
import { useMissionId, useRoute } from './useRoute'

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
      {missionId !== null ? (
        <MissionScreen missionId={missionId} />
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
