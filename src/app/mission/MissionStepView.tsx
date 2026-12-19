import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { characters } from '../../content/characters'
import { dialogue } from '../../content/dialogue'
import { quiz } from '../../content/quiz'
import { strings } from '../../content/strings'
import type { Mission, MetalId } from '../../content/types'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { type BenchAction, type BenchState, circuitClosed } from '../../mission/bench'
import { type FixSelection, type MissionAction, type MissionState } from '../../mission/flow'
import { furthest, tutorialStep, type TutorialStep } from '../../mission/tutorial'
import { dialForDays, DAYS_PER_YEAR, galvanicCouple, yearsAtDial } from '../../sim'
import { AtomView } from '../../ui/atoms/AtomView'
import { Dive } from '../../ui/dive/Dive'
import { Sky, useReducedMotion } from '../../ui/sky/SkyLayer'
import { Bench } from './Bench'
import { ExplainPanel } from './ExplainPanel'
import { FixPanel } from './FixPanel'
import { ObservePanel } from './ObservePanel'
import { Payoff } from './Payoff'
import { PredictPanel } from './PredictPanel'
import { ResultCard } from './ResultCard'
import { ScenePlayer } from './ScenePlayer'
import { TimeDial } from './TimeDial'
import { Tutorial } from './Tutorial'
import { exploreHref, notebookHref, studentHref } from '../router'
import { missionVisualAdapterFor } from './MissionVisual'

interface Props {
  mission: Mission
  profileId: string
  state: MissionState
  dispatch: Dispatch<MissionAction>
  damaged: boolean
  hintsEnabled: boolean
  bench: BenchState
  dispatchBench: Dispatch<BenchAction>
  pair: [MetalId, MetalId] | null
  locked: BenchState | null
  reset: ReactNode
  onEndTutorial: (type: 'next' | 'skipTutorial') => void
  onResetExperiment: () => void
  onFallbackRestart: () => void
  reopened: boolean
}

/** Presents one saved mission state. The hook/save owner stays in MissionScreen. */
export function MissionStepView({
  mission,
  profileId,
  state,
  dispatch,
  damaged,
  hintsEnabled,
  bench,
  dispatchBench,
  pair,
  locked,
  reset,
  onEndTutorial,
  onResetExperiment,
  onFallbackRestart,
  reopened,
}: Props) {
  const reducedMotion = useReducedMotion()
  const dropBtn = useRef<HTMLButtonElement>(null)
  const [diveFrom, setDiveFrom] = useState<DOMRect | null>(null)
  const [turnFirst, setTurnFirst] = useState(false)
  const [failureCardDone, setFailureCardDone] = useState(false)
  const [tutorialDial, setTutorialDial] = useState(0)
  const [reached, setReached] = useState<TutorialStep>('place')
  const coachStep = furthest(reached, tutorialStep(bench, tutorialDial > 0))

  useEffect(() => setReached(coachStep), [coachStep])
  useEffect(() => {
    if (state.step !== 'outcome') setFailureCardDone(false)
  }, [state.step])

  const visualAdapter = missionVisualAdapterFor(mission.structure)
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
        onPlayAgain={onResetExperiment}
        notebookHref={notebookHref(mission.id, profileId)}
        visualAdapter={visualAdapter}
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
          onChange={(fix: FixSelection) => dispatch({ type: 'setFix', fix })}
          onRun={() => dispatch({ type: 'runFix' })}
          visualAdapter={visualAdapter}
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
          visualAdapter={visualAdapter}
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
        <Tutorial
          step={coachStep}
          onSkip={() => onEndTutorial('skipTutorial')}
          onFinish={() => onEndTutorial('next')}
        />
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
          <PredictPanel key={pair.join('-')} pair={pair} prediction={state.prediction} grade={state.predictionGrade} onLock={(metal) => dispatch({ type: 'predict', metal })} />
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
          sky={<Sky dial={dialForDays(state.dialYears * DAYS_PER_YEAR)} reducedMotion={reducedMotion} />}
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

  return <MissionFallback onRestart={onFallbackRestart} />
}

function MissionFallback({ onRestart }: { onRestart: () => void }) {
  useEffect(onRestart, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main>
      <h1 tabIndex={-1}>{strings.mission.loading}</h1>
    </main>
  )
}
