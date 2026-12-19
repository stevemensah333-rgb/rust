import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import { db } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ClassRecord } from '../../data/schema'
import { benchPair, benchReducer, emptyBench, lockedBench, type BenchState } from '../../mission/bench'
import { computeStars, initialState, missionReducer, type MissionAction, type MissionState, type Step } from '../../mission/flow'
import { loadMission, markTutorialDone, saveMission } from '../../mission/progress'
import { createMissionSaver } from '../../mission/saver'
import { buildNotebook } from '../../mission/notebook'
import { NotebookLayout } from '../notebook/NotebookLayout'
import { routeHref, studentHref } from '../router'
import { ResetControl } from './ResetControl'
import { MissionStepView } from './MissionStepView'

export function MissionScreen({ missionId, profileId = EXPLORE_PROFILE_ID }: { missionId: string; profileId?: string }) {
  const mission = missions.find((m) => m.id === missionId)
  if (!mission) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.notFound}</h1>
        <a href={routeHref('explore')}>{strings.mission.backToExplore}</a>
      </main>
    )
  }
  return <LoadedMission key={`${mission.id}:${profileId}`} mission={mission} profileId={profileId} />
}

function LoadedMission({ mission, profileId }: { mission: Mission; profileId: string }) {
  const [loaded, setLoaded] = useState<{ state: MissionState; damaged: boolean; hintsEnabled: boolean; assigned: boolean } | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const profile = await db.profiles.get(profileId)
        let classroom: ClassRecord | undefined
        if (profileId !== EXPLORE_PROFILE_ID) {
          if (!profile?.classId) {
            if (live) setLoaded({ state: initialState(mission, false), damaged: false, hintsEnabled: true, assigned: false })
            return
          }
          classroom = await db.classes.get(profile.classId)
          if (!classroom?.missionIds.includes(mission.id)) {
            if (live) setLoaded({ state: initialState(mission, false), damaged: false, hintsEnabled: classroom?.hintsEnabled ?? true, assigned: false })
            return
          }
        }
        const result = await loadMission(profileId, mission)
        if (live) setLoaded({ ...result, hintsEnabled: classroom?.hintsEnabled ?? true, assigned: true })
      } catch {
        if (live) setLoaded({ state: initialState(mission, false), damaged: false, hintsEnabled: true, assigned: profileId === EXPLORE_PROFILE_ID })
      }
    })()
    return () => {
      live = false
    }
  }, [mission, profileId])

  if (!loaded) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.loading}</h1>
      </main>
    )
  }
  if (!loaded.assigned) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.notAssigned}</h1>
        <a href={studentHref(profileId)}>{strings.mission.backToStudent}</a>
      </main>
    )
  }
  return <MissionShell mission={mission} profileId={profileId} initial={loaded.state} damaged={loaded.damaged} hintsEnabled={loaded.hintsEnabled} />
}

/** Wraps the mission so a failed save can warn the student that progress won't be kept (spec section 11). */
function MissionShell(props: { mission: Mission; profileId: string; initial: MissionState; damaged: boolean; hintsEnabled: boolean }) {
  const [saveFailed, setSaveFailed] = useState(false)
  return (
    <>
      {saveFailed && <p role="alert" className="mission-save-warning">{strings.storage.unavailable}</p>}
      <MissionBody {...props} onSaveError={() => setSaveFailed(true)} />
    </>
  )
}

