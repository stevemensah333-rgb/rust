// Experiment 2 as a game: the foundry. Like the voyage, it keeps its own story
// progress and rewards, and every piece of lab evidence goes through the
// experiment session's reducer (evidence.ts), so there is one investigation.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import {
  HIDDEN_ANSWER,
  beats,
  cards,
  danceEquation,
  foundryText as t,
  hiddenChoices,
  metalNames,
  results,
  sights,
  signs,
  type SignId,
  type SpecimenId,
} from '../../content/exp2Foundry'
import type { ExperimentDefinition, ExplanationItemDef } from '../../content/types'
import { askedItems, saveFoundry } from '../../data/foundries'
import { saveExperimentSession } from '../../data/experimentSessions'
import { evaluateCompletion } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'
import { displacementTraitsFor } from '../../ui/labframe/displacementView'
import { Speaker } from '../voyage/Speaker'
import { shuffled } from '../voyage/shuffled'
import { Stage, useMedia, useStageLayout, type Spot } from '../voyage/Stage'
import { answerLab, commitTubes, outcomeOf, saveLog } from './evidence'
import { FOUNDRY_LAYOUTS, STRIP_H, TUBE_H, TUBE_W } from './foundryLayout'
import {
  FOUNDRY_LOG_MAX,
  SPECIMENS,
  betterFoundry,
  foundryPoints,
  foundryStars,
  newFoundry,
  payOf,
  placeMetal,
  rankedRight,
  reached,
  type FoundryRecord,
  type FoundryState,
  type LogId,
} from './foundryModel'
import { useDrag } from './useDrag'
import '../voyage/voyage.css'
import { useHint } from '../hints'
import './foundry.css'
import { CareerCard } from '../CareerCard'

