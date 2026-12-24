// The shared experiment lab frame: objective, stage navigation, prediction,
// apparatus/inventory controls, the bench (the chosen 2D/3D adapters where
// the definition is the galvanic bench, a generic schematic otherwise),
// observations with simulated-time controls, the evidence notebook, hints,
// undo/reset, and explanation/assessment — all driven by the pure session
// domain in src/sim/experiment.ts. This file contains no chemistry: every
// reading, grade and rule comes from the domain and the typed definition.
//
// Every physical action is an HTML control (radios, checkboxes, buttons,
// inputs) with a visible label; the bench drawings are decoration whose
// states are all also present as text. Invalid advances never silently
// no-op from the learner's point of view: the frame says why, using the
// domain's own apparatus-status problems. Completion comes only from the
// domain (trial evidence + explanations), never from clicking through.
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { FruitCellDiagram } from './FruitCellDiagram'
import { CorrosionCellDiagram } from './CorrosionCellDiagram'
import { strings } from '../../content/strings'
import type { Experiment } from '../../content/experiments'
import type { ApparatusVariableDef, EnvironmentKind, ExperimentDefinition, MetalId, ObservationChannelDef } from '../../content/types'
import { saveExperimentSession } from '../../data/experimentSessions'
import {
  apparatusStatus,
  completionSummary,
  experimentReducer,
  type ApparatusValue,
  type ExperimentAction,
  type ExperimentPhase,
  type ExperimentSessionState,
  type Observation,
  type ObservationCertainty,
} from '../../sim/experiment'
import {
  evaluateCompletion,
  explanationOpen,
  hiddenGuideChannels,
  lookAt,
  missedLookNote,
  noteBeforeExampleChannel,
  pendingLookNote,
  type RequirementResult,
} from '../../sim/completion'
import { challengeHref, parseExperimentProfileId } from '../../app/router'
import { Bench2D } from '../labbench/Bench2D'
import { BENCH_RENDERERS, SETUP_CONTROLS } from './benchRegistry'
import { TIME_FREE_EXPERIMENTS, setupOffersSimulatedTime, setupPanelOffers } from './benchContract'
import { investigationFor } from '../../content/investigations'
import { careerForExperiment, careerLinkForExperiment } from '../../content/careers'
import { characters } from '../../content/characters'
import { CareerCard } from './CareerCard'
import { dismissCareer, isCareerDismissed } from '../careerDismiss'
import {
  QUALITY_SETTINGS,
  highPermitted,
  loadTier,
  presentationFor,
  saveTier,
  type FallbackReason,
  type QualityTier,
} from '../render/quality'
import { QualitySettings } from '../render/QualitySettings'
import type { LabBenchStats } from '../labbench/labbenchScene'
import { galvanicBenchFor, galvanicReading } from './benchMapping'
import { SIM_TIME_STEPS, formatReadingValue, formatSimulatedMinutes, observationValueText } from './format'
import { acmeScenarios, compareText } from '../../content/exp1Compare'
import { FourCupLab, compareStripText, initialCompare, loadCompare, storeCompare, type CompareState } from './FourCupLab'
import { BreakAcme } from './BreakAcme'
import { saveComparison as comparisonEvidence, type CompareNotes, type CompareRevealed } from './compareModel'
import type { SteelWoolMedium } from './steelWoolView'
import { AmaPanel } from '../ama/AmaPanel'
import { amaForCompare, amaForLab, amaLabContextKey } from '../../app/ama/amaRules'
import '../labbench/labbench.css'
import './labframe.css'

const Bench3D = lazy(() => import('../labbench/Bench3D').then((m) => ({ default: m.Bench3D })))

const t = strings.lab

const STAGES: { key: string; label: string; phase: ExperimentPhase }[] = [
  { key: 'setup', label: t.stages.setup, phase: 'setup' },
  { key: 'predict', label: t.stages.predict, phase: 'predict' },
  { key: 'run', label: t.stages.run, phase: 'run' },
  { key: 'explain', label: t.stages.explain, phase: 'explain' },
  { key: 'complete', label: t.stages.complete, phase: 'complete' },
]
const stageIndexOf = (phase: ExperimentPhase): number =>
  phase === 'setup' ? 0 : phase === 'predict' ? 1 : phase === 'run' || phase === 'observe' ? 2 : phase === 'explain' ? 3 : 4

