import { useEffect, useState } from 'react'
import { strings } from '../../content/strings'
import { db } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { MissionProgress } from '../../data/schema'

export function ExploreScreen() {
  const [progress, setProgress] = useState<MissionProgress | null>(null)
  useEffect(() => {
    let live = true
    db.progress
      .get(`${EXPLORE_PROFILE_ID}:shipyard`)
      .then((p) => live && setProgress(p ?? null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  const status = progress?.status ?? 'not-started'
  return (
    <main>
      <h1 tabIndex={-1}>{strings.explore.title}</h1>
      <p>{strings.explore.body}</p>
      <p>
        <a href="#/mission/shipyard">{strings.explore.shipyard}</a>
        {' · '}
        <span>{strings.mission.status[status]}</span>
        {progress && progress.status === 'solved' && progress.stars > 0 && <span>{`, ${strings.mission.stars(progress.stars)}`}</span>}
      </p>
    </main>
  )
}
