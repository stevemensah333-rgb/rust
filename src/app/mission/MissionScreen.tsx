import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { characters } from '../../content/characters'
import { dialogue } from '../../content/dialogue'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import { db } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ClassRecord } from '../../data/schema'
import { benchPair, benchReducer, circuitClosed, emptyBench, lockedBench, type BenchState } from '../../mission/bench'
import { computeStars, initialState, missionReducer, type MissionAction, type MissionState } from '../../mission/flow'
import { loadMission, markTutorialDone, saveMission } from '../../mission/progress'
import { createMissionSaver } from '../../mission/saver'
import { exploreHref, routeHref, studentHref } from '../router'
import { Bench } from './Bench'
import { ExplainPanel } from './ExplainPanel'
import { FixPanel } from './FixPanel'
import { ResultCard } from './ResultCard'
import { ObservePanel } from './ObservePanel'
import { Payoff } from './Payoff'
import { PredictPanel } from './PredictPanel'
import { quiz } from '../../content/quiz'
import { galvanicCouple } from '../../sim'
import { AtomView } from '../../ui/atoms/AtomView'
import { Dive } from '../../ui/dive/Dive'
import { Sky, useReducedMotion } from '../../ui/sky/SkyLayer'
import { dialForDays, DAYS_PER_YEAR, yearsAtDial } from '../../sim'
import { ScenePlayer } from './ScenePlayer'
import { TimeDial } from './TimeDial'
import { ResetControl } from './ResetControl'
import { Tutorial } from './Tutorial'
import { furthest, tutorialStep, type TutorialStep } from '../../mission/tutorial'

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
  // A state that cannot be shown sends the student back to the brief, with the same notice as a damaged save.
  const [fellBack, setFellBack] = useState(false)
  const damaged = damagedOnLoad || fellBack
  const dropBtn = useRef<HTMLButtonElement>(null)
  const [diveFrom, setDiveFrom] = useState<DOMRect | null>(null)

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

  const reducedMotion = useReducedMotion()

  // ---- Tutorial: the coach reads the real bench, so only the dial has a value of its own ----
  const [tutorialDial, setTutorialDial] = useState(0)
  const [reached, setReached] = useState<TutorialStep>('place')
  const coachStep = furthest(reached, tutorialStep(bench, tutorialDial > 0))
  useEffect(() => setReached(coachStep), [coachStep])
  // The tutorial's placements are practice: clear them before the mission starts.
  const endTutorial = (type: 'next' | 'skipTutorial') => {
    dispatchBench({ type: 'reset' })
    dispatch({ type })
    void markTutorialDone(profileId).catch(onSaveError)
  }
  // Start the experiment again: a clean bench, and the reducer keeps the prediction record.
  const resetExperiment = () => {
    dispatchBench({ type: 'reset' })
    dispatch({ type: 'reset' })
    setReopened(false)
    focusHeading.current = true
  }
  // The control that was clicked is gone, so focus lands on the new screen's heading.
  const focusHeading = useRef(false)
  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    document.querySelector<HTMLElement>('main h1')?.focus()
  })
  const reset = <ResetControl onReset={resetExperiment} />
  // A mission that loads already solved goes straight to the career card.
  const [reopened, setReopened] = useState(initial.step === 'payoff')
  // A failed run shows its result card first; Continue then plays the failure scene.
  const [failureCardDone, setFailureCardDone] = useState(false)
  useEffect(() => {
    if (state.step !== 'outcome') setFailureCardDone(false)
  }, [state.step])
  // A step change removes the button that had focus, so focus moves to the new screen's heading.
  // Not on first load, and not where the screen places focus itself: scenes (their Next button),
  // the result card and the payoff (their own titles), and the dive (it opens on its own
  // controls and gives focus back to the drop when it closes).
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
  // Asked to see what happened before any time passed: say why not.
  const [turnFirst, setTurnFirst] = useState(false)
  const fromScene =
    state.step === 'brief'
      ? scene(mission.briefSceneId, mission.crewId, next)
      : state.step === 'outcome' && state.outcome && !state.outcome.survives && failureCardDone
          ? scene(mission.failureSceneId, mission.crewId, next)
          : null
  if (fromScene) return fromScene

  if (state.step === 'payoff' && state.outcome) {
    return (
      <Payoff
        mission={mission}
        outcome={state.outcome}
        fix={state.fix}
        backHref={profileId === EXPLORE_PROFILE_ID ? exploreHref(mission.id) : studentHref(profileId)}
        backLabel={profileId === EXPLORE_PROFILE_ID ? strings.mission.backToExplore : strings.mission.backToStudent}
        explainedFirstTry={state.explainFirstTry.every(Boolean)}
        predictions={state.predictions}
        reducedMotion={reducedMotion}
        damaged={damaged}
        startAtCard={reopened}
        onPlayAgain={resetExperiment}
      />
    )
  }

  if (state.step === 'fix') {
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <FixPanel
          mission={mission}
          fix={state.fix}
          reducedMotion={reducedMotion}
          onChange={(fix) => dispatch({ type: 'setFix', fix })}
          onRun={() => dispatch({ type: 'runFix' })}
        />
        {reset}
      </main>
    )
  }

  if (state.step === 'outcome' && state.outcome) {
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <ResultCard
          mission={mission}
          outcome={state.outcome}
          fix={state.fix}
          onNext={() => (state.outcome?.survives ? dispatch({ type: 'next' }) : setFailureCardDone(true))}
          onRetry={() => dispatch({ type: 'retry' })}
        />
        {reset}
      </main>
    )
  }

  if (state.step === 'tutorial') {
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{strings.tutorial.title}</h1>
        <Tutorial step={coachStep} onSkip={() => endTutorial('skipTutorial')} onFinish={() => endTutorial('next')} />
        <Bench
          mission={mission}
          bench={bench}
          dispatch={dispatchBench}
          years={0}
          coach={coachStep === 'done' ? undefined : coachStep}
          controls={
            coachStep === 'dial' || coachStep === 'done' ? (
              <TimeDial value={tutorialDial} onChange={setTutorialDial} />
            ) : undefined
          }
        />
      </main>
    )
  }

  if (state.step === 'setup') {
    const [fa, fb] = mission.prediction.galvanicPair
    const isTarget = pair !== null && ((pair[0] === fa && pair[1] === fb) || (pair[0] === fb && pair[1] === fa))
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{strings.bench.title}</h1>
        <p>{strings.bench.instruction}</p>
        <Bench mission={mission} bench={bench} dispatch={dispatchBench} years={state.dialYears} />
        {pair && circuitClosed(bench) && !isTarget && (
          <PredictPanel key={pairKey} pair={pair} prediction={state.prediction} grade={state.predictionGrade} onLock={(metal) => dispatch({ type: 'predict', metal })} />
        )}
        <p>
          <button type="button" className="mission-btn" disabled={!(circuitClosed(bench) && isTarget)} onClick={() => dispatch({ type: 'next' })}>
            {strings.mission.next}
          </button>
        </p>
        {reset}
      </main>
    )
  }

  if (state.step === 'predict' && pair) {
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <PredictPanel
          asPage
          pair={pair}
          prediction={state.prediction}
          onLock={(metal) => dispatch({ type: 'predict', metal })}
          onContinue={(metal) => {
            if (state.prediction === null) dispatch({ type: 'predict', metal })
            next()
          }}
        />
        {reset}
      </main>
    )
  }

  if (state.step === 'explain') {
    const q = quiz.find((x) => x.id === mission.explainQuestionIds[state.explainIndex])
    if (q) {
      return (
        <main>
          {damaged && <p role="status">{strings.mission.damaged}</p>}
          <ExplainPanel
            key={q.id}
            question={q}
            index={state.explainIndex}
            total={mission.explainQuestionIds.length}
            hint={state.hint}
            showHint={hintsEnabled}
            onCheck={(choiceId) => dispatch({ type: 'answer', choiceId })}
            onLookAgain={() => dispatch({ type: 'lookAgain' })}
          />
          {reset}
        </main>
      )
    }
  }

  if ((state.step === 'run' || state.step === 'observe' || state.step === 'dive') && locked) {
    const dialPos = dialForDays(state.dialYears * DAYS_PER_YEAR)
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <h1 tabIndex={-1}>{state.step === 'run' ? strings.bench.title : strings.observe.title}</h1>
        <Bench
          mission={mission}
          bench={locked}
          dispatch={dispatchBench}
          readOnly
          years={state.dialYears}
          sky={<Sky dial={dialPos} reducedMotion={reducedMotion} />}
          controls={
            state.step === 'run' ? (
              <>
                <TimeDial value={dialPos} onChange={(p) => dispatch({ type: 'setDial', years: yearsAtDial(p) })} />
                <p className="run-actions">
                  <button
                    type="button"
                    className="mission-btn"
                    onClick={() => (state.dialYears > 0 ? dispatch({ type: 'next' }) : setTurnFirst(true))}
                  >
                    {strings.dial.seeWhatHappened}
                  </button>
                </p>
                <p role="status">{turnFirst && state.dialYears === 0 ? strings.dial.turnFirst : ''}</p>
              </>
            ) : pair ? (
              <ObservePanel
                ref={dropBtn}
                pair={pair}
                grade={state.predictionGrade}
                predictions={state.predictions}
                onDive={() => {
                  setDiveFrom(dropBtn.current?.getBoundingClientRect() ?? null)
                  dispatch({ type: 'openDive' })
                }}
                onNext={() => dispatch({ type: 'next' })}
              />
            ) : undefined
          }
        />
        {pair && (
          <Dive
            from={diveFrom}
            open={state.step === 'dive'}
            onClose={() => {
              dispatch({ type: 'closeDive' })
              dropBtn.current?.focus()
            }}
          >
            <AtomView
              anode={galvanicCouple(pair[0], pair[1]).anode ?? pair[0]}
              cathode={galvanicCouple(pair[0], pair[1]).cathode}
              reducedMotion={reducedMotion}
              label={strings.atomView.label}
            />
          </Dive>
        )}
        {state.step !== 'dive' && reset}
      </main>
    )
  }

  // Nothing above could show this state (for example an experiment step with no pair on the bench).
  // Start again from the brief and say why.
  return (
    <Fallback
      onRestart={() => {
        dispatchBench({ type: 'reset' })
        dispatch({ type: 'restart' })
        setFellBack(true)
      }}
    />
  )
}

/** Restarts the mission once, as soon as it is shown. */
function Fallback({ onRestart }: { onRestart: () => void }) {
  useEffect(onRestart, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main>
      <h1 tabIndex={-1}>{strings.mission.loading}</h1>
    </main>
  )
}