/** One-shot WebGL2 probe; the context is released immediately after testing. */
function probeWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/** Display label for a chosen apparatus value. Presentation only. */
function valueLabel(varDef: ApparatusVariableDef, value: ApparatusValue): string {
  if (varDef.kind === 'metal') return strings.bench.metals[value as MetalId] ?? String(value)
  if (varDef.kind === 'environment') return (t.env as Record<string, string>)[value as EnvironmentKind] ?? String(value)
  if (varDef.kind === 'temperature') return `${value} ${varDef.unit ?? ''}`.trim()
  if (varDef.kind === 'boolean') return value === true ? varDef.label : ''
  const known = (t.options as Record<string, string>)[String(value)]
  if (known) return known
  const words = String(value).replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Display text for an observation value: metal ids read as metal names, numbers trimmed. */
function evidenceValueText(o: Observation): string {
  if (o.status !== 'reading') return t.unavailable[o.reason]
  return o.value === null
    ? t.qualitativeNote
    : `${observationValueText(o.value)}${o.range ? ` (${t.rangeText(formatReadingValue(o.range[0]), formatReadingValue(o.range[1]))})` : ''}`
}


interface FrameApi {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
  say: (text: string) => void
}

export function LabFrame({
  exp,
  def,
  profileId,
  initial,
  damaged,
}: {
  exp: Experiment
  def: ExperimentDefinition
  profileId: string
  initial: ExperimentSessionState
  damaged: boolean
}) {
  const [state, setState] = useState(initial)
  const [past, setPast] = useState<ExperimentSessionState[]>([])
  const [feedback, setFeedback] = useState('')
  const [view, setView] = useState<'bench' | 'notebook'>('bench')
  // Wide screens: the evidence drawer starts closed while there is nothing in
  // it, so the bench is unobstructed; a resumed attempt with evidence opens it.
  const [drawerOpen, setDrawerOpen] = useState(() => initial.checkpoints.length > 0)
  const [confirmKind, setConfirmKind] = useState<'reset' | 'retry' | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const frameId = useId().replace(/:/g, '')
  const briefing = investigationFor(def.experimentId)?.briefing
  const sayFrame = useRef<number | null>(null)

  // A status line only speaks when its text changes, so clear then set next frame.
  const say = (text: string) => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setFeedback('')
    sayFrame.current = requestAnimationFrame(() => setFeedback(text))
  }
  useEffect(
    () => () => {
      if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    },
    [],
  )

  // Resume state is saved on every change (the domain checkpoint, validated on load).
  useEffect(() => {
    void saveExperimentSession(profileId, state).catch(() => say(t.saveFailed))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, profileId])

  // Announce meaningful meter changes (a reading appearing, its sign/value, or
  // why there is none) once per frozen trial result. The bench drawings are
  // decoration; the announcement is how the change reaches everyone.
  const announcedMeter = useRef('')
  useEffect(() => {
    const pd = state.observations?.find((o) => o.channelId === 'potential-difference')
    if (!pd) return
    const signature = `${state.experimentId}:${state.attempt}:${pd.status}:${pd.status === 'reading' ? String(pd.value) : pd.reason}`
    if (announcedMeter.current === signature) return
    announcedMeter.current = signature
    if (pd.status === 'reading' && typeof pd.value === 'number') {
      say(t.meterAnnounceReading(`${pd.value > 0 ? '+' : ''}${formatReadingValue(pd.value)}`))
    } else if (pd.status === 'unavailable') {
      say(t.meterAnnounceNone(t.unavailable[pd.reason]))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.observations, state.attempt, state.experimentId])

  const dispatch = (action: ExperimentAction): boolean => {
    const next = experimentReducer(state, action, def)
    if (next === state) return false
    setPast((p) => [...p.slice(-49), state])
    setState(next)
    return true
  }
  const api: FrameApi = { def, state, dispatch, say }

  // Exp1: the four-cup comparison replaces set up → run; saving it applies one
  // ordinary trial per cup, as a single undo step.
  const isExp1 = def.experimentId === 'corrosion-exposure'
  const [compare, setCompare] = useState<CompareState>(() => (isExp1 ? loadCompare(profileId, def.looks?.length ?? 0) : initialCompare))
  useEffect(() => {
    if (isExp1) storeCompare(profileId, compare)
  }, [isExp1, profileId, compare])
  const [oneCup, setOneCup] = useState(false)
  const [activity, setActivity] = useState<'compare' | 'acme'>('compare')
  const [acmeWon, setAcmeWon] = useState<string[]>([])
  const comparing = isExp1 && state.phase === 'setup' && !oneCup
  const showAcme = isExp1 && activity === 'acme' && state.explainDone
  const shownPhase: ExperimentPhase = comparing && compare.step !== 'mix' ? (compare.step === 'predict' ? 'predict' : 'run') : state.phase
  // Switching activity starts a new context: the last message belonged to the other one.
  const switchActivity = (next: 'compare' | 'acme') => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setFeedback('')
    setActivity(next)
  }
  // The strip's "do now" line and the bench read the same comparison state.
  // Any change on the bench clears the last one-off message, so the strip
  // never repeats a count or a warning the bench has moved past.
  const changeCompare = (next: CompareState) => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setFeedback('')
    setCompare(next)
  }
  // Undoing a save brings back the comparison as it was, notes included.
  const savedFrom = useRef<{ state: ExperimentSessionState; compare: CompareState } | null>(null)
  const saveComparison = (media: SteelWoolMedium[], choiceId: string, notes: CompareNotes, lastMinutes: number, revealed: CompareRevealed) => {
    // Saved whole or not at all: an unfinished or repeated comparison records nothing.
    const next = comparisonEvidence(def, state, media, choiceId, notes, lastMinutes, revealed)
    if (!next) return say(compareText.notSaved)
    setPast((p) => [...p.slice(-49), state])
    setState(next)
    savedFrom.current = { state, compare }
    setCompare(initialCompare)
    setDrawerOpen(true)
    say(compareText.saved)
  }

  const undo = () => {
    const prev = past[past.length - 1]
    if (!prev) return
    setPast(past.slice(0, -1))
    setState(prev)
    if (savedFrom.current?.state === prev) setCompare(savedFrom.current.compare)
    setFeedback('')
  }
  const openConfirm = (kind: 'reset' | 'retry', trigger: HTMLElement) => {
    triggerRef.current = trigger
    setConfirmKind(kind)
  }
  const closeConfirm = () => {
    setConfirmKind(null)
    triggerRef.current?.focus()
  }
  const confirmAction = () => {
    if (confirmKind === 'reset') dispatch({ type: 'restart' })
    else if (confirmKind === 'retry') dispatch({ type: 'retry' })
    setCompare(initialCompare)
    setActivity('compare')
    setConfirmKind(null)
    setPast([])
    triggerRef.current?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey)) return
    // Text fields keep their own undo.
    if ((e.target as HTMLElement).closest('input, textarea, select')) return
    e.preventDefault()
    undo()
  }

  // A16: Ama speaks only when asked. The ladder restarts at hint 1 whenever
  // the learner's situation changes (stage, attempt, question).
  const amaButtonRef = useRef<HTMLButtonElement>(null)
  const [ama, setAma] = useState<{ key: string; level: number } | null>(null)
  const amaKey = comparing ? `compare:${compare.step}:${state.attempt}` : amaLabContextKey(state)
  const amaLevel = ama === null ? 0 : ama.key === amaKey ? ama.level : 1
  const amaLine = amaLevel === 0 ? null : comparing ? amaForCompare(compare.step, amaLevel) : amaForLab(def, state, amaLevel)

  return (
    <main
      className={`labframe${view === 'notebook' ? ' labframe-show-notebook' : ''}${drawerOpen ? '' : ' labframe-drawer-closed'}`}
      onKeyDown={onKeyDown}
    >
      <div className="labframe-hud">
        <header className="labframe-objective">
          <p className="labframe-kicker">{t.objective}</p>
          <h1>
            Experiment {exp.number}: {exp.title}
          </h1>
          <p className="labframe-question">{exp.question}</p>
          <p className="labframe-town">{exp.townLink}</p>
          {damaged && <p className="labframe-damaged" role="status">{t.damaged}</p>}
          <div className="labframe-toolbar">
            <button type="button" className="labframe-tool" onClick={undo} disabled={past.length === 0 || undefined}>
              {t.undo}
            </button>
            <button
              type="button"
              className="labframe-tool"
              ref={amaButtonRef}
              aria-expanded={amaLine !== null}
              onClick={() => setAma(amaLine ? null : { key: amaKey, level: 1 })}
            >
              {strings.ama.ask}
            </button>
            <button
              type="button"
              className="labframe-tool"
              onClick={(e) => openConfirm('reset', e.currentTarget)}
            >
              {t.reset}
            </button>
          </div>
        </header>

        <StageNav api={api} phase={shownPhase} comparing={comparing} />
      </div>
      {briefing && state.phase === 'setup' && state.checkpoints.length === 0 && !(comparing && compare.step !== 'mix') && (
        <aside className="labframe-briefing" aria-labelledby={`${frameId}-briefing`}>
          <h2 id={`${frameId}-briefing`}>{t.briefingTitle}</h2>
          <p>{briefing}</p>
        </aside>
      )}
      {amaLine && (
        <AmaPanel
          line={amaLine}
          onMore={() => setAma({ key: amaKey, level: amaLine.level + 1 })}
          onClose={() => setAma(null)}
          returnFocusRef={amaButtonRef}
        />
      )}
      {/* Objective strip: what to do now, then the latest response to the learner's action. */}
      <div className="labframe-objective-strip">
        <p className="labframe-stage-hint">{comparing && !showAcme ? compareStripText(def, compare) : t.stageHint[shownPhase]}</p>
        <p className="labframe-feedback" role="status">
          {feedback}
        </p>
      </div>

      <div className="labframe-tabs" role="group" aria-label={t.tablistLabel}>
        <button type="button" className="labframe-tab" aria-pressed={view === 'bench'} onClick={() => setView('bench')}>
          {t.tabs.bench}
        </button>
        <button type="button" className="labframe-tab" aria-pressed={view === 'notebook'} onClick={() => setView('notebook')}>
          {t.tabs.notebook}
        </button>
      </div>

      {/* Notebook before the stage in the DOM (visual order is set in CSS):
          sequential Tab order must reach the stage controls, never trap in the panel. */}
      {/* Wide screens only: open or close the evidence drawer beside the bench. */}
      <div className="labframe-drawer-bar">
        <button
          type="button"
          className="labframe-drawer-toggle"
          aria-expanded={drawerOpen}
          aria-controls={`${frameId}-evidence`}
          onClick={() => setDrawerOpen((o) => !o)}
        >
          {drawerOpen ? t.drawerHide : t.drawerShow(state.checkpoints.length)}
        </button>
      </div>

      <div className="labframe-body">
        <aside id={`${frameId}-evidence`} className="labframe-notebook" aria-label={t.notebookTitle} tabIndex={0}>
          <h2 className="labframe-notebook-title">{t.notebookTitle}</h2>
          <NotebookPanel def={def} state={state} />
        </aside>
        <div className="labframe-stage">
          {isExp1 && (
            <div className="exp1-activities" role="group" aria-label={compareText.activities}>
              <button type="button" className="labframe-step" aria-pressed={!showAcme} onClick={() => switchActivity('compare')}>
                {compareText.compareTab}
              </button>
              <button
                type="button"
                className="labframe-step"
                aria-pressed={showAcme}
                aria-disabled={!state.explainDone || undefined}
                onClick={() => (state.explainDone ? switchActivity('acme') : say(compareText.acmeLocked))}
              >
                {compareText.acmeTab(acmeWon.length, acmeScenarios.length)}
              </button>
              {/* Only before anything is predicted or shown on the four-cup bench: switching
                  later would let a learner predict on the one-cup bench after seeing results. */}
              {state.phase === 'setup' && !showAcme && (oneCup || compare.step === 'mix') && (
                <button type="button" className="labframe-clear exp1-mode" onClick={() => setOneCup((o) => !o)}>
                  {oneCup ? compareText.four : compareText.single}
                </button>
              )}
            </div>
          )}
          {showAcme ? (
            <BreakAcme won={acmeWon} onWin={(id) => setAcmeWon((w) => (w.includes(id) ? w : [...w, id]))} />
          ) : comparing ? (
            <FourCupLab def={def} value={compare} onChange={changeCompare} onSave={saveComparison} say={say} />
          ) : (
            <>
              <BenchStage api={api} />
              <StagePanel api={api} onRetry={(el) => openConfirm('retry', el)} />
            </>
          )}
          <AboutInvestigation def={def} />
        </div>
      </div>

      {confirmKind !== null && (
        <ConfirmDialog
          kind={confirmKind}
          onConfirm={confirmAction}
          onCancel={closeConfirm}
        />
      )}
    </main>
  )
}

