// Experiment 6 as a game: the plating floor. Like the games before it, it keeps
// its own story progress and rewards, and every piece of lab evidence goes
// through the session reducer (platingEvidence.ts), so there is one investigation.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { endingHref, routeHref, tasksHref } from '../../app/router'
import { endingText } from '../../content/ending'
import { useSound } from '../../audio/useSound'
import { bonusQuestions, dryQuestion, liftQuestion, platingText as t, prepQuestion, runNames, type GuessId, type PlatingQuestion, type RunId } from '../../content/exp6Plating'
import type { ExperimentDefinition } from '../../content/types'
import { saveExperimentSession } from '../../data/experimentSessions'
import { savePlating } from '../../data/platings'
import { evaluateCompletion } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'
import { useDrag } from '../foundry/useDrag'
import { Speaker } from '../voyage/Speaker'
import { shuffled } from '../voyage/shuffled'
import { Stage, useMedia, useStageLayout, type Spot } from '../voyage/Stage'
import { answerPlating, commitRuns, outcomeOf, savePlatingLog, sightOf } from './platingEvidence'
import { PLATING_LAYOUTS } from './platingLayout'
import { PLATING_LOG_MAX, RUNS, betterPlating, newPlating, platingPoints, platingStars, runOrder, type PlatingLogId, type PlatingRecord, type PlatingState } from './platingModel'
import { RUN_SECONDS } from './platingScene'
import '../voyage/voyage.css'
import '../foundry/foundry.css'
import './plating.css'

function Hud({ v, points }: { v: PlatingState; points: number }) {
  const stars = platingStars(v).count
  const stage = v.step === 'ask' || v.step === 'done' ? 4 : v.step === 'bonus' ? 3 : v.step === 'runs' || v.step === 'lift' ? 2 : v.step === 'meet' ? 0 : 1
  return (
    <header className="voyage-hud">
      <div className="voyage-title">
        <h1><span>{t.lab}</span> {t.title}</h1>
      </div>
      <dl className="voyage-meters is-three">
        <div className="is-points">
          <dt>{'Points'}</dt>
          <dd key={points}>{points}</dd>
        </div>
        <div>
          <dt>{'Stars'}</dt>
          <dd>
            <span className="rc-visually-hidden">{`${stars} of 3 stars`}</span>
            <span aria-hidden="true" className="voyage-stars">
              {[0, 1, 2].map((i) => <span key={i} className={i < stars ? 'is-on' : ''}>★</span>)}
            </span>
          </dd>
        </div>
        <div>
          <dt>{t.signMeter}</dt>
          <dd>{v.step === 'done' ? t.signYes : t.signNo}</dd>
        </div>
      </dl>
      <ol className="voyage-steps" aria-label={t.stepsLabel}>
        {t.steps.map((name, i) => (
          <li key={name} aria-current={i === stage ? 'step' : undefined} className={i < stage ? 'is-done' : undefined}>{name}</li>
        ))}
      </ol>
    </header>
  )
}

