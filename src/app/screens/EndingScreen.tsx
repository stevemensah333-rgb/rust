// '#/ending': opens the summer ending once this learner's six official labs
// are complete. Before that it says what is left; it never locks a lab.
import { useEffect, useState } from 'react'
import { endingText as t } from '../../content/ending'
import { loadSummer, type Summer } from '../../data/ending'
import { EndingGame } from '../../game/ending/EndingGame'
import { tasksHref } from '../router'

export function EndingScreen({ profileId }: { profileId: string }) {
  const [summer, setSummer] = useState<Summer | 'failed' | null>(null)
  useEffect(() => {
    let live = true
    loadSummer(profileId)
      .then((s) => live && setSummer(s))
      .catch(() => live && setSummer('failed'))
    return () => {
      live = false
    }
  }, [profileId])
  if (summer === null || summer === 'failed')
    return (
      <main className="voyage">
        <h1 tabIndex={-1}>{t.lab}</h1>
        <p role={summer === null ? 'status' : 'alert'}>{summer === null ? t.loading : t.failed}</p>
      </main>
    )
  if (summer.done < summer.total)
    return (
      <main className="voyage ending-locked">
        <h1 tabIndex={-1}>{t.lockedTitle}</h1>
        <p>{t.lockedCount(summer.done, summer.total)} {t.locked}</p>
        <a className="voyage-go" href={tasksHref(profileId)}>{t.toTasks}</a>
      </main>
    )
  return <EndingGame summer={summer} profileId={profileId} />
}