/** Human labels for apparatus-status problem codes (`missing:metalA` → the variable's label). */
function problemLabels(def: ExperimentDefinition, problems: string[]): string {
  return problems
    .map((code) => {
      const id = code.split(':')[1] ?? code
      return def.variables.find((v) => v.id === id)?.label ?? id
    })
    .join(', ')
}

function StageNav({ api, phase, comparing }: { api: FrameApi; phase: ExperimentPhase; comparing: boolean }) {
  const { def, state, say } = api
  const current = stageIndexOf(phase)
  const onPick = (idx: number) => {
    if (idx === current) return
    if (idx < current) {
      say(t.stageDoneNote)
      return
    }
    if (comparing) {
      say(compareText.finishHere)
    } else if (state.phase === 'setup') {
      say(t.stillNeeded(problemLabels(def, apparatusStatus(def, state.apparatus).problems)))
    } else if (state.phase === 'predict') {
      say(t.predictFirst)
    } else {
      say(t.stageLockedGeneric)
    }
  }
  // On narrow screens the track scrolls sideways: keep the current stage in view
  // (horizontal only, so the page itself never jumps).
  const trackRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const track = trackRef.current
    const el = track?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!track || !el) return
    const left = el.offsetLeft - track.offsetLeft
    if (left < track.scrollLeft || left + el.offsetWidth > track.scrollLeft + track.clientWidth) {
      track.scrollLeft = Math.max(0, left - 8)
    }
  }, [current])
  return (
    <nav aria-label={t.stageNavLabel}>
      <ol className="labframe-stages" ref={trackRef}>
        {STAGES.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              className={`labframe-stage-btn${i === current ? ' is-current' : ''}${i < current ? ' is-done' : ''}${i > current ? ' is-locked' : ''}`}
              aria-current={i === current ? 'step' : undefined}
              onClick={() => onPick(i)}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function StagePanel({ api, onRetry }: { api: FrameApi; onRetry: (el: HTMLElement) => void }) {
  const { state } = api
  switch (state.phase) {
    case 'setup':
      return <SetupPanel api={api} />
    case 'predict':
      return <PredictPanel api={api} />
    case 'run':
    case 'observe':
      return <ObservePanel api={api} />
    case 'explain':
      return <ExplainPanel api={api} />
    case 'complete':
      return <CompletePanel api={api} onRetry={onRetry} />
  }
}

/**
 * Exp1 15–20 minutes (rules version 2): what the trial still needs before it
 * may move on or explain, in words, or null when nothing is owed.
 */
function owedNoteMessage(def: ExperimentDefinition, state: ExperimentSessionState): string | null {
  const owed = pendingLookNote(def, state)
  if (owed) return state.simulatedMinutes < owed.minutes ? t.lookMoveFirst(owed.label) : t.lookNoteOwed(owed.label)
  const missed = missedLookNote(def, state)
  return missed ? t.lookNoteMissed(missed.label) : null
}

/** Advances one legal domain transition, or says why advancing is not yet possible. */
function advance(api: FrameApi): void {
  const { def, state, dispatch, say } = api
  const was = state.phase
  if (dispatch({ type: 'next' })) {
    if (was === 'predict') say(t.trialRun)
    return
  }
  if (state.phase === 'setup') {
    const problems = apparatusStatus(def, state.apparatus).problems
    say(problems.length ? t.stillNeeded(problemLabels(def, problems)) : t.stageHint.setup)
  } else if (state.phase === 'predict') {
    say(t.predictFirst)
  } else {
    // Exp1 15–20 minutes: the note (and its reveal) comes before moving on or explaining.
    const why = owedNoteMessage(def, state)
    if (why) say(why)
  }
}

function SetupPanel({ api }: { api: FrameApi }) {
  const { def, state } = api
  const uid = useId().replace(/:/g, '')
  const problems = apparatusStatus(def, state.apparatus).problems
  return (
    <section className="labframe-panel" aria-labelledby={`${uid}-setup`}>
      <h2 id={`${uid}-setup`}>{t.apparatusTitle}</h2>
      <p className="labframe-panel-hint">{t.apparatusHint}</p>
      {problems.length > 0 && <p className="labframe-needed">{t.stillNeeded(problemLabels(def, problems))}</p>}
      {def.variables
        .filter((v) => setupPanelOffers(def.experimentId, v.id))
        .map((v) => {
        const applicable = v.requires === undefined || state.apparatus[v.requires.varId] === v.requires.equals
        const reqLabel = v.requires ? def.variables.find((x) => x.id === v.requires!.varId)?.label ?? v.requires.varId : ''
        return (
          <fieldset key={v.id} className="labframe-var">
            <legend>{v.label}</legend>
            {!applicable && <p className="labframe-var-note">{t.appliesWhen(v.label, reqLabel)}</p>}
            <VariableControl api={api} varDef={v} uid={uid} disabled={!applicable} />
          </fieldset>
        )
      })}
      {/* Exp5/6 set time on their bench, Exp1 through its look checkpoints, and
          Exp3 readings never depend on time (benchContract.setupOffersSimulatedTime). */}
      {setupOffersSimulatedTime(def) && <SimulatedTimeControls api={api} />}
      <p>
        <button type="button" className="labframe-primary" onClick={() => advance(api)}>
          {t.nextSetup}
        </button>
      </p>
    </section>
  )
}

function VariableControl({ api, varDef, uid, disabled }: { api: FrameApi; varDef: ApparatusVariableDef; uid: string; disabled?: boolean }) {
  const { state, dispatch } = api
  const value = state.apparatus[varDef.id]
  if (varDef.kind === 'boolean') {
    return (
      <label className="labframe-check">
        <input
          type="checkbox"
          name={`${uid}-${varDef.id}`}
          checked={value === true}
          disabled={disabled || undefined}
          onChange={(e) => dispatch({ type: 'setVariable', id: varDef.id, value: e.target.checked })}
        />{' '}
        {varDef.label}
      </label>
    )
  }
  if (varDef.kind === 'temperature') {
    return <TemperatureInput api={api} varDef={varDef} uid={uid} disabled={disabled} />
  }
  const options = varDef.options ?? []
  return (
    <div className="labframe-options">
      {options.map((opt) => (
        <label key={opt} className="labframe-option">
          <input
            type="radio"
            name={`${uid}-${varDef.id}`}
            value={opt}
            checked={value === opt}
            disabled={disabled || undefined}
            onChange={() => dispatch({ type: 'setVariable', id: varDef.id, value: opt })}
          />{' '}
          {valueLabel(varDef, opt)}
        </label>
      ))}
      {value !== undefined && (
        <button
          type="button"
          className="labframe-clear"
          onClick={() => dispatch({ type: 'setVariable', id: varDef.id, value: null })}
        >
          {t.clearChoice}
        </button>
      )}
    </div>
  )
}

function TemperatureInput({ api, varDef, uid, disabled }: { api: FrameApi; varDef: ApparatusVariableDef; uid: string; disabled?: boolean }) {
  const { state, dispatch } = api
  const committed = typeof state.apparatus[varDef.id] === 'number' ? (state.apparatus[varDef.id] as number) : null
  const [text, setText] = useState(committed === null ? '' : String(committed))
  const [error, setError] = useState('')
  const lastSent = useRef<number | null>(committed)
  // Undo/reset/load changes the committed value behind our back: adopt it.
  useEffect(() => {
    if (committed !== lastSent.current) {
      lastSent.current = committed
      setText(committed === null ? '' : String(committed))
      setError('')
    }
  }, [committed])
  const min = varDef.min ?? -Infinity
  const max = varDef.max ?? Infinity
  const onChange = (raw: string) => {
    setText(raw)
    if (raw.trim() === '') {
      lastSent.current = null
      setError('')
      dispatch({ type: 'setVariable', id: varDef.id, value: null })
      return
    }
    const n = Number(raw)
    if (!Number.isFinite(n) || n < min || n > max) {
      setError(t.temperatureInvalid(varDef.min ?? 0, varDef.max ?? 0, varDef.unit ?? ''))
      return
    }
    setError('')
    lastSent.current = n
    dispatch({ type: 'setVariable', id: varDef.id, value: n })
  }
  return (
    <div className="labframe-temp">
      <label>
        {varDef.label}{' '}
        <input
          id={`${uid}-${varDef.id}`}
          type="number"
          disabled={disabled || undefined}
          inputMode="decimal"
          min={varDef.min}
          max={varDef.max}
          step="any"
          value={text}
          onChange={(e) => onChange(e.target.value)}
        />{' '}
        {varDef.unit ?? ''}
      </label>
      {error && (
        <span className="labframe-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

function SimulatedTimeControls({ api }: { api: FrameApi }) {
  const { state, dispatch } = api
  return (
    <fieldset className="labframe-var labframe-simtime">
      <legend>{t.simTimeTitle}</legend>
      <p className="labframe-var-note">{t.simTimeNote}</p>
      <p className="labframe-simtime-now">{t.simTimeSet(formatSimulatedMinutes(state.simulatedMinutes))}</p>
      <div className="labframe-options">
        {SIM_TIME_STEPS.map((s) => (
          <button
            key={s.label}
            type="button"
            className="labframe-step"
            onClick={() => dispatch({ type: 'setSimulatedMinutes', minutes: state.simulatedMinutes + s.minutes })}
          >
            {t.simTimeAdd(t.simTimeSteps[s.label])}
          </button>
        ))}
        <button
          type="button"
          className="labframe-step"
          disabled={state.simulatedMinutes === 0 || undefined}
          onClick={() => dispatch({ type: 'setSimulatedMinutes', minutes: 0 })}
        >
          {t.simTimeReset}
        </button>
      </div>
    </fieldset>
  )
}

function PredictPanel({ api }: { api: FrameApi }) {
  const { def, state, dispatch } = api
  const uid = useId().replace(/:/g, '')
  return (
    <section className="labframe-panel" aria-labelledby={`${uid}-predict`}>
      <h2 id={`${uid}-predict`}>{t.predictTitle}</h2>
      <p className="labframe-panel-hint">{t.predictNote}</p>
      <fieldset className="labframe-var">
        <legend>{def.prediction.prompt}</legend>
        <div className="labframe-options">
          {def.prediction.choices.map((c) => (
            <label key={c.id} className="labframe-option">
              <input
                type="radio"
                name={`${uid}-prediction`}
                value={c.id}
                checked={state.prediction?.choiceId === c.id}
                onChange={() => dispatch({ type: 'predict', choiceId: c.id })}
              />{' '}
              {c.text}
            </label>
          ))}
        </div>
      </fieldset>
      <p>
        <button type="button" className="labframe-primary" onClick={() => advance(api)}>
          {t.runTrial}
        </button>
      </p>
    </section>
  )
}

function ObservePanel({ api }: { api: FrameApi }) {
  const { def, state, dispatch, say } = api
  const uid = useId().replace(/:/g, '')
  const currentLook = lookAt(def, state.simulatedMinutes)
  // A checkpoint note channel only takes notes at its own look.
  const learnerChannels = def.channels.filter(
    (c) => c.derivation === 'learner-recorded' && (c.lookId === undefined || c.lookId === currentLook?.id),
  )
  const learnerNotes = state.learnerObservations
  // Exp1 15–20 minutes (rules version 2): the guide example waits for this trial's own note. Empty for other labs.
  const hidden = hiddenGuideChannels(def, state, state.attempt)
  const evaluation = evaluateCompletion(def, state)
  const canExplain = explanationOpen(def, state)
  const nextCondition = () => {
    if (dispatch({ type: 'retry' })) say(t.stageHint.setup)
  }
  return (
    <section className="labframe-panel" aria-labelledby={`${uid}-observe`}>
      <h2 id={`${uid}-observe`}>{t.observationsTitle}</h2>
      {def.looks && <LookStepper api={api} />}
      {state.observations === null || state.observations.length === 0 ? (
        <p>{t.observationsEmpty}</p>
      ) : (
        <>
          <p className="labframe-trial-label">{t.evidenceTrialLabel(state.attempt)}</p>
          <table className="labframe-table">
            <caption>{t.evidenceCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.evidenceChannel}</th>
                <th scope="col">{t.evidenceStatus}</th>
                <th scope="col">{t.evidenceUnit}</th>
                <th scope="col">{t.evidenceSource}</th>
              </tr>
            </thead>
            <tbody>
              {state.observations.map((o) => {
                const label = def.channels.find((c) => c.id === o.channelId)?.label ?? o.channelId
                const held = o.status === 'reading' && hidden.has(o.channelId)
                const isReading = o.status === 'reading' && !held
                const valueText = held ? t.steelNoteFirst : evidenceValueText(o)
                return (
                  <tr key={o.channelId} data-guide={held ? 'hidden' : undefined}>
                    <th scope="row">{label}</th>
                    <td>{valueText}</td>
                    <td>{isReading ? o.unit : '—'}</td>
                    <td>{isReading ? o.provenance.source : held ? '—' : t.readingFrom}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
      <div className="labframe-compare">
        <h3>{t.compareTitle}</h3>
        {learnerNotes.length === 0 ? (
          <p>{t.compareEmpty}</p>
        ) : (
          <table className="labframe-table">
            <thead>
              <tr>
                <th scope="col">{t.evidenceChannel}</th>
                <th scope="col">{t.compareAttempt}</th>
                <th scope="col">{t.compareNote}</th>
              </tr>
            </thead>
            <tbody>
              {learnerNotes.map((o, i) => {
                const label = def.channels.find((c) => c.id === o.channelId)?.label ?? o.channelId
                const note =
                  `${learnerNoteText(o)}${o.value !== null ? ` — ${formatReadingValue(o.value)}${o.unit !== '—' ? ` ${o.unit}` : ''}` : ''}` +
                  (o.attempt === state.attempt ? ` (${t.compareCurrent})` : '')
                return (
                  <tr key={i}>
                    <th scope="row">{label}</th>
                    <td>{t.attemptLabel(o.attempt)}</td>
                    <td>{note}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {learnerChannels.map((ch) => (
        ch.lookId !== undefined && noteBeforeExampleChannel(def, ch.lookId) === ch.id ? (
          <NoteBeforeGuide key={ch.id} api={api} channel={ch} uid={uid} />
        ) : (
          <LearnerRecorder key={ch.id} api={api} channel={ch} uid={uid} />
        )
      ))}
      <RequirementsList def={def} missing={evaluation.missing} explanationPassed={evaluation.explanationPassed} />
      <div className="labframe-reflection">
        <label htmlFor={`${uid}-reflection`}>{t.reflectionLabel}</label>
        <p className="labframe-note">{t.reflectionNote}</p>
        <textarea
          id={`${uid}-reflection`}
          rows={4}
          maxLength={1000}
          placeholder={t.reflectionPlaceholder}
          value={state.reflection}
          onChange={(e) => dispatch({ type: 'setReflection', text: e.target.value })}
        />
      </div>
      <p className="labframe-actions">
        {state.phase === 'run' ? (
          <button type="button" className="labframe-primary" onClick={() => advance(api)}>
            {t.nextObserve}
          </button>
        ) : !state.explainDone ? (
          canExplain ? (
            <button type="button" className="labframe-primary" onClick={() => advance(api)}>
              {t.nextExplain}
            </button>
          ) : (
            <span className="labframe-note" data-testid="explain-locked">
              {owedNoteMessage(def, state) ?? t.explainAfterAll}
            </span>
          )
        ) : evaluation.complete ? (
          <button type="button" className="labframe-primary" onClick={() => advance(api)}>
            {t.finishInvestigation}
          </button>
        ) : null}
        {state.phase === 'observe' && !(state.explainDone && evaluation.complete) && (
          <button
            type="button"
            className={state.explainDone || !canExplain ? 'labframe-primary' : 'labframe-tool'}
            onClick={nextCondition}
          >
            {evaluation.missing.length > 0 ? t.nextCondition : t.anotherTrial}
          </button>
        )}
      </p>
    </section>
  )
}

/** A learner note as text: its words, plus how sure the learner said they were. */
function learnerNoteText(o: ExperimentSessionState['learnerObservations'][number]): string {
  const sure = o.certainty ? t.certaintyShort[o.certainty] : ''
  if (o.text === '') return sure
  return sure ? `${o.text} (${sure})` : o.text
}

/** The guide's observation checkpoints for this trial; the clock only moves forward. */
function LookStepper({ api }: { api: FrameApi }) {
  const { def, state, dispatch, say } = api
  const looks = def.looks ?? []
  const current = lookAt(def, state.simulatedMinutes)
  const nextLook = looks.find((l) => l.minutes > state.simulatedMinutes)
  // Exp1 15–20 minutes: the clock cannot pass a look whose note is still owed.
  const owed = pendingLookNote(def, state)
  const blocked = owed !== undefined && nextLook !== undefined && nextLook.minutes > (owed.maxMinutes ?? owed.minutes)
  return (
    <div className="labframe-looks">
      <h3>{t.lookTitle}</h3>
      <ol className="labframe-look-list">
        {looks.map((l) => (
          <li
            key={l.id}
            aria-current={current?.id === l.id ? 'step' : undefined}
            className={current?.id === l.id ? 'is-current' : l.minutes < state.simulatedMinutes ? 'is-done' : undefined}
          >
            {l.label}
          </li>
        ))}
      </ol>
      {current && <p className="labframe-look-now">{t.lookNow(current.label)}</p>}
      {current?.noReference && (
        <p className="labframe-look-noref" role="note">
          {t.lookNoReference}
        </p>
      )}
      {nextLook ? (
        <button
          type="button"
          className="labframe-step"
          aria-disabled={blocked || undefined}
          onClick={() => {
            if (dispatch({ type: 'advanceTime', minutes: nextLook.minutes })) say(t.lookNow(nextLook.label))
            else if (owed) say(owedNoteMessage(def, state) ?? t.lookNoteOwed(owed.label))
          }}
        >
          {t.lookAdvance(nextLook.label)}
        </button>
      ) : (
        <p className="labframe-var-note">{t.lookAllDone}</p>
      )}
    </div>
  )
}

/** Which required evidence is still missing, in the learner's words. Derived from the canonical validator. */
function RequirementsList({
  def,
  missing,
  explanationPassed,
}: {
  def: ExperimentDefinition
  missing: RequirementResult[]
  explanationPassed: boolean
}) {
  const lookLabel = (id: string | undefined) => def.looks?.find((l) => l.id === id)?.label
  const describe = (r: RequirementResult): string => {
    const e = r.evidence
    if (e.kind === 'no-reading') return t.requirementNoReading
    if (e.kind === 'reading') {
      const look = lookLabel(e.lookId)
      return look ? t.requirementLook(look) : t.requirementReading
    }
    const channel = def.channels.find((c) => c.id === e.channelId)
    const look = lookLabel(channel?.lookId)
    return look ? `${t.requirementNote} (${look})` : t.requirementNote
  }
  const byCondition = new Map<string, { label: string; parts: string[] }>()
  for (const r of missing) {
    const entry = byCondition.get(r.conditionId) ?? { label: r.conditionLabel, parts: [] }
    entry.parts.push(describe(r))
    byCondition.set(r.conditionId, entry)
  }
  return (
    <div className="labframe-requirements">
      <h3>{t.requirementsTitle}</h3>
      {byCondition.size === 0 && explanationPassed ? (
        <p>{t.requirementsAllDone}</p>
      ) : (
        <ul>
          {[...byCondition.values()].map((c) => (
            <li key={c.label}>
              <strong>{c.label}</strong>: {c.parts.join('; ')}
            </li>
          ))}
          {!explanationPassed && <li>{t.requirementsExplain}</li>}
        </ul>
      )}
    </div>
  )
}

/**
 * Exp1's 15–20-minute note (rules version 2): the learner writes what they
 * noticed, then presses "Show the guide example". That saves the note once,
 * locks it as read-only (the domain refuses a second note for this trial) and
 * shows the guide example, with focus moved to it.
 */
function NoteBeforeGuide({ api, channel, uid }: { api: FrameApi; channel: ObservationChannelDef; uid: string }) {
  const { def, state, dispatch, say } = api
  const [text, setText] = useState('')
  const [certainty, setCertainty] = useState<ObservationCertainty>('observed')
  const [error, setError] = useState('')
  const guideRef = useRef<HTMLDivElement>(null)
  const justRevealed = useRef(false)
  const saved = state.learnerObservations.find((o) => o.channelId === channel.id && o.attempt === state.attempt)
  useEffect(() => {
    if (saved && justRevealed.current) guideRef.current?.focus()
    justRevealed.current = false
  }, [saved])
  const ready = text.trim() !== '' || certainty === 'not-observed'
  // The guide words this note comes before: the readings tied to this look.
  const guideChannels = new Set(
    def.completion.conditions.flatMap((c) => c.evidence.flatMap((e) => (e.kind === 'reading' && e.lookId === channel.lookId ? [e.channelId] : []))),
  )
  const guide = (state.observations ?? []).filter((o) => o.status === 'reading' && guideChannels.has(o.channelId))
  const reveal = (e: FormEvent) => {
    e.preventDefault()
    if (!ready) {
      setError(t.lookRevealNeedsNote)
      return
    }
    setError('')
    justRevealed.current = true
    if (dispatch({ type: 'recordObservation', channelId: channel.id, text: text.trim(), value: null, certainty })) say(t.lookRevealDone)
    else justRevealed.current = false
  }
  const hintId = `${uid}-reveal-hint-${channel.id}`
  return (
    <form className="labframe-recorder" onSubmit={reveal} data-reveal={saved ? 'shown' : 'waiting'}>
      <h3>{t.lookNoteTitle(channel.label)}</h3>
      <label>
        {channel.label} — {t.recordTextLabel}{' '}
        <input
          id={`${uid}-obs-${channel.id}`}
          type="text"
          value={saved ? (saved.text !== '' ? saved.text : learnerNoteText(saved)) : text}
          readOnly={saved !== undefined}
          aria-describedby={saved ? `${uid}-locked-${channel.id}` : hintId}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
          aria-invalid={error !== '' || undefined}
        />
      </label>
      {saved ? (
        <>
          <p id={`${uid}-locked-${channel.id}`} className="labframe-locked-line">
            {t.lookRevealedLocked}
          </p>
          <div ref={guideRef} tabIndex={-1} className="labframe-guide-example" data-guide="shown">
            <p className="labframe-source">{t.lookGuideExample}</p>
            {guide.map((o) => (
              <p key={o.channelId}>{evidenceValueText(o)}</p>
            ))}
          </div>
        </>
      ) : (
        <>
          <fieldset className="labframe-certainty">
            <legend>{t.certaintyLegend}</legend>
            {(['observed', 'unsure', 'not-observed'] as const).map((c) => (
              <label key={c} className="labframe-option">
                <input
                  type="radio"
                  name={`${uid}-certainty-${channel.id}`}
                  value={c}
                  checked={certainty === c}
                  onChange={() => {
                    setCertainty(c)
                    setError('')
                  }}
                />{' '}
                {t.certainty[c]}
              </label>
            ))}
            {certainty === 'not-observed' && <p className="labframe-var-note">{t.certaintyNoteEmpty}</p>}
          </fieldset>
          <p id={hintId} className="labframe-var-note">
            {t.lookRevealNeedsNote}
          </p>
          {error && (
            <span className="labframe-error" role="alert">
              {error}
            </span>
          )}
          <button type="submit" className="labframe-tool" aria-disabled={!ready || undefined}>
            {t.lookRevealButton}
          </button>
        </>
      )}
    </form>
  )
}

function LearnerRecorder({ api, channel, uid }: { api: FrameApi; channel: ObservationChannelDef; uid: string }) {
  const { state, dispatch, say } = api
  const [text, setText] = useState('')
  const [valueText, setValueText] = useState('')
  const [error, setError] = useState('')
  const isLook = channel.lookId !== undefined
  const [certainty, setCertainty] = useState<ObservationCertainty>('observed')
  const mine = state.learnerObservations.filter((o) => o.channelId === channel.id && o.attempt === state.attempt)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim() === '' && !(isLook && certainty === 'not-observed')) {
      setError(t.recordEmptyWarn)
      return
    }
    let value: number | null = null
    if (valueText.trim() !== '') {
      const n = Number(valueText)
      if (!Number.isFinite(n)) {
        setError(t.valueBad)
        return
      }
      value = n
    }
    setError('')
    const action: ExperimentAction = isLook
      ? { type: 'recordObservation', channelId: channel.id, text: text.trim(), value: null, certainty }
      : { type: 'recordObservation', channelId: channel.id, text: text.trim(), value }
    if (dispatch(action)) {
      setText('')
      setValueText('')
      say(isLook ? t.lookNoteDone : t.recorded)
    }
  }
  return (
    <form className="labframe-recorder" onSubmit={submit}>
      <h3>{isLook ? t.lookNoteTitle(channel.label) : t.recordTitle}</h3>
      <label>
        {channel.label} — {t.recordTextLabel}{' '}
        <input
          id={`${uid}-obs-${channel.id}`}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={error !== '' || undefined}
        />
      </label>
      {isLook ? (
        <fieldset className="labframe-certainty">
          <legend>{t.certaintyLegend}</legend>
          {(['observed', 'unsure', 'not-observed'] as const).map((c) => (
            <label key={c} className="labframe-option">
              <input
                type="radio"
                name={`${uid}-certainty-${channel.id}`}
                value={c}
                checked={certainty === c}
                onChange={() => {
                  setCertainty(c)
                  setError('')
                }}
              />{' '}
              {t.certainty[c]}
            </label>
          ))}
          {certainty === 'not-observed' && <p className="labframe-var-note">{t.certaintyNoteEmpty}</p>}
        </fieldset>
      ) : (
        <label>
          {t.recordValueLabel}
          {channel.unit !== '—' ? ` (${channel.unit})` : ''}{' '}
          <input
            id={`${uid}-obsval-${channel.id}`}
            type="number"
            inputMode="decimal"
            step="any"
            value={valueText}
            onChange={(e) => setValueText(e.target.value)}
          />
        </label>
      )}
      {error && (
        <span className="labframe-error" role="alert">
          {error}
        </span>
      )}
      <button type="submit" className="labframe-tool">
        {t.recordButton}
      </button>
      {mine.length > 0 && (
        <ul className="labframe-recorded">
          {mine.map((o, i) => (
            <li key={i}>
              {learnerNoteText(o)}
              {o.value !== null ? ` — ${formatReadingValue(o.value)}${o.unit !== '—' ? ` ${o.unit}` : ''}` : ''}
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}

function ExplainPanel({ api }: { api: FrameApi }) {
  const { def, state, dispatch } = api
  const uid = useId().replace(/:/g, '')
  const item = def.explanation[state.explainIndex]
  const recapHidden = new Set(hiddenGuideChannels(def, state, state.attempt))
  const [picked, setPicked] = useState<string[]>([])
  const [order, setOrder] = useState<string[]>([])
  const [error, setError] = useState('')
  const itemId = item?.id
  useEffect(() => {
    setPicked([])
    setOrder(item ? item.choices.map((c) => c.id) : [])
    setError('')
  }, [itemId])
  if (!item) return null
  const toggle = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const move = (id: string, dir: -1 | 1) =>
    setOrder((prev) => {
      const i = prev.indexOf(id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= prev.length) return prev
      const next = [...prev]
      const a = next[i] as string
      const b = next[j] as string
      next[i] = b
      next[j] = a
      return next
    })
  const choiceText = (id: string) => item.choices.find((c) => c.id === id)?.text ?? id
  const check = (e: FormEvent) => {
    e.preventDefault()
    const answer = item.kind === 'sequence' ? order : item.kind === 'multiple' ? picked : picked.slice(0, 1)
    if (answer.length === 0) {
      setError(t.chooseAnswerFirst)
      return
    }
    setError('')
    dispatch({ type: 'answerExplain', answer })
  }
  const feedback = state.lastFeedback && state.lastFeedback.itemId === item.id && !state.lastFeedback.correct ? state.lastFeedback : null
  // C08: the reviewed feedback for the question just answered correctly (it
  // can name a reference, e.g. Exp2's cKit order) shows above the next one.
  const previousRight =
    state.lastFeedback && state.lastFeedback.correct && state.lastFeedback.itemId !== item.id && state.lastFeedback.text !== ''
      ? state.lastFeedback
      : null
  const attempts = state.explainAttempts.filter((a) => a.itemId === item.id)
  const isFruitCell = def.channels.some((c) => c.derivation === 'guide-cell-potential')
  const fruitSample = (() => {
    if (!isFruitCell) return null
    const channel = def.channels.find((c) => c.derivation === 'guide-cell-potential')!
    const optionVars = channel.reads.map((id) => def.variables.find((v) => v.id === id)).filter((v) => v?.kind === 'option')
    const sampleVar = optionVars[0]
    const orientVar = optionVars[1]
    const raw = sampleVar ? state.apparatus[sampleVar.id] : undefined
    const sampleLabel =
      raw === undefined ? 'Sample' : raw === 'glass' ? 'Glass strip' : sampleVar ? valueLabel(sampleVar, raw) : String(raw)
    const sampleCaption =
      raw === 'glass'
        ? 'Glass strip — no circuit'
        : raw === 'Cu' || raw === undefined
          ? `${sampleLabel} strip`
          : `${sampleLabel} (anode)`
    const copperCaption = raw === 'Cu' || raw === 'glass' || raw === undefined ? 'Copper strip' : 'Copper (cathode)'
    return { sampleLabel, sampleCaption, copperCaption, reversed: orientVar !== undefined && state.apparatus[orientVar.id] === 'reversed' }
  })()
  return (
    <section className="labframe-panel" aria-labelledby={`${uid}-explain`}>
      <h2 id={`${uid}-explain`}>{t.explainTitle}</h2>
      {state.observations && state.observations.length > 0 && (
        <div className="labframe-recap">
          <h3>{t.evidenceRecapTitle}</h3>
          <p>{t.evidenceRecapIntro}</p>
          <dl>
            {/* A guide example still waiting for its note (Exp1 15–20 minutes) is never recapped. */}
            {state.observations.filter((o) => !(o.status === 'reading' && recapHidden.has(o.channelId))).map((o) => (
              <div key={o.channelId} className="labframe-recap-row">
                <dt>{def.channels.find((c) => c.id === o.channelId)?.label ?? o.channelId}</dt>
                <dd>
                  {evidenceValueText(o)}
                  {o.status === 'reading' && o.unit !== '—' ? ` ${o.unit}` : ''}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {def.experimentId === 'corrosion-exposure' && <CorrosionCellDiagram />}
      {fruitSample && (
        <FruitCellDiagram
          sampleLabel={fruitSample.sampleLabel}
          sampleCaption={fruitSample.sampleCaption}
          copperCaption={fruitSample.copperCaption}
          reversed={fruitSample.reversed}
        />
      )}
      {previousRight && (
        <div className="labframe-feedback labframe-feedback-right" aria-live="polite" data-feedback-for={previousRight.itemId}>
          <p>
            <strong>{t.previousRightLabel}</strong> {previousRight.text}
          </p>
        </div>
      )}
      <form onSubmit={check}>
        <fieldset className="labframe-var">
          <legend>{item.prompt}</legend>
          {item.kind === 'multiple' && <p className="labframe-note">{t.choiceAllThatApply}</p>}
          {item.kind === 'sequence' && <p className="labframe-note">{t.sequenceInstruction}</p>}
          <div className="labframe-options">
            {item.kind === 'sequence'
              ? order.map((id, i) => (
                  <div key={id} className="labframe-sequence-row">
                    <span className="labframe-sequence-pos" aria-hidden="true">
                      {i + 1}.
                    </span>
                    <span className="labframe-sequence-text">{choiceText(id)}</span>
                    <button
                      type="button"
                      className="labframe-seq-btn"
                      aria-label={t.moveUp(choiceText(id))}
                      disabled={i === 0}
                      onClick={() => move(id, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="labframe-seq-btn"
                      aria-label={t.moveDown(choiceText(id))}
                      disabled={i === order.length - 1}
                      onClick={() => move(id, 1)}
                    >
                      ↓
                    </button>
                  </div>
                ))
              : item.choices.map((c) => (
                  <label key={c.id} className="labframe-option">
                    <input
                      type={item.kind === 'multiple' ? 'checkbox' : 'radio'}
                      name={`${uid}-explain`}
                      value={c.id}
                      checked={item.kind === 'multiple' ? picked.includes(c.id) : picked[0] === c.id}
                      onChange={() => (item.kind === 'multiple' ? toggle(c.id) : setPicked([c.id]))}
                    />{' '}
                    {c.text}
                  </label>
                ))}
          </div>
        </fieldset>
        {feedback && (
          <div className="labframe-feedback" role="status">
            <p>
              <strong>{t.feedbackLabel}:</strong> {feedback.text}
            </p>
            {state.hint && (
              <p className="labframe-hint-text">
                {t.hintLabel}: {state.hint}
              </p>
            )}
          </div>
        )}
        {attempts.length > 0 && (
          <div className="labframe-attempts">
            <h3>{t.attemptHistoryLabel}</h3>
            <ul>
              {attempts.map((a, i) => (
                <li key={i}>
                  {a.answer.map(choiceText).join(item.kind === 'sequence' ? ' → ' : ', ')} —{' '}
                  <em>{a.correct ? t.attemptRight : t.attemptWrong}</em>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <span className="labframe-error" role="alert">
            {error}
          </span>
        )}
        <p>
          <button type="submit" className="labframe-primary">
            {t.checkAnswer}
          </button>
        </p>
      </form>
    </section>
  )
}

function CompletePanel({ api, onRetry }: { api: FrameApi; onRetry: (el: HTMLElement) => void }) {
  const { def, state } = api
  const uid = useId().replace(/:/g, '')
  const summary = completionSummary(def, state)
  const link = def.challengeLink
  // Real-work card tied to this lab's concept (skippable; hiding is remembered on this device).
  const career = careerForExperiment(def.experimentId)
  const careerCharacter = career ? characters.find((c) => c.id === career.characterId) : undefined
  const [careerDismissed, setCareerDismissed] = useState(() => (career ? isCareerDismissed(career.id) : true))
  const retryRef = useRef<HTMLButtonElement>(null)
  const hideCareer = () => {
    if (!career) return
    dismissCareer(career.id)
    setCareerDismissed(true)
    requestAnimationFrame(() => retryRef.current?.focus())
  }
  return (
    <section className="labframe-panel" aria-labelledby={`${uid}-complete`}>
      <h2 id={`${uid}-complete`}>{t.completeTitle}</h2>
      {summary && <p className="labframe-status">{t.statusLabel[summary.status]}</p>}
      {summary && (
        <ul className="labframe-summary">
          <li>{t.summaryAttempts(summary.attempts)}</li>
          <li>
            {t.summaryPrediction(t.grades[summary.predictionFirstTry?.grade ?? 'ungraded'])}
          </li>
          <li>{summary.explanationFirstTryAll ? t.summaryExplainAll : t.summaryExplainNotAll}</li>
          {!TIME_FREE_EXPERIMENTS.has(def.experimentId) && <li>{t.summarySimTime(formatSimulatedMinutes(summary.simulatedMinutes))}</li>}
        </ul>
      )}
      {link && (
        <div className="labframe-challenge">
          <h3>{t.challengeLinkNote}</h3>
          <p>{link.relationship}</p>
          <p>{t.challengeLinkBody}</p>
          <p>
            <a href={challengeHref(link.challengeId, parseExperimentProfileId(window.location.hash))}>{t.openChallenge}</a>
          </p>
        </div>
      )}
      {career && careerCharacter && !careerDismissed && (
        <div className="labframe-career">
          <p className="labframe-career-intro">
            <strong>{t.careerIntro}</strong>
          </p>
          <CareerCard career={career} character={careerCharacter} link={careerLinkForExperiment(def.experimentId)} />
          <p>
            <button type="button" className="labframe-tool" onClick={hideCareer}>
              {t.careerHide}
            </button>
          </p>
        </div>
      )}
      <p>
        <button type="button" ref={retryRef} className="labframe-primary" onClick={(e) => onRetry(e.currentTarget)}>
          {t.retry}
        </button>
      </p>
    </section>
  )
}

function BenchStage({ api }: { api: FrameApi }) {
  const { def, state } = api
  const mapping = useMemo(() => galvanicBenchFor(def, state.apparatus), [def, state.apparatus])
  const reading = galvanicReading(def, state)
  const slotLabels = useMemo<readonly [string | null, string | null] | undefined>(() => {
    if (!mapping?.fruitCell || !mapping.sampleVarId) return undefined
    const sampleValue = state.apparatus[mapping.sampleVarId]
    const sampleVar = def.variables.find((v) => v.id === mapping.sampleVarId)
    const left =
      sampleValue === undefined ? null : sampleValue === 'glass' ? 'Glass' : sampleVar ? valueLabel(sampleVar, sampleValue) : String(sampleValue)
    const copperName = strings.bench.metals.Cu
    return [left, copperName.charAt(0).toUpperCase() + copperName.slice(1)]
  }, [mapping, def, state.apparatus])
  const empty = def.variables.every((v) => state.apparatus[v.id] === undefined)
  // Exp6 is the flat 2D equivalent by design: report it through the same
  // quality decision as the galvanic bench so a forced-2D / no-WebGL tier
  // still renders the identical recorded outcome.
  const [tier] = useState<QualityTier>(() => loadTier())
  const [webglOk] = useState(probeWebGL2)
  const presentation = presentationFor(tier, { webglAvailable: webglOk, contextLost: false }).presentation
  const Renderer = BENCH_RENDERERS[def.experimentId]
  const Controls = state.phase === 'setup' ? SETUP_CONTROLS[def.experimentId] : undefined
  const timeFree = TIME_FREE_EXPERIMENTS.has(def.experimentId)
  const optionLabel = (varId: string, value: ApparatusValue) => {
    const v = def.variables.find((x) => x.id === varId)
    return v ? valueLabel(v, value) : String(value)
  }
  return (
    <section className="labframe-bench" aria-label={t.onTheBench}>
      {Renderer ? (
        <Renderer def={def} state={state} dispatch={api.dispatch} presentation={presentation === '3d' ? 'interactive' : 'static'} />
      ) : mapping ? (
        <GalvanicBench mapping={mapping} reading={reading} slotLabels={slotLabels} />
      ) : (
        <SchematicBench def={def} state={state} />
      )}
      {!timeFree && <p className="labframe-bench-clock">{t.simulatedClockChip(formatSimulatedMinutes(state.simulatedMinutes))}</p>}
      {Controls && <Controls def={def} state={state} dispatch={api.dispatch} optionLabel={optionLabel} />}
      {empty && (
        <p className="labframe-bench-empty">
          <strong>{t.benchEmpty}</strong> {t.benchEmptyHint}
        </p>
      )}
    </section>
  )
}

function GalvanicBench({
  mapping,
  reading,
  slotLabels,
}: {
  mapping: NonNullable<ReturnType<typeof galvanicBenchFor>>
  reading: number | null
  slotLabels?: readonly [string | null, string | null]
}) {
  const [tier, setTier] = useState<QualityTier>(() => loadTier())
  const [webglOk] = useState(probeWebGL2)
  const [failReason, setFailReason] = useState<FallbackReason | null>(null)
  const [stats, setStats] = useState<LabBenchStats | null>(null)
  useEffect(() => {
    saveTier(tier)
  }, [tier])
  const changeTier = (next: QualityTier) => {
    setFailReason(null)
    setTier(next)
  }
  const decision = presentationFor(tier, { webglAvailable: webglOk, contextLost: failReason === 'context-lost' })
  const props = {
    state: mapping.bench,
    inspectId: null,
    reading,
    singleCell: mapping.fruitCell,
    glassLeft: mapping.glassLeft,
    slotLabels,
    showTray: !mapping.fruitCell,
  }
  return (
    <div className="labframe-bench-adapter">
      {decision.reason && (
        <p className="labframe-fallback" role="status">
          {decision.reason === 'context-lost' ? strings.render.contextLost : strings.render.webglUnavailable}
        </p>
      )}
      {/* The adapters position themselves absolutely; they need the same
          positioned stage the mission bench gives them, or they overlay
          (and intercept clicks from) the frame's own controls. */}
      <div className="labbench-stage">
        {decision.presentation === '3d' ? (
          <Suspense fallback={<div className="labbench-loading" role="status">{strings.labbench.loading3d}</div>}>
            <Bench3D
              key={tier}
              {...props}
              quality={QUALITY_SETTINGS[tier]}
              onFail={(reason) => setFailReason(reason)}
              onStats={setStats}
            />
          </Suspense>
        ) : (
          <Bench2D {...props} />
        )}
      </div>
      {/* Display quality sits under the apparatus: the bench comes first. */}
      <div className="labframe-quality">
        <QualitySettings tier={tier} onChange={changeTier} highPermitted={tier === 'high' || highPermitted(stats)} />
      </div>
    </div>
  )
}

/** The generic schematic bench for experiments the galvanic adapters do not draw. */
function SchematicBench({ def, state }: { def: ExperimentDefinition; state: ExperimentSessionState }) {
  return (
    <>
      <ul className="labframe-schematic">
      {def.variables.map((v) => {
        const value = state.apparatus[v.id]
        return (
          <li key={v.id} className="labframe-tile">
            <span className="labframe-tile-label">{v.label}</span>
            <span className="labframe-tile-value">{value === undefined ? t.nothingSet : valueLabel(v, value)}</span>
          </li>
        )
      })}
      </ul>
    </>
  )
}

function NotebookPanel({ def, state }: { def: ExperimentDefinition; state: ExperimentSessionState }) {
  const channelLabel = (id: string) => def.channels.find((c) => c.id === id)?.label ?? id
  const hidden = (attempt: number) => hiddenGuideChannels(def, state, attempt)
  return (
    <div className="labframe-notebook-body">
      {state.checkpoints.length === 0 ? (
        <p>{t.notebookEmpty}</p>
      ) : (
        <ol className="labframe-checkpoints">
          {state.checkpoints.map((c) => (
            <li key={c.seq} className="labframe-checkpoint">
              <strong>
                {t.checkpointNames[c.kind]} · {t.attemptLabel(c.attempt)}
                {!TIME_FREE_EXPERIMENTS.has(def.experimentId) && <> · {t.simTimeInCheckpoint(formatSimulatedMinutes(c.simulatedMinutes))}</>}
              </strong>
              {c.observations.length > 0 && (
                <ul>
                  {c.observations.map((o, i) => {
                    // Exp1 15–20 minutes: the guide example waits for that trial's own note here too.
                    const held = o.status === 'reading' && hidden(c.attempt).has(o.channelId)
                    return (
                      <li key={i} data-guide={held ? 'hidden' : undefined}>
                        {channelLabel(o.channelId)}:{' '}
                        {held
                          ? t.steelNoteFirst
                          : o.status === 'reading'
                            ? `${observationValueText(o.value)}${o.unit !== '—' ? ` ${o.unit}` : ''}`
                            : t.unavailable[o.reason ?? 'invalid']}
                        {!held && <span className="labframe-source">{o.source}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      {state.predictionHistory.length > 0 && (
        <>
          <h3>{t.predictionRecord}</h3>
          <ul>
            {state.predictionHistory.map((p, i) => (
              <li key={i}>
                {t.attemptLabel(p.attempt)}: {t.grades[p.grade]}
              </li>
            ))}
          </ul>
        </>
      )}
      {state.learnerObservations.length > 0 && (
        <>
          <h3>{t.learnerObsTitle}</h3>
          <ul>
            {state.learnerObservations.map((o, i) => (
              <li key={i}>
                {t.attemptLabel(o.attempt)} · {channelLabel(o.channelId)} — {learnerNoteText(o)}
                {o.value !== null ? ` (${formatReadingValue(o.value)}${o.unit !== '—' ? ` ${o.unit}` : ''})` : ''}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** Sources and model limits: one section, closed until the learner opens it,
 *  so no reference material sits beside the apparatus by default. */
function AboutInvestigation({ def }: { def: ExperimentDefinition }) {
  return (
    <details className="labframe-about">
      <summary>{t.aboutTitle}</summary>
      <div className="labframe-about-body">
        <p>{t.aboutIntro}</p>
        <h3>{t.sourcesTitle}</h3>
        <ul>
          {def.sources.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
        <h3>{t.assumptionsTitle}</h3>
        <ul>
          {def.assumptions.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
    </details>
  )
}

function ConfirmDialog({ kind, onConfirm, onCancel }: { kind: 'reset' | 'retry'; onConfirm: () => void; onCancel: () => void }) {
  const title = kind === 'reset' ? t.resetConfirmTitle : t.retryConfirmTitle
  const body = kind === 'reset' ? t.resetConfirmBody : t.retryConfirmBody
  const noRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    noRef.current?.focus()
  }, [])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') onCancel()
  }
  return (
    <div className="labframe-confirm-overlay" onKeyDown={onKeyDown}>
      <div className="labframe-confirm" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="labframe-confirm-actions">
          <button type="button" ref={noRef} onClick={onCancel}>
            {t.confirmNo}
          </button>
          <button type="button" className="labframe-primary" onClick={onConfirm}>
            {t.confirmYes}
          </button>
        </div>
      </div>
    </div>
  )
}
