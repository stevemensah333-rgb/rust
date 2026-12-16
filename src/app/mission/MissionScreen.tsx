import { useEffect, useReducer, useRef, useState } from 'react'
import { characters } from '../../content/characters'
import { dialogue } from '../../content/dialogue'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { benchPair, benchReducer, circuitClosed, emptyBench, type BenchState } from '../../mission/bench'
import { computeStars, initialState, missionReducer, type MissionAction, type MissionState } from '../../mission/flow'
import { loadMission, markTutorialDone, saveMission } from '../../mission/progress'
import { routeHref } from '../router'
import { Bench } from './Bench'
import { Sky, useReducedMotion } from '../../ui/sky/SkyLayer'
import { dialForDays, DAYS_PER_YEAR, yearsAtDial } from '../../sim'
import { ScenePlayer } from './ScenePlayer'
import { TimeDial } from './TimeDial'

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

  // The bench starts with the saved pair in its slots (not clipped yet).
  const [bench, dispatchBench] = useReducer(
    benchReducer,
    initial.pair,
    (pair): BenchState => ({ ...emptyBench, slots: pair ?? [null, null] }),
  )
  const pair = benchPair(bench)
  const pairKey = pair ? pair.join('-') : ''
  useEffect(() => {
    // Tell the flow whenever the pair on the bench changes; it decides when Next is allowed.
    if (pairKey !== (state.pair ? state.pair.join('-') : '')) dispatch({ type: 'setPair', pair })
  }, [pairKey])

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

  const reducedMotion = useReducedMotion()
  const [payoffSceneDone, setPayoffSceneDone] = useState(false)

  const scene = (sceneId: string, characterId: string, onDone: () => void) => {
    const sc = dialogue.find((d) => d.id === sceneId)
    const ch = characters.find((c) => c.id === characterId)
    if (!sc || !ch) return null
    return (
      <main className="scene-main">
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <ScenePlayer key={sc.id} scene={sc} character={ch} onDone={onDone} />
      </main>
    )
  }
  const next = () => dispatch({ type: 'next' })
  const fromScene =
    state.step === 'brief'
      ? scene(mission.briefSceneId, mission.crewId, next)
      : state.step === 'payoff' && !payoffSceneDone
        ? scene(mission.successSceneId, mission.crewId, () => setPayoffSceneDone(true))
        : state.step === 'outcome' && state.outcome && !state.outcome.survives
          ? scene(mission.failureSceneId, mission.crewId, next)
          : null
  if (fromScene) return fromScene

  if (state.step === 'setup') {
    const [fa, fb] = mission.prediction.galvanicPair
    const isTarget = pair !== null && ((pair[0] === fa && pair[1] === fb) || (pair[0] === fb && pair[1] === fa))
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{strings.bench.title}</h1>
        <p>{strings.bench.instruction}</p>
        <Bench mission={mission} bench={bench} dispatch={dispatchBench} years={state.dialYears} />
        <p>
          <button type="button" className="mission-btn" disabled={!(circuitClosed(bench) && isTarget)} onClick={() => dispatch({ type: 'next' })}>
            {strings.mission.next}
          </button>
        </p>
      </main>
    )
  }

  if (state.step === 'predict') {
    // Placeholder until Task 9 builds the real predict panel: one button per metal on the bench.
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{strings.predictPlaceholder.prompt}</h1>
        <p className="mission-actions">
          {(pair ?? []).map((m) => (
            <button key={m} type="button" className="mission-btn" aria-pressed={state.prediction === m} onClick={() => dispatch({ type: 'predict', metal: m })}>
              {strings.predictPlaceholder.pick(strings.bench.metals[m])}
            </button>
          ))}
        </p>
        <button type="button" className="mission-btn" disabled={state.prediction === null} onClick={() => dispatch({ type: 'next' })}>
          {strings.mission.next}
        </button>
      </main>
    )
  }

  if (state.step === 'run' || state.step === 'observe') {
    const dialPos = dialForDays(state.dialYears * DAYS_PER_YEAR)
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{strings.bench.title}</h1>
        <Bench
          mission={mission}
          bench={bench}
          dispatch={dispatchBench}
          years={state.dialYears}
          sky={<Sky dial={dialPos} reducedMotion={reducedMotion} />}
          controls={
            state.step === 'run' ? (
              <>
                <TimeDial value={dialPos} onChange={(p) => dispatch({ type: 'setDial', years: yearsAtDial(p) })} />
                <p className="run-actions">
                  <button type="button" className="mission-btn" onClick={() => dispatch({ type: 'next' })}>
                    {strings.dial.seeWhatHappened}
                  </button>
                </p>
              </>
            ) : undefined
          }
        />
      </main>
    )
  }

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
