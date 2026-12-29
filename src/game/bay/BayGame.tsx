// Experiment 3 as a game: the electrical bay. Like the voyage and the foundry,
// it keeps its own story progress and rewards, and every piece of lab evidence
// goes through the session reducer (bayEvidence.ts), so there is one investigation.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import { BEACON_VOLTS, bayText as t, caseNames, cases, introBeats, sampleNames, seriesSteps, type RankedId, type SampleId } from '../../content/exp3Bay'
import { experimentDefFor } from '../../content/experimentDefs'
import type { ExperimentDefinition } from '../../content/types'
import { saveBay } from '../../data/bays'
import { db } from '../../data/db'
import { saveExperimentSession } from '../../data/experimentSessions'
import { loadFoundry } from '../../data/foundries'
import { loadVoyage } from '../../data/voyages'
import { evaluateCompletion } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'
import { placeMetal } from '../foundry/foundryModel'
import { STRIP_H } from '../foundry/foundryLayout'
import { useDrag } from '../foundry/useDrag'
import { Speaker } from '../voyage/Speaker'
import { shuffled } from '../voyage/shuffled'
import { Stage, useMedia, useStageLayout, type Spot } from '../voyage/Stage'
import { answerBay, commitTests, saveBayLog, voltsOf } from './bayEvidence'
import { BAY_LAYOUTS } from './bayLayout'
import {
  BAY_LOG_MAX,
  RANKED,
  SAMPLES,
  bayPay,
  bayPoints,
  bayReached,
  bayStars,
  beaconLit,
  betterBay,
  newBay,
  orangesOf,
  voltsRight,
  type BayLogId,
  type BayRecord,
  type BayState,
} from './bayModel'
import '../voyage/voyage.css'
import '../foundry/foundry.css'
import './bay.css'

/** Voltage choices for "how much will n oranges give?", in oranges' worth. */
const GUESSES: Readonly<Record<number, readonly number[]>> = { 2: [1, 2, 0.5], 3: [3, 1, 2], 4: [2, 4, 3] }