export function PlatingGame({
  def,
  profileId,
  session: savedSession,
  record,
  onSimple,
  simpleLabel,
  simpleHint,
}: {
  def: ExperimentDefinition
  profileId: string
  session: ExperimentSessionState
  record: PlatingRecord | null
  onSimple: () => void
  simpleLabel: string
  simpleHint: string
}) {
  const outcome = outcomeOf(def)
  const [v, setV] = useState<PlatingState>(() => record?.current ?? newPlating())
  const [best, setBest] = useState(record?.best ?? null)
  const [session, setSession] = useState(savedSession)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [answered, setAnswered] = useState(false)
  /** The number of the run that has finished playing. */
  const [played, setPlayed] = useState(-1)
  /** Ticks on the question with several right answers. */
  const [ticks, setTicks] = useState<string[]>([])
  const [toast, setToast] = useState('')
  const { play } = useSound()
  const wide = useStageLayout().id === 'wide'
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const layout = PLATING_LAYOUTS[wide ? 'wide' : 'tall']

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void savePlating(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = answered ? 'answered' : `${v.step}:${v.beat}:${v.wired}:${v.lookFirst.length}:${v.lift}:${v.bonus}:${v.bonusFirst.length}:${v.question}`
  const lastPlace = useRef(place)
  useEffect(() => {
    if (lastPlace.current === place) return
    lastPlace.current = place
    if (answered) return
    headRef.current?.focus({ preventScroll: true })
    headRef.current?.scrollIntoView({ block: 'nearest' })
  }, [place, answered])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  // A run is asked about only after there is something to see.
  const runAt = v.lookFirst.length
  useEffect(() => {
    if (!v.running || played === runAt) return
    const timer = window.setTimeout(() => setPlayed(runAt), still ? 0 : RUN_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [v.running, played, runAt, still])

  const go = (patch: Partial<PlatingState>) => {
    const next = { ...v, ...patch }
    const gain = platingPoints(next, outcome) - platingPoints(v, outcome)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const step = (patch: Partial<PlatingState>) => {
    play('click')
    setReply(null)
    setAnswered(false)
    return go(patch)
  }
  const wrong = (patch: Partial<PlatingState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setV({ ...v, ...patch })
  }
  const right = (patch: Partial<PlatingState>, text: string) => {
    play('chime')
    setReply({ ok: true, text })
    return go({ ...patch, missed: false })
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  // The summer ending is offered at the sign-off once all six labs are complete.
  const [ending, setEnding] = useState(false)
  const signed = v.step === 'done'
  useEffect(() => {
    if (!signed) return
    let live = true
    // After the last answer has been saved.
    const timer = window.setTimeout(() => {
      void saveExperimentSession(profileId, session)
        .then(() => import('../../data/tasks'))
        .then((m) => m.loadTaskProjection(profileId))
        .then((p) => live && setEnding(p.official.completed === p.official.total))
        .catch(() => undefined)
    }, 0)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [signed, profileId, session])

  /* ---------- Leads and runs ---------- */
  const connect = (where: 'zinc' | 'penny') => {
    if (v.wired) return
    play('canoe')
    go({ wired: where === 'zinc' ? 'correct' : 'reversed' })
  }
  /** Tapping the lead instead of dragging it moves on to the places it can go. */
  const pickLead = () => {
    play('click')
    document.querySelector<HTMLElement>('.plating [data-drop] > button')?.focus()
  }
  const { drag, start } = useDrag((_, target) => {
    if (v.step === 'wire' && (target === 'zinc' || target === 'penny')) connect(target)
  })
  const order = runOrder(v)
  /** The run in the picture: the one just described stays until the learner goes on. */
  const shownRun = order[Math.max(0, Math.min(RUNS - 1, answered && v.step === 'runs' ? runAt - 1 : runAt))]!
  const seen = (run: RunId) => t.short[sightOf(def, run)]
  const { zinc, penny, red } = layout
  const wiring = v.step === 'wire' && v.wired === null
  const spots: Spot[] = !wiring ? [] : [
    { key: 'red', x: red.x, y: red.y - 34, w: 66, h: 70, title: t.redLead, label: t.redTap, drag: 'red', onTap: pickLead },
    { key: 'penny', x: penny.x, y: layout.wireTop - 16, w: penny.r * 2.7, h: penny.y + penny.r - layout.wireTop + 26, title: t.penny, label: t.connect(t.penny), drop: 'penny', onTap: () => connect('penny') },
    { key: 'zinc', x: zinc.x, y: zinc.y - 16, w: penny.r * 2.2, h: penny.y + penny.r - zinc.y + 26, title: t.zinc, label: t.connect(t.zinc), drop: 'zinc', onTap: () => connect('zinc') },
  ]
  const bonusAt = Math.max(0, Math.min(bonusQuestions.length - 1, answered ? v.bonusFirst.length - 1 : v.bonusFirst.length))
  const mode = v.step === 'meet' ? 'story' : v.step === 'done' ? 'done' : v.step === 'bonus' && v.bonus ? (['bench', 'stray', 'pipe'] as const)[bonusAt]! : 'bench'
  const ring = v.step === 'bonus' && v.bonus === true
  /** Backdrop of the questions and the bonus: the bath at work. */
  const working = v.step === 'ask' || (v.step === 'lift' && v.lift === null) || (ring && bonusAt === 0 && answered)
  const inRuns = v.step === 'runs'

  const logTable = (inline: boolean) => (
    <div className={`foundry-rank plating-log${inline ? ' is-inline' : ''}`}>
      <h3>{t.panelLog}</h3>
      <table>
        <thead><tr><th scope="col">{t.panelRun}</th><th scope="col">{t.panelSeen}</th></tr></thead>
        <tbody>
          {order.map((run, i) => (
            <tr key={run} data-full={i < runAt}>
              <th scope="row">{runNames[run]}</th>
              <td>{i < runAt ? seen(run) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  /* ---------- The talk box ---------- */
  let mood: 'neutral' | 'happy' | 'worried' | 'thinking' = reply ? (reply.ok ? 'happy' : 'worried') : 'neutral'
  let title = ''
  let body: ReactNode = null
  const replyBox = (
    <div role="status" className="voyage-reply-slot">
      {reply && <p className={`voyage-reply${reply.ok ? ' is-ok' : ''}`}>{reply.text}</p>}
    </div>
  )
  const primary = (label: string, onClick: () => void) => <button type="button" className="voyage-go" onClick={onClick}>{label}</button>
  const choices = (list: readonly { id: string; text: string }[], onPick: (id: string) => void, short = false) => (
    <div className={`voyage-choices${short ? ' is-short' : ''}`} role="group" aria-labelledby="voyage-question">
      {list.map((c) => <button key={c.id} type="button" onClick={() => onPick(c.id)}>{c.text}</button>)}
    </div>
  )
  /** One of Kobena's own questions: a miss explains, a hit moves on. */
  const ask = (q: PlatingQuestion, onRight: () => Partial<PlatingState>) => choices(q.choices, (id) => {
    const c = q.choices.find((x) => x.id === id)!
    if (id !== q.answer) {
      wrong({ missed: true }, c.feedback)
      return
    }
    setAnswered(true)
    right(onRight(), c.feedback)
  })
  const logBox = (id: PlatingLogId, label: string, hint: string) => (
    <div className="voyage-log">
      <label htmlFor="plating-log"><strong>{t.logTitle}</strong> {label}</label>
      <textarea
        id="plating-log"
        key={id}
        rows={3}
        maxLength={PLATING_LOG_MAX}
        placeholder={hint}
        aria-describedby="plating-log-left"
        value={v.log[id] ?? ''}
        onChange={(e) => setV({ ...v, log: { ...v.log, [id]: e.target.value } })}
      />
      <span id="plating-log-left">{t.logLeft(PLATING_LOG_MAX - (v.log[id]?.length ?? 0))}</span>
    </div>
  )
  const finish = () => {
    const next = step({ step: 'done' })
    play('chime')
    setBest((b) => betterPlating(b, next, outcome))
  }

  if (v.step === 'meet') {
    const beat = t.beats[v.beat]!
    const last = v.beat === t.beats.length - 1
    mood = 'happy'
    title = beat.title
    body = (
      <>
        <p>{beat.text}</p>
        <div className="voyage-row">
          {v.beat > 0 && <button type="button" className="voyage-alt" onClick={() => step({ beat: v.beat - 1 })}>{t.back}</button>}
          {last ? primary(t.toPrep, () => step({ step: 'prep' })) : primary(v.beat === 0 ? t.begin : t.next, () => step({ beat: v.beat + 1 }))}
        </div>
      </>
    )
  } else if (v.step === 'prep') {
    if (!reply) mood = 'thinking'
    title = t.prepTitle
    body = (
      <>
        {v.prep === null && (
          <>
            <p id="voyage-question"><strong>{prepQuestion.prompt}</strong></p>
            {ask(prepQuestion, () => ({ prep: !v.missed }))}
          </>
        )}
        {replyBox}
        {v.prep !== null && <div className="voyage-row">{primary(t.toWire, () => step({ step: 'wire' }))}</div>}
        <p className="voyage-small">{t.virtual}</p>
      </>
    )
  } else if (v.step === 'wire') {
    mood = 'thinking'
    title = t.wireTitle
    body = v.wired === null ? (
      <>
        <p>{t.wire}</p>
        <p className="voyage-small">{t.hint}: {t.wireHint}</p>
      </>
    ) : (
      <>
        <p role="status">{v.wired === 'correct' ? t.wiredCorrect : t.wiredReversed}</p>
        <div className="voyage-row">{primary(t.toRuns, () => step({ step: 'runs' }))}</div>
      </>
    )
  } else if (inRuns) {
    if (!reply) mood = 'thinking'
    const over = runAt >= RUNS
    title = t.runTitle(Math.min(RUNS, answered ? runAt : runAt + 1))
    const guessed = v.guesses.length > runAt
    body = (
      <>
        {!answered && !over && <p>{t.setup[shownRun]}</p>}
        {!answered && !over && !guessed && (
          <>
            <p id="voyage-question"><strong>{t.guessAsk}</strong></p>
            {choices(t.guesses, (id) => {
              play('click')
              go({ guesses: [...v.guesses, id as GuessId] })
            })}
          </>
        )}
        {!answered && !over && guessed && !v.running && <div className="voyage-row">{primary(t.start, () => step({ running: true }))}</div>}
        {!answered && v.running && played !== runAt && <p role="status">{t.running}</p>}
        {!answered && v.running && played === runAt && (
          <>
            <p id="voyage-question"><strong>{t.look}</strong></p>
            {choices(t.sights, (id) => {
              if (id !== sightOf(def, shownRun)) {
                wrong({ missed: true }, t.lookWrong)
                return
              }
              setAnswered(true)
              right({ lookFirst: [...v.lookFirst, !v.missed], running: false }, t.lookRight[shownRun])
            }, true)}
          </>
        )}
        {replyBox}
        {over && logBox('runs', t.logRuns, t.logRunsHint)}
        {answered && !over && <div className="voyage-row">{primary(t.nextRun[order[runAt]!], () => step({}))}</div>}
        {over && <div className="voyage-row">{primary(t.toLift, () => {
          if (!v.log.runs?.trim()) {
            play('knock')
            setReply({ ok: false, text: t.logNeeded })
            document.getElementById('plating-log')?.focus()
            return
          }
          const next = commitRuns(def, session, v)
          if (next) keep(next)
          step({ step: 'lift' })
        })}</div>}
        {!wide && logTable(true)}
        <p className="voyage-small">{t.virtual}</p>
      </>
    )
  } else if (v.step === 'lift') {
    if (!reply) mood = 'thinking'
    title = t.liftTitle
    const q = v.lift === null || (answered && v.dry === null) ? liftQuestion : dryQuestion
    body = v.dry !== null && !answered ? (
      <div className="voyage-row">{primary(t.next, () => step({ step: 'bonus' }))}</div>
    ) : (
      <>
        <p id="voyage-question"><strong>{q.prompt}</strong></p>
        {!answered && ask(q, () => (q === liftQuestion ? { lift: !v.missed } : { dry: !v.missed }))}
        {replyBox}
        {answered && <div className="voyage-row">{primary(t.next, () => step(v.dry !== null ? { step: 'bonus' } : {}))}</div>}
      </>
    )
  } else if (v.step === 'bonus') {
    if (!reply) mood = 'thinking'
    const over = v.bonusFirst.length >= bonusQuestions.length
    const q = bonusQuestions[bonusAt]!
    title = v.bonus ? t.bonusCount(bonusAt + 1) : t.bonusTitle
    const leave = () => {
      keep(savePlatingLog(def, session, v))
      step({ step: 'ask' })
    }
    body = !v.bonus ? (
      <>
        <p>{t.bonusIntro}</p>
        <div className="voyage-row">
          {primary(t.bonusGo, () => step({ bonus: true }))}
          <button type="button" className="voyage-alt" onClick={() => step({ bonus: false, step: 'ask' })}>{t.bonusSkip}</button>
        </div>
      </>
    ) : (
      <>
        {!(over && !answered) && <p id="voyage-question"><strong>{q.prompt}</strong></p>}
        {!answered && !over && ask(q, () => ({ bonusFirst: [...v.bonusFirst, !v.missed] }))}
        {replyBox}
        {over && logBox('bonus', t.logBonus, t.logBonusHint)}
        {over ? <div className="voyage-row">{primary(t.toAsk, leave)}</div> : answered && <div className="voyage-row">{primary(t.next, () => step({}))}</div>}
      </>
    )
  } else if (v.step === 'ask') {
    const all = def.explanation
    const at = Math.max(0, Math.min(all.length - 1, answered ? v.question - 1 : v.question))
    const item = all[at]!
    title = t.questionTitle(at + 1, all.length)
    const last = v.question >= all.length
    const judge = (answer: string[], good: boolean, feedback: string | undefined) => {
      keep(answerPlating(def, session, item.id, answer))
      if (good) {
        setAnswered(true)
        right({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed] }, item.feedbackCorrect ?? '')
      } else wrong({ missed: true }, `${feedback ?? item.feedbackIncorrect} ${t.hint}: ${item.hint}`)
    }
    body = last && !answered ? (
      <div className="voyage-row">{primary(t.toDone, finish)}</div>
    ) : (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!answered && item.kind === 'single' && choices(shuffled(item), (id) => judge([id], id === item.correctChoiceId, item.choices.find((x) => x.id === id)?.feedback))}
        {!answered && item.kind === 'multiple' && (
          <>
            <p className="voyage-small">{t.many}</p>
            <div className="voyage-choices plating-ticks" role="group" aria-labelledby="voyage-question">
              {item.choices.map((c) => {
                const on = ticks.includes(c.id)
                return (
                  <button key={c.id} type="button" role="checkbox" aria-checked={on} onClick={() => {
                    play('click')
                    setReply(null)
                    setTicks(on ? ticks.filter((x) => x !== c.id) : [...ticks, c.id])
                  }}>
                    <b aria-hidden="true">{on ? '✓' : ''}</b> <span>{c.text}</span>
                  </button>
                )
              })}
            </div>
            {ticks.length > 0 && <div className="voyage-row">{primary(t.check, () => {
              const good = ticks.length === item.correctChoiceIds.length && item.correctChoiceIds.every((id) => ticks.includes(id))
              judge(ticks, good, undefined)
            })}</div>}
          </>
        )}
        {replyBox}
        {answered && <div className="voyage-row">{primary(last ? t.toDone : t.next, () => {
          setTicks([])
          if (last) finish()
          else step({})
        })}</div>}
      </>
    )
  } else {
    mood = 'happy'
    const stars = platingStars(v)
    title = t.endTitle
    body = (
      <>
        <p>{t.end}</p>
        <section className="plating-card" aria-labelledby="plating-card-title">
          <p>{t.cardFrom}</p>
          <h3 id="plating-card-title">{t.cardTitle}</h3>
          <p><strong>{t.cardBy}</strong></p>
        </section>
        <p className="voyage-small">{t.cardNote}</p>
        <ul className="voyage-result">
          {(['finish', 'wire', 'questions'] as const).map((k) => (
            <li key={k} className={stars[k] ? 'is-on' : ''}>
              <span aria-hidden="true">★</span> {t.starList[k]}
              <span className="rc-visually-hidden">{stars[k] ? ' (earned)' : ' (not yet)'}</span>
            </li>
          ))}
        </ul>
        {best && <p><strong>{t.best(best.points, best.stars)}</strong></p>}
        <div className="voyage-log">
          <strong>{t.logRead}</strong>
          <ul>
            {(['runs', 'bonus'] as const).filter((id) => v.log[id]?.trim()).map((id) => <li key={id}><strong>{t.logNames[id]}:</strong> {v.log[id]}</li>)}
          </ul>
        </div>
        <p className="voyage-small">{evaluateCompletion(def, session).complete ? t.labDone : t.labOpen}</p>
        <div className="voyage-row">
          {ending && <a className="voyage-go" href={endingHref(profileId)}>{endingText.play}</a>}
          <a className={ending ? 'voyage-alt' : 'voyage-go'} href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button type="button" className="voyage-alt" onClick={() => {
            play('click')
            setReply(null)
            setPlayed(-1)
            setV(newPlating())
          }}>{t.again}</button>
        </div>
      </>
    )
  }

  const run = inRuns ? shownRun : null
  const wiredNow = v.wired === null ? null : run === null ? 'correct' : run === 'reversed' ? 'reversed' : 'correct'
  // The power stays on until the learner says how to take the penny out.
  const live = run === null ? v.step === 'ask' || (v.step === 'lift' && v.lift === null) || ring : run !== 'no-power'
  const ended = inRuns && (answered || runAt >= RUNS || (v.running && played === runAt))
  const lifted = v.step === 'lift' && v.lift !== null || (v.step === 'bonus' && !v.bonus)
  const settled = v.step === 'lift' || (v.step === 'bonus' && !v.bonus) || v.step === 'ask'
  return (
    <main className="voyage foundry plating" data-step={v.step} data-still={still}>
      <Hud v={v} points={platingPoints(v, outcome)} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        loading={t.loading}
        noGraphics={t.noGraphics}
        dragStart={start}
        view={{
          scene: 'plating',
          mode,
          beat: v.beat,
          play: run ?? `${v.step}:${lifted}:${ring}`,
          wired: v.step === 'wire' ? v.wired : wiredNow,
          held: drag !== null,
          power: live,
          running: inRuns ? v.running || answered || runAt >= RUNS : working,
          object: ring ? 'ring' : 'penny',
          sight: run ? sightOf(def, run) : settled ? 'duller' : 'copper',
          coated: run === 'long' || settled,
          settled,
          flip: run === 'long',
          lifted,
          shown: answered || v.bonusFirst.length > bonusAt,
        }}
      >
        {mode === 'bench' && wide && (
          <div className="foundry-signs">
            <strong>{t.cluesTitle}</strong>
            {t.clues.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {wide && (inRuns || v.step === 'lift' || v.step === 'ask') && logTable(false)}
        {mode === 'bench' && !wiring && !lifted && (
          <>
            <p className="plating-label is-penny">{ring ? t.labels.ring : run === 'long' || settled ? t.labels.sideB : run === 'correct' ? t.labels.sideA : t.labels.penny}{ended && <span className="stage-sight">: {t.inWords[sightOf(def, run!)]}</span>}</p>
            <p className="plating-label is-zinc">{t.labels.zinc}</p>
          </>
        )}
        {mode === 'bench' && <p className="plating-label is-battery">{v.wired === null ? t.labels.battery : live ? t.labels.on : t.labels.off}</p>}
        {mode === 'stray' && (
          <>
            <p className="plating-label is-wire">{t.strayLabels.wire}</p>
            <p className="plating-label is-coat">{t.strayLabels.zinc}</p>
            <p className="plating-label is-silver">{t.strayLabels.silver}</p>
          </>
        )}
        {mode === 'pipe' && (
          <>
            <p className="plating-label is-rail">{t.pipeLabels.rail}</p>
            <p className="plating-label is-in">{t.pipeLabels.in}</p>
            <p className="plating-label is-out">{t.pipeLabels.out}</p>
            <p className="plating-label is-pipe">{t.pipeLabels.pipe}</p>
          </>
        )}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who="kobena" mood={mood} />
          <span aria-hidden="true">{t.kobena}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      <p className="voyage-foot">
        <button type="button" className="voyage-alt" onClick={onSimple}>{simpleLabel}</button> <span>{simpleHint}</span>
      </p>
      {drag && <span className="foundry-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{t.redLead}</span>}
    </main>
  )
}