const WATCH_MS = 10_500
function Hud({ v }: { v: FoundryState }) {
  const points = foundryPoints(v)
  const stars = foundryStars(v).count
  const stage = v.step === 'paid' ? 3 : reached(v, 'story') ? 2 : reached(v, 'rank') ? 1 : 0
  return (
    <header className="voyage-hud">
      <div className="voyage-title">
        <h1>
          <span>{v.hiddenFound ? t.labAfter : t.labBefore}</span> {t.title}
        </h1>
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
          <dt>{t.pay}</dt>
          <dd>{t.money(payOf(v).total)}</dd>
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

export function FoundryGame({
  def,
  profileId,
  session: savedSession,
  record,
}: {
  def: ExperimentDefinition
  profileId: string
  session: ExperimentSessionState
  record: FoundryRecord | null
}) {
  const [v, setV] = useState<FoundryState>(() => record?.current ?? newFoundry())
  const [best, setBest] = useState(record?.best ?? null)
  const hint = useHint(t.hint)
  const [session, setSession] = useState(savedSession)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [review, setReview] = useState<ExplanationItemDef | null>(null)
  /** The card on screen has been answered. */
  const [flipped, setFlipped] = useState(false)
  const [held, setHeld] = useState<SpecimenId | null>(null)
  const [ticks, setTicks] = useState<SignId[]>([])
  const [playing, setPlaying] = useState(false)
  const [run, setRun] = useState(0)
  const [toast, setToast] = useState('')
  const { play } = useSound()
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const wide = useStageLayout().id === 'wide'
  const layout = FOUNDRY_LAYOUTS[wide ? 'wide' : 'tall']
  const asked = useMemo(() => askedItems(def), [def])

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void saveFoundry(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = `${v.step}:${v.beat}:${flipped ? 'answered' : v.card}:${review?.id ?? v.question}`
  const lastPlace = useRef(place)
  useEffect(() => {
    if (lastPlace.current === place) return
    lastPlace.current = place
    // An answered card keeps focus on its result.
    if (flipped) return
    headRef.current?.focus({ preventScroll: true })
    headRef.current?.scrollIntoView({ block: 'nearest' })
  }, [place, flipped])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      setPlaying(false)
      setV((now) => (now.ran ? now : { ...now, ran: true }))
    }, still ? 0 : WATCH_MS)
    return () => window.clearTimeout(timer)
  }, [playing, run, still])

  const go = (patch: Partial<FoundryState>) => {
    const next = { ...v, ...patch }
    const gain = foundryPoints(next) - foundryPoints(v)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const step = (patch: Partial<FoundryState>) => {
    play('click')
    setReply(null)
    setHeld(null)
    return go(patch)
  }
  const wrong = (patch: Partial<FoundryState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setV({ ...v, ...patch })
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  /* ---------- Moving metals about ---------- */
  const load = (m: SpecimenId, tube: number) => {
    play('canoe')
    setHeld(null)
    go({ tubes: placeMetal(v.tubes, m, tube) })
  }
  const rankAt = (m: SpecimenId, slot: number) => {
    play('click')
    setHeld(null)
    setReply(null)
    go({ ranking: placeMetal(v.ranking, m, slot) })
  }
  const pick = (m: SpecimenId) => {
    play('click')
    setHeld(held === m ? null : m)
  }
  const { drag, start } = useDrag((id, target) => {
    const m = id as SpecimenId
    const [kind, n] = target.split(':')
    if (v.step === 'load' && kind === 'tube') load(m, Number(n))
    if (v.step === 'rank' && kind === 'slot') rankAt(m, Number(n))
  })

  const traits = useMemo(() => v.tubes.map((m) => (m ? displacementTraitsFor(m, outcomeOf(def, m)) : undefined)), [def, v.tubes])
  const noting = v.step === 'watch' && v.ran && !playing ? v.notes.findIndex((n) => n === null) : -1
  const asking = v.step === 'predict' ? v.predicted.findIndex((p) => p === null) : -1
  const logged = v.notes.every((n) => n !== null)
  const card = v.step === 'cards' ? cards[flipped ? v.card - 1 : v.card] ?? null : null

  const mode = v.step === 'story' ? 'story' : v.step === 'cards' ? 'card' : v.step === 'paid' ? 'pay' : 'bench'
  const s = layout.tubeScale
  const spots: Spot[] = mode !== 'bench' ? [] : [
    ...v.tubes.map((m, i): Spot => {
      const at = layout.tubes[i]!
      const name = m ? metalNames[m] : t.emptyTube
      const ranking = v.step === 'rank' && wide && m !== null
      return {
        key: `tube-${i}`,
        x: at.x,
        y: at.y - TUBE_H * s,
        w: (TUBE_W + 30) * s,
        h: TUBE_H * s,
        title: m ? name : t.tube(i + 1),
        note: logged && m ? results[m] : m ? t.tube(i + 1) : t.emptyTube,
        sight: m && (v.ran || playing) ? sights[m] : undefined,
        // The label replaces the button's words, so it carries the tube's description too.
        label: ranking ? `${name}: ${results[m]}.${m && (v.ran || playing) ? ` ${sights[m]}` : ''} ${t.rankPick(name)}` : `${m ? name : ''} ${t.tube(i + 1)} ${m ? '' : t.emptyTube}: ${t.dropIn}`.trim(),
        state: ranking && held === m ? 'picked' : undefined,
        drop: v.step === 'load' ? `tube:${i}` : undefined,
        drag: ranking ? m : undefined,
        onTap: v.step === 'load' && held ? () => load(held, i) : ranking ? () => pick(m) : undefined,
      }
    }),
    ...(v.step !== 'load' ? [] : SPECIMENS.filter((m) => !v.tubes.includes(m)).map((m): Spot => {
      const at = layout.tray[m]
      const h = STRIP_H * layout.stripScale
      return {
        key: `strip-${m}`,
        x: at.x - layout.cell.left + layout.cell.w / 2,
        y: at.y - h - 2,
        w: layout.cell.w,
        h: h + 4,
        title: m,
        note: metalNames[m],
        label: `${m} ${metalNames[m]}: ${t.strip(metalNames[m])}`,
        state: held === m ? 'picked' : undefined,
        drag: m,
        onTap: () => pick(m),
      }
    })),
  ]

  /* ---------- The ranking panel ---------- */
  const board = (inline: boolean) => {
    const live = v.step === 'rank'
    return (
      <div className={`foundry-rank${inline ? ' is-inline' : ''}`}>
        <h3>{t.rankPanel}</h3>
        <p className="foundry-end">{t.rankMost}</p>
        <ol>
          {v.ranking.map((m, i) => {
            const inner = (
              <>
                <b aria-hidden="true">{i + 1}</b> <span>{m ? metalNames[m] : t.rankEmpty}</span>
              </>
            )
            return (
              <li key={i} data-drop={live ? `slot:${i}` : undefined} data-full={m !== null}>
                {live ? (
                  <button
                    type="button"
                    aria-label={`${i + 1} ${m ? metalNames[m] : t.rankEmpty}: ${t.rankPlace(i + 1)}`}
                    aria-pressed={m !== null && held === m}
                    data-drag={m ?? undefined}
                    onPointerDown={m ? (e) => start(e, m) : undefined}
                    onClick={() => (held && held !== m ? rankAt(held, i) : m ? pick(m) : undefined)}
                  >
                    {inner}
                  </button>
                ) : <div>{inner}</div>}
              </li>
            )
          })}
          {reached(v, 'hidden') && (
            <li data-full={v.hiddenFound} className="is-seventh">
              <div><b aria-hidden="true">7</b> <span>{v.hiddenFound ? metalNames.Cu : t.slot7Hint}</span></div>
            </li>
          )}
        </ol>
        <p className="foundry-end">{t.rankLeast}</p>
      </div>
    )
  }
  const showBoard = v.step === 'rank' || v.step === 'hidden' || v.step === 'story' || v.step === 'cards' || v.step === 'ask'

  /* ---------- The talk box ---------- */
  let mood: 'neutral' | 'happy' | 'worried' | 'thinking' = 'neutral'
  let title = ''
  let body: ReactNode = null
  const replyBox = (
    <div role="status" className="voyage-reply-slot">
      {reply && <p className={`voyage-reply${reply.ok ? ' is-ok' : ''}`}>{reply.text}</p>}
    </div>
  )
  const primary = (label: string, onClick: () => void) => <button type="button" className="voyage-go" onClick={onClick}>{label}</button>
  const logBox = (id: LogId, label: string, hint: string) => (
    <div className="voyage-log">
      <label htmlFor="foundry-log"><strong>{t.logTitle}</strong> {label}</label>
      <textarea
        id="foundry-log"
        key={id}
        rows={3}
        maxLength={FOUNDRY_LOG_MAX}
        placeholder={hint}
        aria-describedby="foundry-log-left"
        value={v.log[id] ?? ''}
        onChange={(e) => {
          setV({ ...v, log: { ...v.log, [id]: e.target.value } })
          if (id === 'tubes') setReply(null)
        }}
      />
      <span id="foundry-log-left">{t.logLeft(FOUNDRY_LOG_MAX - (v.log[id]?.length ?? 0))}</span>
    </div>
  )

  /** The report is in: Afua pays the intern. */
  const finish = () => {
    const next = step({ step: 'paid' })
    play('chime')
    setBest((b) => betterFoundry(b, next))
  }

  if (v.step === 'clean') {
    title = t.cleanTitle
    body = (
      <>
        <p>{t.clean}</p>
        <p>{t.cleanWhy}</p>
        <p className="voyage-small">{t.virtual}</p>
        <div className="voyage-row">{primary(t.scrub, () => {
          step({ step: 'load' })
          play('canoe')
        })}</div>
      </>
    )
  } else if (v.step === 'load') {
    const n = v.tubes.filter(Boolean).length
    title = t.loadTitle
    body = (
      <>
        <p>{t.load}</p>
        <div className="voyage-row">
          <span className="voyage-count" role="status">{held ? t.held(metalNames[held]) : t.loadCount(n)}</span>
          {n === 6 && primary(t.toPredict, () => step({ step: 'predict' }))}
        </div>
      </>
    )
  } else if (v.step === 'predict') {
    mood = 'thinking'
    title = t.predictTitle
    const last = asking > 0 ? v.predicted[asking - 1]! : null
    const set = (id: (typeof t.predictChoices)[number]['id'], rest: boolean) => {
      play('click')
      go({ predicted: v.predicted.map((p, i) => (p === null && (i === asking || rest) ? id : p)) })
    }
    body = asking >= 0 ? (
      <>
        <p role="status">{t.predict(asking + 1, metalNames[v.tubes[asking]!])}</p>
        <div className="voyage-choices is-short">
          {t.predictChoices.map((c) => <button key={c.id} type="button" onClick={() => set(c.id, false)}>{c.text}</button>)}
          {last && <button type="button" className="is-quiet" onClick={() => set(last, true)}>{t.predictRest}</button>}
        </div>
      </>
    ) : (
      <>
        <p role="status">{t.predictDone}</p>
        <div className="voyage-row">{primary(t.start, () => {
          step({ step: 'watch' })
          setPlaying(true)
        })}</div>
      </>
    )
  } else if (v.step === 'watch') {
    mood = logged ? 'happy' : 'thinking'
    title = playing ? t.watchTitle : t.noteTitle
    const save = (list: SignId[]) => {
      play('click')
      setTicks([])
      go({ notes: v.notes.map((n, i) => (i === noting ? list : n)) })
    }
    const tick = (id: SignId) =>
      setTicks(ticks.includes(id) ? ticks.filter((x) => x !== id) : id === 'little' ? ['little'] : [...ticks.filter((x) => x !== 'little'), id])
    const again = <button type="button" className="voyage-alt" onClick={() => { setRun((n) => n + 1); setPlaying(true) }}>{t.replay}</button>
    body = playing ? (
      <>
        <p role="status">{t.watching}</p>
        <div className="foundry-timer" key={run} aria-hidden="true"><span /></div>
      </>
    ) : !v.ran ? (
      <div className="voyage-row">{primary(t.start, () => setPlaying(true))}</div>
    ) : noting >= 0 ? (
      <>
        <p id="voyage-question" role="status">{t.note(noting + 1, metalNames[v.tubes[noting]!])}</p>
        <div className="voyage-choices is-short" role="group" aria-labelledby="voyage-question">
          {signs.map((x) => <button key={x.id} type="button" aria-pressed={ticks.includes(x.id)} onClick={() => tick(x.id)}>{ticks.includes(x.id) ? '✓ ' : ''}{x.text}</button>)}
        </div>
        <div className="voyage-row">
          {ticks.length > 0 ? primary(t.record, () => save(ticks)) : <button type="button" className="voyage-alt" onClick={() => save([])}>{t.unsure}</button>}
          {again}
          <span className="voyage-count">{t.recorded(noting)}</span>
        </div>
      </>
    ) : (
      <>
        <p role="status">{t.noteDone}</p>
        {logBox('tubes', t.logTubes, t.logTubesHint)}
        {replyBox}
        <div className="voyage-row">
          {primary(t.toRank, () => {
            if (!v.log.tubes?.trim()) {
              play('knock')
              setReply({ ok: false, text: t.logNeeded })
              document.getElementById('foundry-log')?.focus()
              return
            }
            const next = commitTubes(def, session, v)
            if (next) keep(next)
            step({ step: 'rank' })
          })}
          {again}
        </div>
      </>
    )
  } else if (v.step === 'rank') {
    mood = reply ? 'worried' : 'thinking'
    title = t.rankTitle
    const full = v.ranking.every((m) => m !== null)
    const free = SPECIMENS.filter((m) => !v.ranking.includes(m))
    body = (
      <>
        <p>{t.rank}</p>
        {!wide && free.length > 0 && (
          <div className="voyage-choices is-short foundry-free" role="group" aria-label={t.rankFree}>
            {free.map((m) => <button key={m} type="button" aria-pressed={held === m} data-drag={m} onPointerDown={(e) => start(e, m)} onClick={() => pick(m)}>{metalNames[m]}</button>)}
          </div>
        )}
        {!wide && board(true)}
        {logBox('rank', t.logRank, t.logRankHint)}
        {replyBox}
        {full && (
          <div className="voyage-row">
            {primary(t.rankCheck, () => {
              const order = v.ranking as SpecimenId[]
              const right = rankedRight(order)
              const rankTries = v.rankTries.length < 200 ? [...v.rankTries, order] : v.rankTries
              if (right < 6) {
                wrong({ rankTries }, t.rankWrong(right))
                return
              }
              play('chime')
              const next = go({ rankTries, step: 'hidden' })
              setHeld(null)
              setReply({ ok: true, text: t.rankRight })
              keep(saveLog(def, session, next))
            })}
          </div>
        )}
      </>
    )
  } else if (v.step === 'hidden') {
    mood = v.hiddenFound ? 'happy' : 'thinking'
    title = t.hiddenTitle
    body = (
      <>
        {!v.hiddenFound && reply?.ok && replyBox}
        <p id="voyage-question">{t.hidden}</p>
        {!v.hiddenFound && (
          <div className="voyage-choices is-short" role="group" aria-labelledby="voyage-question">
            {hiddenChoices.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  if (c.id !== HIDDEN_ANSWER) {
                    wrong({ hiddenTries: v.hiddenTries + 1 }, c.feedback)
                    return
                  }
                  play('chime')
                  setReply({ ok: true, text: c.feedback })
                  go({ hiddenFound: true })
                }}
              >
                {c.text}
              </button>
            ))}
          </div>
        )}
        {(v.hiddenFound || !reply?.ok) && replyBox}
        {v.hiddenFound && <div className="voyage-row">{primary(t.toStory, () => step({ step: 'story', beat: 0 }))}</div>}
      </>
    )
  } else if (v.step === 'story') {
    mood = 'happy'
    const b = beats[v.beat]!
    title = b.title
    body = (
      <>
        <p>{b.text}</p>
        {v.beat >= 2 && <p className="foundry-equation">{danceEquation}</p>}
        <div className="voyage-row">
          {v.beat > 0 && <button type="button" className="voyage-alt" onClick={() => step({ beat: v.beat - 1 })}>{t.back}</button>}
          {v.beat < beats.length - 1 ? primary(t.nextBeat, () => step({ beat: v.beat + 1 })) : primary(t.toCards, () => step({ step: 'cards' }))}
          <span className="voyage-count">{t.beatOf(v.beat + 1)}</span>
        </div>
      </>
    )
  } else if (v.step === 'cards' && card) {
    mood = flipped ? 'happy' : reply ? 'worried' : 'thinking'
    title = t.cardTitle(cards.indexOf(card) + 1)
    const answer = (yes: boolean) => {
      if (yes !== (card.deposit !== null)) {
        wrong({ missed: true }, `${t.cardWrong} ${card.hint}`)
        return
      }
      play('chime')
      setFlipped(true)
      setReply({ ok: true, text: `${t.cardRight} ${card.why}` })
      go({ card: v.card + 1, cardFirst: [...v.cardFirst, !v.missed], missed: false })
    }
    body = (
      <>
        <p id="voyage-question">{card.prompt}</p>
        {!flipped && (
          <div className="voyage-choices is-short" role="group" aria-labelledby="voyage-question">
            <button type="button" onClick={() => answer(true)}>{t.cardYes}</button>
            <button type="button" onClick={() => answer(false)}>{t.cardNo}</button>
          </div>
        )}
        {replyBox}
        {flipped && (
          <>
            <p className="foundry-equation">{card.equation}</p>
            <div className="voyage-row">{primary(t.carryOn, () => {
              setFlipped(false)
              step(v.card >= cards.length ? { step: 'ask' } : {})
            })}</div>
          </>
        )}
        {!wide && board(true)}
      </>
    )
  } else if (v.step === 'cards') {
    // Reloaded right after the last card.
    title = t.cardTitle(cards.length)
    body = <div className="voyage-row">{primary(t.carryOn, () => step({ step: 'ask' }))}</div>
  } else if (v.step === 'ask' && (review || asked[v.question])) {
    const item = (review ?? asked[v.question]!) as Extract<ExplanationItemDef, { kind: 'single' }>
    mood = review ? 'happy' : reply ? 'worried' : 'neutral'
    title = t.questionTitle(asked.indexOf(item) + 1, asked.length)
    const answer = (id: string) => {
      const choice = item.choices.find((x) => x.id === id)!
      keep(answerLab(def, session, v, item.id, id))
      if (id === item.correctChoiceId) {
        play('chime')
        setReview(item)
        setReply({ ok: true, text: item.feedbackCorrect ?? '' })
        go({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed], missed: false })
      } else wrong({ missed: true }, `${choice.feedback ?? item.feedbackIncorrect}${hint(item.hint)}`)
    }
    body = (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!review && (
          <div className="voyage-choices" role="group" aria-labelledby="voyage-question">
            {shuffled(item).map((x) => <button key={x.id} type="button" onClick={() => answer(x.id)}>{x.text}</button>)}
          </div>
        )}
        {replyBox}
        {review && <div className="voyage-row">{primary(v.question >= asked.length ? t.toPay : t.carryOn, () => {
          setReview(null)
          if (v.question >= asked.length) finish()
          else step({})
        })}</div>}
      </>
    )
  } else if (v.step === 'ask') {
    title = t.questionTitle(asked.length, asked.length)
    body = <div className="voyage-row">{primary(t.toPay, finish)}</div>
  } else {
    mood = 'happy'
    const stars = foundryStars(v)
    const pay = payOf(v)
    title = t.payTitle
    body = (
      <>
        <p>{t.payText}</p>
        <div className="foundry-slip">
          <h3>{t.paySlip}</h3>
          <dl>
            {(['tests', 'rank', 'hidden', 'cards'] as const).map((k) => (
              <div key={k}><dt>{t.payLines[k]}</dt><dd>{t.money(pay[k])}</dd></div>
            ))}
            <div className="is-total"><dt>{t.payTotal}</dt><dd>{t.money(pay.total)}</dd></div>
          </dl>
          <p className="voyage-small">{t.payNote}</p>
        </div>
        <CareerCard experimentId={def.experimentId} />
        <ul className="voyage-result">
          {(['finish', 'rank', 'cards'] as const).map((k) => (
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
            {(['tubes', 'rank'] as const).filter((id) => v.log[id]?.trim()).map((id) => <li key={id}><strong>{t.logNames[id]}:</strong> {v.log[id]}</li>)}
          </ul>
        </div>
        <p className="voyage-small">{evaluateCompletion(def, session).complete ? t.lab : t.labOpen}</p>
        <div className="voyage-row">
          <a className="voyage-go" href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button
            type="button"
            className="voyage-alt"
            onClick={() => {
              play('click')
              setReply(null)
              setV(newFoundry())
            }}
          >
            {t.again}
          </button>
        </div>
      </>
    )
  }

  const inTube = SPECIMENS.filter((m) => v.tubes.includes(m))
  const dragged = drag?.id as SpecimenId | undefined
  return (
    <main className="voyage foundry" data-step={v.step}>
      <Hud v={v} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        loading={t.loading}
        noGraphics={t.noGraphics}
        dragStart={start}
        view={{
          scene: 'foundry',
          mode,
          clean: v.step !== 'clean',
          tubes: v.tubes,
          traits,
          gone: dragged && v.step === 'load' ? [...inTube, dragged] : inTube,
          held,
          react: playing ? 'play' : v.ran ? 'done' : 'off',
          run,
          focus: noting >= 0 ? noting : asking >= 0 ? asking : null,
          beat: v.beat,
          card,
          shown: flipped,
        }}
      >
        {mode === 'bench' && wide && (
          <div className="foundry-signs">
            <strong>{reached(v, 'rank') ? t.boardAfterTitle : t.boardTitle}</strong>
            {(reached(v, 'rank') ? t.boardAfter : t.board).map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {showBoard && wide && board(false)}
        {mode === 'card' && card && <p className="foundry-formula">{card.reactants}</p>}
        {mode === 'story' && (
          <p className="foundry-key">
            {(['Cu', 'SO4', 'Fe'] as const).filter((x) => x !== 'Fe' || v.beat > 0).map((x) => <span key={x} data-who={x}>{t.names[x]}</span>)}
          </p>
        )}
        {mode === 'pay' && (
          <>
            <p className="foundry-formula foundry-paid">{t.money(payOf(v).total)}</p>
            <p className="foundry-key is-people"><span>{t.afua}</span><span>{t.you}</span></p>
          </>
        )}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who="afua" mood={mood} />
          <span aria-hidden="true">{t.afua}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      {drag && <span className="foundry-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{metalNames[drag.id as SpecimenId]}</span>}
    </main>
  )
}