function MissionBody({
  mission,
  profileId,
  initial,
  damaged: damagedOnLoad,
  hintsEnabled,
  onSaveError,
}: {
  mission: Mission
  profileId: string
  initial: MissionState
  damaged: boolean
  hintsEnabled: boolean
  onSaveError: () => void
}) {
  const [state, dispatch] = useReducer(
    (s: MissionState, a: MissionAction) => missionReducer(s, a, mission),
    initial,
  )
  const [fellBack, setFellBack] = useState(false)
  const damaged = damagedOnLoad || fellBack

  // The bench starts with the saved pair in its slots (not clipped yet).
  const [bench, dispatchBench] = useReducer(
    benchReducer,
    initial.pair,
    (pair): BenchState => ({ ...emptyBench, slots: pair ?? [null, null] }),
  )
  // The bench is editable only while setting up. After that it shows the saved pair with both wires on,
  // so a reload shows the same experiment and the strips keep rusting as the coupled pair they are.
  const editable = state.step === 'setup' || state.step === 'tutorial'
  const benchedPair = benchPair(bench)
  const pair = editable ? benchedPair : state.pair
  const pairKey = benchedPair ? benchedPair.join('-') : ''
  const lockedKey = state.pair ? state.pair.join('-') : ''
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const locked = useMemo(() => (state.pair ? lockedBench(state.pair) : null), [lockedKey])
  useEffect(() => {
    // Tell the flow whenever the pair on the bench changes; it decides when Next is allowed.
    if (pairKey !== lockedKey) dispatch({ type: 'setPair', pair: benchedPair })
  }, [pairKey])

  // Save after every change, but not the state we just loaded. Dial turns are saved at most every
  // 500 ms, and the tutorial flag is written once.
  const saver = useRef<ReturnType<typeof createMissionSaver> | null>(null)
  const onSaveErrorRef = useRef(onSaveError)
  onSaveErrorRef.current = onSaveError
  if (saver.current === null) {
    saver.current = createMissionSaver({
      initial,
      save: (s) => {
        const stars = s.outcome
          ? computeStars({
              survives: s.outcome.survives,
              withinBudget: s.outcome.withinBudget,
              explainedFirstTry: s.explainFirstTry.every(Boolean),
            })
          : 0
        void saveMission(profileId, s, stars).catch(() => onSaveErrorRef.current())
      },
      markTutorial: () => void markTutorialDone(profileId).catch(() => onSaveErrorRef.current()),
    })
  }
  useEffect(() => {
    saver.current?.push(state)
  }, [state])
  // A pending dial value is written when the student leaves or hides the page.
  useEffect(() => {
    const flush = () => saver.current?.flush()
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  // The tutorial's placements are practice: clear them before the mission starts.
  const endTutorial = (type: 'next' | 'skipTutorial') => {
    dispatchBench({ type: 'reset' })
    dispatch({ type })
    void markTutorialDone(profileId).catch(onSaveError)
  }
  const [reopened, setReopened] = useState(initial.step === 'payoff')
  const focusHeading = useRef(false)
  // Start the experiment again: a clean bench, and the reducer keeps the prediction record.
  const resetExperiment = () => {
    dispatchBench({ type: 'reset' })
    dispatch({ type: 'reset' })
    setReopened(false)
    focusHeading.current = true
  }
  // The control that was clicked is gone, so focus lands on the new screen's heading.
  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    document.querySelector<HTMLElement>('main h1')?.focus()
  })
  const reset = <ResetControl onReset={resetExperiment} />

  // A step change removes the button that had focus, so focus moves to the new screen's heading.
  // Not on first load, and not where the screen places focus itself: scenes, result/payoff titles,
  // and the dive (which returns focus to its drop button).
  const screenKey = `${state.step}:${state.explainIndex}`
  const lastScreen = useRef({ key: screenKey, step: state.step })
  useEffect(() => {
    const from = lastScreen.current
    if (from.key === screenKey) return
    lastScreen.current = { key: screenKey, step: state.step }
    if (state.step === 'brief' || state.step === 'outcome' || state.step === 'payoff') return
    if (state.step === 'dive' || from.step === 'dive') return
    document.querySelector<HTMLElement>('main h1')?.focus()
  }, [screenKey, state.step])

  // The field notebook sits beside the bench from set-up onwards; the brief scene and the
  // practice tutorial keep the stage to themselves.
  const saveReflection = async (text: string) => {
    dispatch({ type: 'setReflection', text })
  }
  const stage = (
    <MissionStepView
      mission={mission}
      profileId={profileId}
      state={state}
      dispatch={dispatch}
      damaged={damaged}
      hintsEnabled={hintsEnabled}
      bench={bench}
      dispatchBench={dispatchBench}
      pair={pair}
      locked={locked}
      onEndTutorial={endTutorial}
      onResetExperiment={resetExperiment}
      onFallbackRestart={() => {
        dispatchBench({ type: 'reset' })
        dispatch({ type: 'restart' })
        setFellBack(true)
      }}
      reopened={reopened}
    />
  )
  if (!NOTEBOOK_STEPS.includes(state.step)) return stage
  // Reset renders after the notebook layout, so it is the last control in tab order:
  // Firefox wraps Tab from a trailing text field back into the journal instead of the
  // page start, which would cut keyboard users off from the bench (keyboard e2e).
  return (
    <>
      <NotebookLayout notebook={buildNotebook(mission, state)} onSaveReflection={saveReflection}>
        {stage}
      </NotebookLayout>
      {reset}
    </>
  )
}

const NOTEBOOK_STEPS: readonly Step[] = [
  'setup', 'predict', 'run', 'observe', 'dive', 'explain', 'fix', 'outcome', 'payoff',
]
