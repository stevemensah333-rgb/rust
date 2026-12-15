import { useEffect, useRef } from 'react'
import { strings } from '../content/strings'
import { routeHref, type Route } from './router'
import { StorageWarning } from './StorageWarning'
import { useStorageState } from './useStorageState'
import { DataScreen } from './screens/DataScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { StudentScreen } from './screens/StudentScreen'
import { TeacherScreen } from './screens/TeacherScreen'
import { useRoute } from './useRoute'

const SCREENS: Record<Route, () => React.JSX.Element> = {
  explore: ExploreScreen,
  student: StudentScreen,
  teacher: TeacherScreen,
  data: DataScreen,
}

const NAV: Route[] = ['explore', 'student', 'teacher', 'data']

export default function App() {
  const route = useRoute()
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
  }, [route])

  const Screen = SCREENS[route]
  return (
    <div ref={rootRef} data-storage={storage}>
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
      <Screen />
    </div>
  )
}
