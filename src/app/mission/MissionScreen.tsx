import { useEffect, useReducer, useRef, useState } from 'react'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { computeStars, initialState, missionReducer, type MissionAction, type MissionState } from '../../mission/flow'
import { loadMission, markTutorialDone, saveMission } from '../../mission/progress'
import { routeHref } from '../router'

export function MissionScreen({ missionId }: { missionId: string }) {
  const mission = missions.find((m) => m.id === missionId)
  if (!mission) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.notFound}</h1>
        <a href={routeHref('explore')}>{strings.mission.backToExplore}</a>
      </main>
    )
  }
  return <LoadedMission key={mission.id} mission={mission} />
}

function LoadedMission({ mission }: { mission: Mission }) {
  const [loaded, setLoaded] = useState<{ state: MissionState; damaged: boolean } | null>(null)
  useEffect(() => {
    let live = true
    loadMission(EXPLORE_PROFILE_ID, mission)
      .then((r) => live && setLoaded(r))
      .catch(() => live && setLoaded({ state: initialState(mission, false), damaged: false }))
    return () => {
      live = false
    }
  }, [mission])

  if (!loaded) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.loading}</h1>
      </main>
    )
  }
  return <MissionShell mission={mission} initial={loaded.state} damaged={loaded.damaged} />
}

function MissionShell({ mission, initial, damaged }: { mission: Mission; initial: MissionState; damaged: boolean }) {
  const [state, dispatch] = useReducer(
    (s: MissionState, a: MissionAction) => missionReducer(s, a, mission),
    initial,
  )
  const first = useRef(true)

  // Save after every change, but not the state we just loaded.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const stars = state.outcome
      ? computeStars({
          survives: state.outcome.survives,
          withinBudget: state.outcome.withinBudget,
          explainedFirstTry: state.explainFirstTry.every(Boolean),
        })
      : 0
    void saveMission(EXPLORE_PROFILE_ID, state, stars).catch(() => {})
    if (state.tutorialDone) void markTutorialDone(EXPLORE_PROFILE_ID).catch(() => {})
  }, [state])

  return (
    <main>
      {damaged && <p role="status">{strings.mission.damaged}</p>}
      <h1 tabIndex={-1}>{state.step}</h1>
      <button type="button" onClick={() => dispatch({ type: 'next' })}>
        {strings.mission.next}
      </button>
    </main>
  )
}
