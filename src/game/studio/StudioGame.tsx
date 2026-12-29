// Experiment 5 as a game: the restoration studio. Like the games before it, it
// keeps its own story progress and rewards, and every piece of lab evidence
// goes through the session reducer (studioEvidence.ts), so there is one investigation.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import { partQuestions, plateQuestion, setupNames, studioText as t, type SetupId, type StudioQuestion } from '../../content/exp5Studio'
import type { ExperimentDefinition } from '../../content/types'
import { saveExperimentSession } from '../../data/experimentSessions'
import { saveStudio } from '../../data/studios'
import { evaluateCompletion } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'
import { useDrag } from '../foundry/useDrag'
import { Speaker } from '../voyage/Speaker'
import { shuffled } from '../voyage/shuffled'
import { Stage, useMedia, useStageLayout, type Spot } from '../voyage/Stage'
import { allFades, answerStudio, commitSpoons, saveStudioLog } from './studioEvidence'
import { STUDIO_LAYOUTS } from './studioLayout'
import { SETUPS, STUDIO_LOG_MAX, betterStudio, newStudio, studioPoints, studioStars, type StudioLogId, type StudioRecord, type StudioState } from './studioModel'
import { SOAK_SECONDS } from './studioScene'
import '../voyage/voyage.css'
import '../foundry/foundry.css'
import './studio.css'