function Hud({ v }: { v: BayState }) {
  const points = bayPoints(v)
  const stars = bayStars(v).count
  const stage = v.step === 'paid' ? 4 : bayReached(v, 'cases') ? 3 : bayReached(v, 'series') ? 2 : bayReached(v, 'rank') ? 1 : 0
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
          <dt>{t.pay}</dt>
          <dd>{t.money(bayPay(v).total)}</dd>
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

/** The learner's class nickname and best points from the first two games, for the certificate. */
function useCertificate(profileId: string, on: boolean) {
  const [found, setFound] = useState<{ name: string | null; before: number }>({ name: null, before: 0 })
  useEffect(() => {
    if (!on) return
    let live = true
    void Promise.all([
      profileId === 'explore' ? null : db.profiles.get(profileId).catch(() => null),
      loadVoyage(profileId, experimentDefFor('corrosion-exposure')!),
      loadFoundry(profileId, experimentDefFor('mr-copper-miss-sulfate')!),
    ]).then(([p, one, two]) => {
      if (live) setFound({ name: p?.nickname ?? null, before: (one?.best?.points ?? 0) + (two?.best?.points ?? 0) })
    })
    return () => {
      live = false
    }
  }, [profileId, on])
  return found
}

export function BayGame({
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
  record: BayRecord | null
  onSimple: () => void
  simpleLabel: string
  simpleHint: string
}) {
  const [v, setV] = useState<BayState>(() => record?.current ?? newBay())
  const [best, setBest] = useState(record?.best ?? null)
  const [session, setSession] = useState(savedSession)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [answered, setAnswered] = useState(false)
  const [held, setHeld] = useState<RankedId | null>(null)
  const [order, setOrder] = useState<string[]>([])
  const [toast, setToast] = useState('')
  const { play } = useSound()
  const wide = useStageLayout().id === 'wide'
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const layout = BAY_LAYOUTS[wide ? 'wide' : 'tall']
  const cert = useCertificate(profileId, v.step === 'paid')

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void saveBay(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = answered ? 'answered' : `${v.step}:${v.beat}:${v.anode}:${v.series}:${v.caseAt}:${v.question}`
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

  const go = (patch: Partial<BayState>) => {
    const next = { ...v, ...patch }
    const gain = bayPoints(next) - bayPoints(v)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const step = (patch: Partial<BayState>) => {
    play('click')
    setReply(null)
    setAnswered(false)
    setHeld(null)
    setOrder([])
    return go(patch)
  }
  const wrong = (patch: Partial<BayState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setV({ ...v, ...patch })
  }
  const right = (patch: Partial<BayState>, text: string) => {
    play('chime')
    setAnswered(true)
    setReply({ ok: true, text })
    return go({ ...patch, missed: false })
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  /* ---------- Strips, leads and the meter ---------- */
  const volts = (m: SampleId) => voltsOf(def, m)
  const show = (m: SampleId) => {
    const x = volts(m)
    return x === null ? t.noReading : t.volts(x)
  }
  const one = volts('Mg') ?? 0
  const reading = v.strip ? voltsOf(def, v.strip, v.reversed) : null
  const say = (m: SampleId) => (m === 'glass' ? t.readingNone : m === 'Cu' ? t.readingZero : t.readingPositive(sampleNames[m], show(m)))
  const put = (m: SampleId) => {
    play('canoe')
    const minus = (voltsOf(def, m, v.reversed) ?? 0) < 0
    setReply(minus ? { ok: false, text: t.negative } : { ok: true, text: say(m) })
    go({ strip: m })
  }
  const swap = () => {
    play('click')
    setReply(v.reversed ? { ok: true, text: t.swapped } : null)
    go({ reversed: !v.reversed })
  }
  const record1 = () => {
    if (!v.strip) return
    play('chime')
    const recorded = [...v.recorded, v.strip]
    const done = recorded.length === SAMPLES.length
    setReply({ ok: true, text: done ? t.testDone : say(v.strip) })
    go({ recorded, flipped: v.reversed ? [...v.flipped, v.strip] : v.flipped })
  }
  const rankAt = (m: RankedId, slot: number) => {
    play('click')
    setHeld(null)
    setReply(null)
    go({ ranking: placeMetal(v.ranking, m, slot) as (RankedId | null)[] })
  }
  const pick = (m: RankedId) => {
    play('click')
    setHeld(held === m ? null : m)
  }
  const { drag, start } = useDrag((id, target) => {
    const [kind, n] = target.split(':')
    if (v.step === 'test' && kind === 'orange') put(id as SampleId)
    if (v.step === 'rank' && kind === 'slot') rankAt(id as RankedId, Number(n))
  })

  const mode = v.step === 'meet' ? 'story' : v.step === 'series' ? 'series' : v.step === 'cases' ? 'case' : v.step === 'paid' ? 'pay' : 'bench'
  const beacon = !beaconLit(v) ? 'off' : v.series === seriesSteps.length ? 'bright' : 'lit'
  const caseIndex = Math.max(0, Math.min(cases.length - 1, answered ? v.caseAt - 1 : v.caseAt))
  const theCase = cases[caseIndex]!
  // The second question on a case follows its first answer, so the picture may already show it.
  const caseShown = answered || caseIndex % 2 === 1 || v.caseAt === cases.length
  const fixed = answered && theCase.id === 'ship-fix'
  const inTray = (m: SampleId) => v.step === 'test' ? m !== v.strip && !v.recorded.includes(m) : v.step === 'rank' ? RANKED.includes(m as RankedId) && !v.ranking.includes(m as RankedId) : true
  const traySpots = v.step !== 'test' && v.step !== 'rank' ? [] : SAMPLES.filter(inTray).map((m): Spot => {
    const at = layout.tray[m]
    const h = STRIP_H * layout.stripScale
    const name = sampleNames[m]
    const ranking = v.step === 'rank'
    return {
      key: `strip-${m}`,
      x: at.x - layout.cell.left + layout.cell.w / 2,
      y: at.y - h - 2,
      w: layout.cell.w,
      h: h + 4,
      title: name,
      note: ranking ? show(m) : undefined,
      label: ranking ? `${name}: ${show(m)}` : `${name}: ${t.put(name)}`,
      state: held === m ? 'picked' : undefined,
      drag: m,
      onTap: () => (ranking ? pick(m as RankedId) : put(m)),
    }
  })
  const spots: Spot[] = mode !== 'bench' ? [] : [
    ...(v.step !== 'test' ? [] : [{
      key: 'orange',
      x: layout.orange.x,
      y: layout.orange.y - layout.orange.r * 1.6,
      w: layout.orange.r * 2.3,
      h: layout.orange.r * 2.6,
      title: v.strip ? sampleNames[v.strip] : t.orange,
      note: v.strip ? '' : t.orangeEmpty,
      label: t.orange,
      drop: 'orange',
    } satisfies Spot]),
    ...traySpots,
  ]

  /** What the meter's screen says, placed over the drawn meter. */
  const meterScreen = (m: { x: number; y: number; w: number; h: number }, text: string) => (
    <p className="bay-meter" style={{ left: `${((m.x + m.w * 0.17) / layout.w) * 100}%`, top: `${((m.y + m.h * 0.107) / layout.h) * 100}%`, width: `${((m.w * 0.66) / layout.w) * 100}%`, height: `${((m.h * 0.2) / layout.h) * 100}%` } as CSSProperties}>
      <span className="rc-visually-hidden">{`${t.meter}: `}</span>{text}
    </p>
  )

  /* ---------- Side panels ---------- */
  const logTable = (inline: boolean) => (
    <div className={`foundry-rank bay-log${inline ? ' is-inline' : ''}`}>
      <h3>{t.panelLog}</h3>
      <table>
        <thead><tr><th scope="col">{t.panelPair}</th><th scope="col">{t.panelVolts}</th></tr></thead>
        <tbody>
          {SAMPLES.map((m) => (
            <tr key={m} data-full={v.recorded.includes(m)}>
              <th scope="row">{sampleNames[m]}</th>
              <td>{v.recorded.includes(m) ? show(m) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  const board = (inline: boolean) => {
    const live = v.step === 'rank'
    return (
      <div className={`foundry-rank${inline ? ' is-inline' : ''}`}>
        <h3>{t.panelRank}</h3>
        <p className="foundry-end">{t.rankMost}</p>
        <ol>
          {v.ranking.map((m, i) => {
            const name = m ? sampleNames[m] : t.rankEmpty
            const inner = <><b aria-hidden="true">{i + 1}</b> <span>{name}</span>{' '}{m && <span className="bay-volts">{show(m)}</span>}</>
            return (
              <li key={i} data-drop={live ? `slot:${i}` : undefined} data-full={m !== null}>
                {live ? (
                  <button
                    type="button"
                    aria-label={`${i + 1} ${name}${m ? ` ${show(m)}` : ''}: ${t.rankPlace(i + 1)}`}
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
        </ol>
        <p className="foundry-end">{t.rankLeast}</p>
      </div>
    )
  }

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
  const logBox = (id: BayLogId, label: string, hint: string) => (
    <div className="voyage-log">
      <label htmlFor="bay-log"><strong>{t.logTitle}</strong> {label}</label>
      <textarea
        id="bay-log"
        key={id}
        rows={3}
        maxLength={BAY_LOG_MAX}
        placeholder={hint}
        aria-describedby="bay-log-left"
        value={v.log[id] ?? ''}
        onChange={(e) => setV({ ...v, log: { ...v.log, [id]: e.target.value } })}
      />
      <span id="bay-log-left">{t.logLeft(BAY_LOG_MAX - (v.log[id]?.length ?? 0))}</span>
    </div>
  )
  const finish = () => {
    const next = step({ step: 'paid' })
    play('chime')
    setBest((b) => betterBay(b, next))
  }

  if (v.step === 'meet') {
    const b = v.beat > 0 ? introBeats[v.beat - 1]! : null
    mood = 'happy'
    title = b ? b.title : t.welcomeTitle
    body = (
      <>
        <p>{b ? b.text : t.welcome}</p>
        {!b && <p>{t.welcomeWhy}</p>}
        <div className="voyage-row">
          {b && <button type="button" className="voyage-alt" onClick={() => step({ beat: v.beat - 1 })}>{t.back}</button>}
          {v.beat < introBeats.length ? primary(b ? t.next : t.begin, () => step({ beat: v.beat + 1 })) : primary(t.toRoll, () => step({ step: 'roll' }))}
          {b && <span className="voyage-count">{t.of(v.beat, introBeats.length)}</span>}
        </div>
      </>
    )
  } else if (v.step === 'roll') {
    title = t.rollTitle
    body = (
      <>
        <p role="status">{v.rolled ? t.rolled : t.roll}</p>
        <p className="voyage-small">{t.virtual}</p>
        <div className="voyage-row">{v.rolled ? primary(t.toPredict, () => step({ step: 'predict' })) : primary(t.rollGo, () => {
          play('canoe')
          go({ rolled: true })
        })}</div>
      </>
    )
  } else if (v.step === 'predict') {
    mood = 'thinking'
    title = t.predictTitle
    body = v.anode === null ? (
      <>
        <p id="voyage-question">{t.predictAnode}</p>
        {choices([{ id: 'sample', text: t.predictSample }, { id: 'copper', text: t.predictCopper }], (id) => {
          play('click')
          go({ anode: id as 'sample' | 'copper' })
        }, true)}
      </>
    ) : v.top === null ? (
      <>
        <p id="voyage-question">{t.predictTop} {t.predictTopHint}</p>
        {choices(RANKED.map((m) => ({ id: m, text: sampleNames[m] })), (id) => {
          play('click')
          go({ top: id as RankedId })
        }, true)}
      </>
    ) : (
      <>
        <p role="status">{t.predictDone}</p>
        <div className="voyage-row">{primary(t.toTest, () => step({ step: 'test' }))}</div>
      </>
    )
  } else if (v.step === 'test') {
    const all = v.recorded.length === SAMPLES.length
    const fresh = v.strip !== null && !v.recorded.includes(v.strip)
    const minus = reading !== null && reading < 0
    if (!reply) mood = 'thinking'
    title = t.testTitle
    body = (
      <>
        {!all && <p>{t.test}</p>}
        {all && !reply && <p>{t.testDone}</p>}
        {replyBox}
        {all && logBox('tests', t.logTests, t.logTestsHint)}
        <div className="voyage-row">
          {fresh && !minus && primary(t.record, record1)}
          {!all && v.strip && (minus ? primary(t.swap, swap) : <button type="button" className="voyage-alt" onClick={swap}>{t.swap}</button>)}
          {all && primary(t.toRank, () => {
            if (!v.log.tests?.trim()) {
              play('knock')
              setReply({ ok: false, text: t.logNeeded })
              document.getElementById('bay-log')?.focus()
              return
            }
            const next = commitTests(def, session, v)
            if (next) keep(next)
            step({ step: 'rank', strip: null })
          })}
          <span className="voyage-count">{t.testCount(v.recorded.length)}</span>
        </div>
        {!wide && logTable(true)}
      </>
    )
  } else if (v.step === 'rank') {
    if (!reply) mood = 'thinking'
    title = t.rankTitle
    body = (
      <>
        <p>{t.rank}</p>
        {!wide && board(true)}
        {logBox('rank', t.logRank, t.logRankHint)}
        {replyBox}
        {v.ranking.every((m) => m !== null) && (
          <div className="voyage-row">
            {primary(t.rankCheck, () => {
              const list = v.ranking as RankedId[]
              const n = voltsRight(list)
              const rankTries = v.rankTries.length < 200 ? [...v.rankTries, list] : v.rankTries
              if (n < 6) {
                wrong({ rankTries }, t.rankWrong(n))
                return
              }
              setHeld(null)
              keep(saveBayLog(def, session, v))
              play('chime')
              setReply({ ok: true, text: t.rankRight })
              go({ rankTries, step: 'series' })
            })}
          </div>
        )}
      </>
    )
  } else if (v.step === 'series') {
    const s = seriesSteps[v.series]
    title = t.seriesTitle
    const onward = primary(v.series >= seriesSteps.length ? t.toCases : t.next, () => step(v.series >= seriesSteps.length ? { step: 'cases' } : {}))
    const win = (text: string) => right({ series: v.series + 1, seriesFirst: [...v.seriesFirst, !v.missed] }, text)
    body = answered || !s ? (
      <>
        {replyBox}
        {!s && <p>{t.seriesNote}</p>}
        <div className="voyage-row">{onward}</div>
      </>
    ) : s.kind === 'connect' ? (
      <>
        <p id="voyage-question">{t.connectAsk}</p>
        {choices([{ id: 'copper', text: t.connectCopper }, { id: 'magnesium', text: t.connectMagnesium }], (id) => (id === 'copper' ? win(t.connectRight) : wrong({ missed: true }, t.connectWrong)), true)}
        {replyBox}
      </>
    ) : (
      <>
        {v.series === 0 && reply?.ok && replyBox}
        {v.series === 0 && <p>{t.seriesWhy(t.volts(one))}</p>}
        <p id="voyage-question"><strong>{t.seriesAsk(s.oranges, t.volts(one))}</strong></p>
        {choices(GUESSES[s.oranges]!.map((k) => ({ id: String(k), text: t.volts(one * k) })), (id) => {
          if (Number(id) !== s.oranges) {
            wrong({ missed: true }, t.seriesWrong)
            return
          }
          const total = one * s.oranges
          win(`${t.seriesNow(s.oranges, t.volts(total))} ${total < BEACON_VOLTS ? t.seriesDark : beaconLit(v) ? t.seriesMore : t.seriesEnough}`)
        }, true)}
        {!(v.series === 0 && reply?.ok) && replyBox}
      </>
    )
  } else if (v.step === 'cases') {
    title = `${caseNames[theCase.scene]}`
    body = v.caseAt >= cases.length && !answered ? (
      <div className="voyage-row">{primary(t.toAsk, () => step({ step: 'ask' }))}</div>
    ) : (
      <>
        <p className="voyage-small">{t.caseTitle(caseIndex + 1)}. {t.caseAdvice}</p>
        <p id="voyage-question">{theCase.prompt}</p>
        {!answered && choices(theCase.choices.map((_, i, all) => all[(i + caseIndex + 1) % all.length]!), (id) => {
          const c = theCase.choices.find((x) => x.id === id)!
          if (id === theCase.answer) right({ caseAt: v.caseAt + 1, caseFirst: [...v.caseFirst, !v.missed] }, c.feedback)
          else wrong({ missed: true }, c.feedback)
        })}
        {replyBox}
        {answered && <div className="voyage-row">{primary(v.caseAt >= cases.length ? t.toAsk : t.next, () => step(v.caseAt >= cases.length ? { step: 'ask' } : {}))}</div>}
      </>
    )
  } else if (v.step === 'ask') {
    const all = def.explanation
    const at = Math.max(0, Math.min(all.length - 1, answered ? v.question - 1 : v.question))
    const item = all[at]!
    title = t.questionTitle(at + 1, all.length)
    const last = v.question >= all.length
    const check = (answer: string[], good: boolean, feedback: string | undefined) => {
      keep(answerBay(def, session, item.id, answer))
      if (good) right({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed] }, item.feedbackCorrect ?? '')
      else wrong({ missed: true }, `${feedback ?? item.feedbackIncorrect} ${t.hint}: ${item.hint}`)
    }
    body = last && !answered ? (
      <div className="voyage-row">{primary(t.toPay, finish)}</div>
    ) : (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!answered && item.kind === 'single' && choices(shuffled(item), (id) => check([id], id === item.correctChoiceId, item.choices.find((x) => x.id === id)?.feedback))}
        {!answered && item.kind === 'sequence' && (
          <>
            <p className="voyage-small">{t.orderHow}</p>
            <div className="voyage-choices bay-order" role="group" aria-labelledby="voyage-question">
              {shuffled(item).map((c) => {
                const n = order.indexOf(c.id)
                return (
                  <button key={c.id} type="button" aria-pressed={n >= 0} onClick={() => {
                    play('click')
                    setReply(null)
                    setOrder(n >= 0 ? order.filter((x) => x !== c.id) : [...order, c.id])
                  }}>
                    <b>{n >= 0 ? n + 1 : '–'}</b> {c.text}
                  </button>
                )
              })}
            </div>
            {order.length === item.choices.length && !reply && <div className="voyage-row">{primary(t.orderCheck, () => {
              const good = item.correctOrder.every((id, i) => order[i] === id)
              check(order, good, undefined)
              if (!good) setOrder([])
            })}</div>}
          </>
        )}
        {replyBox}
        {answered && <div className="voyage-row">{primary(last ? t.toPay : t.next, () => (last ? finish() : void step({})))}</div>}
      </>
    )
  } else {
    mood = 'happy'
    const stars = bayStars(v)
    const pay = bayPay(v)
    title = t.payTitle
    body = (
      <>
        <p>{t.payText}</p>
        <div className="bay-awards">
          <div className="foundry-slip">
            <h3>{t.paySlip}</h3>
            <dl>
              {(['tests', 'rank', 'beacon', 'cases'] as const).map((k) => <div key={k}><dt>{t.payLines[k]}</dt><dd>{t.money(pay[k])}</dd></div>)}
              <div className="is-total"><dt>{t.payTotal}</dt><dd>{t.money(pay.total)}</dd></div>
            </dl>
            <p className="voyage-small">{t.payNote}</p>
          </div>
          <section className="bay-cert" aria-labelledby="bay-cert-title">
            <h3 id="bay-cert-title">{t.certTitle}</h3>
            <p>{t.certTo}</p>
            <p className="bay-cert-name">{cert.name ?? t.certIntern}</p>
            <p>{t.certFor}</p>
            <p className="bay-stamp">{t.certStamp}</p>
            <dl>
              <div><dt>{t.certPoints}</dt><dd>{bayPoints(v)}</dd></div>
              <div><dt>{t.certAll}</dt><dd>{cert.before + (best?.points ?? bayPoints(v))}</dd></div>
            </dl>
            <p className="bay-sign">{t.certSign}</p>
            <p className="voyage-small">{t.certNote}</p>
          </section>
        </div>
        <ul className="voyage-result">
          {(['finish', 'rank', 'cases'] as const).map((k) => (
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
            {(['tests', 'rank'] as const).filter((id) => v.log[id]?.trim()).map((id) => <li key={id}><strong>{t.logNames[id]}:</strong> {v.log[id]}</li>)}
          </ul>
        </div>
        <p className="voyage-small">{evaluateCompletion(def, session).complete ? t.labDone : t.labOpen}</p>
        <div className="voyage-row">
          <a className="voyage-go" href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button type="button" className="voyage-alt" onClick={() => {
            play('click')
            setReply(null)
            setV(newBay())
          }}>{t.again}</button>
        </div>
      </>
    )
  }

  const dragged = drag?.id as SampleId | undefined
  const gone = SAMPLES.filter((m) => !inTray(m) || (m === dragged && traySpots.some((s) => s.drag === m)))
  const benchScreen = v.step !== 'test' || !v.strip ? t.screenEmpty : reading === null ? t.noReading : t.volts(reading)
  const [anodeName, cathodeName] = theCase.scene === 'ship' ? [t.layers.aluminium, t.layers.steel] : [t.layers.iron, t.layers.copper]
  return (
    <main className="voyage foundry bay" data-step={v.step} data-still={still}>
      <Hud v={v} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        loading={t.loading}
        noGraphics={t.noGraphics}
        dragStart={start}
        view={{
          scene: 'bay',
          mode,
          beat: v.beat,
          rolled: v.rolled,
          strip: v.strip,
          gone,
          reversed: v.reversed,
          live: v.step === 'test' && reading !== null && reading !== 0,
          oranges: orangesOf(v),
          beacon,
          site: theCase.scene,
          shown: caseShown,
          fixed,
        }}
      >
        {mode === 'bench' && meterScreen(layout.meter, benchScreen)}
        {mode === 'series' && meterScreen(layout.row.meter, t.volts(one * orangesOf(v)))}
        {(mode === 'bench' || mode === 'series') && wide && (
          <div className="foundry-signs">
            <strong>{t.cluesTitle}</strong>
            {t.clues.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {wide && v.step === 'test' && logTable(false)}
        {wide && (v.step === 'rank' || v.step === 'series' || v.step === 'ask') && board(false)}
        {mode === 'case' && (
          <>
            <p className="bay-label is-water">{theCase.scene === 'ship' ? t.layers.water : t.layers.trapped}</p>
            <p className="bay-label is-left">{anodeName}</p>
            <p className="bay-label is-right">{cathodeName}</p>
            {fixed && <p className="bay-label is-zinc">{t.layers.zinc}</p>}
            {fixed && <p className="bay-label is-mid">{t.layers.newBarrier}</p>}
            {theCase.scene === 'statue' && <p className="bay-label is-mid">{t.layers.barrier}</p>}
          </>
        )}
        {mode === 'pay' && (
          <>
            <p className="foundry-formula foundry-paid">{t.money(bayPay(v).total)}</p>
            <p className="foundry-key is-people"><span>{t.kwesi}</span><span>{t.you}</span></p>
          </>
        )}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who="kwesi" mood={mood} />
          <span aria-hidden="true">{t.kwesi}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      <p className="voyage-foot">
        <button type="button" className="voyage-alt" onClick={onSimple}>{simpleLabel}</button> <span>{simpleHint}</span>
      </p>
      {drag && <span className="foundry-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{sampleNames[drag.id as SampleId]}</span>}
    </main>
  )
}