function Hud({ v, points }: { v: StudioState; points: number }) {
  const stars = studioStars(v).count
  const stage = v.step === 'ask' || v.step === 'done' ? 4 : v.step === 'plate' ? 3 : v.step === 'close' ? 2 : v.step === 'meet' ? 0 : 1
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
          <dt>{t.stampMeter}</dt>
          <dd>{v.step === 'done' ? t.stampYes : t.stampNo}</dd>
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

export function StudioGame({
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
  record: StudioRecord | null
  onSimple: () => void
  simpleLabel: string
  simpleHint: string
}) {
  const fades = allFades(def)
  const [v, setV] = useState<StudioState>(() => record?.current ?? newStudio())
  const [best, setBest] = useState(record?.best ?? null)
  const [session, setSession] = useState(savedSession)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [answered, setAnswered] = useState(false)
  /** The soak has finished playing. */
  const [soaked, setSoaked] = useState(record?.current.soaked ?? false)
  const [toast, setToast] = useState('')
  const { play } = useSound()
  const wide = useStageLayout().id === 'wide'
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const layout = STUDIO_LAYOUTS[wide ? 'wide' : 'tall']

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void saveStudio(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = answered ? 'answered' : `${v.step}:${v.beat}:${v.guesses.length}:${v.partFirst.length}:${v.question}`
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

  // The spoons are asked about only after there is something to see.
  useEffect(() => {
    if (!v.soaked || soaked) return
    const timer = window.setTimeout(() => setSoaked(true), still ? 0 : SOAK_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [v.soaked, soaked, still])

  const go = (patch: Partial<StudioState>) => {
    const next = { ...v, ...patch }
    const gain = studioPoints(next, fades) - studioPoints(v, fades)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const step = (patch: Partial<StudioState>) => {
    play('click')
    setReply(null)
    setAnswered(false)
    return go(patch)
  }
  const wrong = (patch: Partial<StudioState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setV({ ...v, ...patch })
  }
  const right = (patch: Partial<StudioState>, text: string) => {
    play('chime')
    setReply({ ok: true, text })
    return go({ ...patch, missed: false })
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  /* ---------- Spoons and places ---------- */
  const put = (id: SetupId) => {
    if (v.placed.includes(id)) return
    play('canoe')
    go({ placed: [...v.placed, id] })
  }
  const { drag, start } = useDrag((_, target) => {
    if (v.step === 'test' && SETUPS.includes(target as SetupId)) put(target as SetupId)
  })
  const free = SETUPS.filter((id) => !v.placed.includes(id))
  const looking = v.step === 'test' && soaked && v.lookFirst.length < SETUPS.length ? SETUPS[v.lookFirst.length]! : null
  const seen = (id: SetupId) => (fades[SETUPS.indexOf(id)] ? t.seen.faded : t.seen.dark)
  const cloth = layout.cloth
  const spots: Spot[] = v.step !== 'test' ? [] : [
    ...(free.length === 0 ? [] : [{
      key: 'spoon',
      x: cloth.x + cloth.w / 2,
      y: cloth.y,
      w: cloth.w,
      h: cloth.h,
      title: t.spoon,
      label: t.spoonTap,
      drag: 'spoon',
      onTap: () => put(free[0]!),
    } satisfies Spot]),
    ...SETUPS.map((id): Spot => {
      const at = layout.rest[id]
      const h = layout.spoon * 0.56
      const empty = !v.placed.includes(id)
      return {
        key: id,
        x: at.x,
        y: at.y - h / 2,
        w: layout.spoon * 1.1,
        h,
        title: setupNames[id],
        note: empty ? t.empty : '',
        label: empty ? t.placeTap(setupNames[id]) : setupNames[id],
        state: looking === id ? 'picked' : undefined,
        sight: soaked ? seen(id) : undefined,
        drop: empty ? id : undefined,
        onTap: empty ? () => put(id) : undefined,
      }
    }),
  ]
  const mode = v.step === 'meet' ? 'story' : v.step === 'close' ? 'close' : v.step === 'plate' || v.step === 'ask' ? 'plate' : v.step === 'done' ? 'done' : 'bench'

  const logTable = (inline: boolean) => (
    <div className={`foundry-rank studio-log${inline ? ' is-inline' : ''}`}>
      <h3>{t.panelLog}</h3>
      <table>
        <thead><tr><th scope="col">{t.panelPlace}</th><th scope="col">{t.panelGuess}</th><th scope="col">{t.panelSeen}</th></tr></thead>
        <tbody>
          {SETUPS.map((id, i) => (
            <tr key={id} data-full={i < v.lookFirst.length}>
              <th scope="row">{setupNames[id]}</th>
              <td>{v.guesses[i] === undefined ? '–' : v.guesses[i] ? t.guess.yes : t.guess.no}</td>
              <td>{i < v.lookFirst.length ? seen(id) : '–'}</td>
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
  /** One of Nanah's own questions: a miss explains, a hit moves on. */
  const ask = (q: StudioQuestion, onRight: () => Partial<StudioState>) => choices(q.choices, (id) => {
    const c = q.choices.find((x) => x.id === id)!
    if (id !== q.answer) {
      wrong({ missed: true }, c.feedback)
      return
    }
    setAnswered(true)
    right(onRight(), c.feedback)
  })
  const logBox = (id: StudioLogId, label: string, hint: string) => (
    <div className="voyage-log">
      <label htmlFor="studio-log"><strong>{t.logTitle}</strong> {label}</label>
      <textarea
        id="studio-log"
        key={id}
        rows={3}
        maxLength={STUDIO_LOG_MAX}
        placeholder={hint}
        aria-describedby="studio-log-left"
        value={v.log[id] ?? ''}
        onChange={(e) => setV({ ...v, log: { ...v.log, [id]: e.target.value } })}
      />
      <span id="studio-log-left">{t.logLeft(STUDIO_LOG_MAX - (v.log[id]?.length ?? 0))}</span>
    </div>
  )
  const finish = () => {
    const next = step({ step: 'done' })
    play('chime')
    setBest((b) => betterStudio(b, next, fades))
  }

  if (v.step === 'meet') {
    const first = v.beat === 0
    mood = first ? 'happy' : 'thinking'
    title = first ? t.welcomeTitle : t.puzzleTitle
    body = (
      <>
        <p>{first ? t.welcome : t.puzzle}</p>
        <div className="voyage-row">
          {!first && <button type="button" className="voyage-alt" onClick={() => step({ beat: 0 })}>{t.back}</button>}
          {first ? primary(t.begin, () => step({ beat: 1 })) : primary(t.toPredict, () => step({ step: 'predict' }))}
        </div>
      </>
    )
  } else if (v.step === 'predict') {
    mood = 'thinking'
    title = t.predictTitle
    const id = SETUPS[v.guesses.length]
    body = id ? (
      <>
        {v.guesses.length === 0 && <p>{t.predictIntro}</p>}
        <p id="voyage-question"><strong>{t.predictAsk[id]}</strong></p>
        {choices([{ id: 'yes', text: t.yes }, { id: 'no', text: t.no }], (x) => {
          play('click')
          go({ guesses: [...v.guesses, x === 'yes'] })
        }, true)}
      </>
    ) : (
      <>
        <p role="status">{t.predictDone}</p>
        <div className="voyage-row">{primary(t.toTest, () => step({ step: 'test' }))}</div>
      </>
    )
  } else if (v.step === 'test') {
    if (!reply) mood = 'thinking'
    title = t.testTitle
    const looked = v.lookFirst.length === SETUPS.length
    body = (
      <>
        {!v.soaked && <p>{t.place}</p>}
        {!v.soaked && free.length === 0 && <div className="voyage-row">{primary(t.startTimer, () => step({ soaked: true }))}</div>}
        {v.soaked && !soaked && <p role="status">{t.soaking}</p>}
        {replyBox}
        {looking && (
          <>
            <p id="voyage-question"><strong>{t.look(setupNames[looking])}</strong></p>
            {choices([{ id: 'dark', text: t.dark }, { id: 'faded', text: t.faded }], (x) => {
              if ((x === 'faded') !== fades[SETUPS.indexOf(looking)]) wrong({ missed: true }, t.lookWrong)
              else right({ lookFirst: [...v.lookFirst, !v.missed] }, t.lookRight[looking])
            }, true)}
          </>
        )}
        {looked && v.mitts === null && (
          <>
            <p id="voyage-question"><strong>{t.mittsAsk}</strong></p>
            {choices(t.mittsChoices, (x) => (x === 'mitts' ? right({ mitts: !v.missed }, t.mittsRight) : wrong({ missed: true }, x === 'hands' ? t.mittsHands : t.mittsTowel)), true)}
          </>
        )}
        {v.mitts !== null && (
          <>
            {logBox('tests', t.logTests, t.logTestsHint)}
            <div className="voyage-row">{primary(t.toClose, () => {
              if (!v.log.tests?.trim()) {
                play('knock')
                setReply({ ok: false, text: t.logNeeded })
                document.getElementById('studio-log')?.focus()
                return
              }
              const next = commitSpoons(def, session, v)
              if (next) keep(next)
              step({ step: 'close' })
            })}</div>
          </>
        )}
        {!wide && logTable(true)}
        <p className="voyage-small">{t.virtual}</p>
      </>
    )
  } else if (v.step === 'close') {
    if (!reply) mood = 'thinking'
    title = t.closeTitle
    const n = v.partFirst.length
    const over = n >= partQuestions.length
    const q = partQuestions[Math.max(0, Math.min(partQuestions.length - 1, answered ? n - 1 : n))]!
    body = over && !answered ? (
      <div className="voyage-row">{primary(t.toPlate, () => step({ step: 'plate' }))}</div>
    ) : (
      <>
        <p id="voyage-question"><strong>{q.prompt}</strong></p>
        {!answered && ask(q, () => ({ partFirst: [...v.partFirst, !v.missed] }))}
        {replyBox}
        {answered && <div className="voyage-row">{primary(over ? t.toPlate : t.next, () => step(over ? { step: 'plate' } : {}))}</div>}
      </>
    )
  } else if (v.step === 'plate') {
    if (!reply) mood = 'thinking'
    title = t.plateTitle
    body = v.plate === null ? (
      <>
        <p>{t.plate}</p>
        <p id="voyage-question"><strong>{plateQuestion.prompt}</strong></p>
        {ask(plateQuestion, () => ({ plate: !v.missed }))}
        {replyBox}
      </>
    ) : (
      <>
        {replyBox}
        <p>{t.plateDone}</p>
        {logBox('plate', t.logPlate, t.logPlateHint)}
        <div className="voyage-row">{primary(t.toAsk, () => {
          keep(saveStudioLog(def, session, v))
          step({ step: 'ask' })
        })}</div>
      </>
    )
  } else if (v.step === 'ask') {
    const all = def.explanation
    const at = Math.max(0, Math.min(all.length - 1, answered ? v.question - 1 : v.question))
    const item = all[at]!
    title = t.questionTitle(at + 1, all.length)
    const last = v.question >= all.length
    body = last && !answered ? (
      <div className="voyage-row">{primary(t.toDone, finish)}</div>
    ) : (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!answered && item.kind === 'single' && choices(shuffled(item), (id) => {
          keep(answerStudio(def, session, item.id, [id]))
          if (id === item.correctChoiceId) {
            setAnswered(true)
            right({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed] }, item.feedbackCorrect ?? '')
          } else wrong({ missed: true }, `${item.choices.find((x) => x.id === id)?.feedback ?? item.feedbackIncorrect} ${t.hint}: ${item.hint}`)
        })}
        {replyBox}
        {answered && <div className="voyage-row">{primary(last ? t.toDone : t.next, () => (last ? finish() : void step({})))}</div>}
      </>
    )
  } else {
    mood = 'happy'
    const stars = studioStars(v)
    title = t.endTitle
    body = (
      <>
        <p>{t.end}</p>
        <section className="studio-stamp" aria-labelledby="studio-stamp-title">
          <p>{t.stampFrom}</p>
          <h3 id="studio-stamp-title">{t.stampTitle}</h3>
          <p><strong>{t.stampBy}</strong></p>
        </section>
        <p className="voyage-small">{t.stampNote}</p>
        <p>{t.keep}</p>
        <ul className="voyage-result">
          {(['finish', 'mitts', 'questions'] as const).map((k) => (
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
            {(['tests', 'plate'] as const).filter((id) => v.log[id]?.trim()).map((id) => <li key={id}><strong>{t.logNames[id]}:</strong> {v.log[id]}</li>)}
          </ul>
        </div>
        <p className="voyage-small">{evaluateCompletion(def, session).complete ? t.labDone : t.labOpen}</p>
        <div className="voyage-row">
          <a className="voyage-go" href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button type="button" className="voyage-alt" onClick={() => {
            play('click')
            setReply(null)
            setSoaked(false)
            setV(newStudio())
          }}>{t.again}</button>
        </div>
      </>
    )
  }

  const flowing = v.partFirst.length > 0
  return (
    <main className="voyage foundry studio" data-step={v.step} data-still={still}>
      <Hud v={v} points={studioPoints(v, fades)} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        loading={t.loading}
        noGraphics={t.noGraphics}
        dragStart={start}
        view={{
          scene: 'studio',
          mode,
          beat: v.beat,
          placed: v.placed,
          soaked: v.soaked,
          bright: SETUPS.filter((_, i) => fades[i]),
          asking: looking,
          waiting: free.length - (drag ? 1 : 0),
          shown: mode === 'close' ? flowing : v.plate !== null,
        }}
      >
        {mode === 'bench' && wide && (
          <div className="foundry-signs">
            <strong>{t.cluesTitle}</strong>
            {t.clues.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {wide && v.step === 'test' && logTable(false)}
        {mode === 'close' && (
          <>
            <p className="studio-label is-bath">{t.labels.bath}</p>
            <p className="studio-label is-foil">{t.labels.foil}</p>
            <p className="studio-label is-silver">{t.labels.silver}</p>
            {!flowing && <p className="studio-label is-tarnish">{t.labels.tarnish}</p>}
          </>
        )}
        {mode === 'plate' && (
          <>
            <p className="studio-label is-plate">{t.plateLabel}</p>
            <p className="studio-label is-signal">{v.plate === null ? t.signalBefore : t.signalAfter}</p>
          </>
        )}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who="nanah" mood={mood} />
          <span aria-hidden="true">{t.nanah}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      <p className="voyage-foot">
        <button type="button" className="voyage-alt" onClick={onSimple}>{simpleLabel}</button> <span>{simpleHint}</span>
      </p>
      {drag && <span className="foundry-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{t.spoon}</span>}
    </main>
  )
}
