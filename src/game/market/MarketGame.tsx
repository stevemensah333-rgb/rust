// Experiment 4 as a game: the market stall. Like the games before it, it keeps
// its own story progress and rewards, and every piece of lab evidence goes
// through the session reducer (marketEvidence.ts), so there is one investigation.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import { canSteps, liquidNames, marketText as t, sights, type CanStep, type LiquidId, type SightId } from '../../content/exp4Market'
import type { ExperimentDefinition } from '../../content/types'
import { saveExperimentSession } from '../../data/experimentSessions'
import { saveMarket } from '../../data/markets'
import { evaluateCompletion } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'
import { useDrag } from '../foundry/useDrag'
import { Speaker } from '../voyage/Speaker'
import { shuffled } from '../voyage/shuffled'
import { Stage, useMedia, useStageLayout, type Spot } from '../voyage/Stage'
import { friendsBadge, friendsPhoto } from './marketArt'
import { answerMarket, commitStrips, hardestOf, saveMarketLog, sightOf } from './marketEvidence'
import { MARKET_LAYOUTS } from './marketLayout'
import {
  LIQUIDS,
  MARKET_LOG_MAX,
  betterMarket,
  marketPoints,
  marketReached,
  marketStars,
  newMarket,
  type MarketLogId,
  type MarketRecord,
  type MarketState,
} from './marketModel'
import { DIP_SECONDS, MELT_SECONDS } from './marketScene'
import '../voyage/voyage.css'
import '../foundry/foundry.css'
import './market.css'

/** Buttons for the can, in an order that gives nothing away. */
const CAN_BUTTONS: readonly CanStep[] = ['pour', 'hang', 'sand', 'open']
const SIGHTS: readonly SightId[] = ['dull', 'copper', 'none', 'bubbles']

function Hud({ v, points }: { v: MarketState; points: number }) {
  const stars = marketStars(v).count
  const stage = v.step === 'friends' ? 4 : v.step === 'ask' ? 3 : v.step === 'can' ? 2 : v.step === 'test' ? 1 : 0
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
          <dt>{t.badge}</dt>
          <dd>{v.step === 'friends' ? t.badgeYes : t.badgeNo}</dd>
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

export function MarketGame({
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
  record: MarketRecord | null
  onSimple: () => void
  simpleLabel: string
  simpleHint: string
}) {
  const hardest = hardestOf(def)
  const [v, setV] = useState<MarketState>(() => record?.current ?? newMarket())
  const [best, setBest] = useState(record?.best ?? null)
  const [session, setSession] = useState(savedSession)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [answered, setAnswered] = useState(false)
  /** The liquid whose result has finished showing. */
  const [shown, setShown] = useState<LiquidId | null>(null)
  const [melted, setMelted] = useState(record?.current.can === canSteps.length)
  const [toast, setToast] = useState('')
  const { play } = useSound()
  const wide = useStageLayout().id === 'wide'
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const layout = MARKET_LAYOUTS[wide ? 'wide' : 'tall']
  // The water prediction pays out only once the learner has seen what happened.
  const pointsOf = (s: MarketState) => marketPoints(s.can === canSteps.length && !melted ? { ...s, can: 3 } : s, hardest)

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void saveMarket(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = answered ? 'answered' : `${v.step}:${v.beat}:${v.most}:${v.base}:${v.question}`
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

  // The result is asked about only after there is something to see.
  useEffect(() => {
    if (!v.liquid || shown === v.liquid) return
    const timer = window.setTimeout(() => setShown(v.liquid), still ? 0 : DIP_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [v.liquid, shown, still])
  useEffect(() => {
    if (v.can < canSteps.length || melted) return
    const timer = window.setTimeout(() => {
      setMelted(true)
      const gain = marketPoints(v, hardest) - marketPoints({ ...v, can: 3 }, hardest)
      if (gain > 0) setToast(t.gained(gain))
    }, still ? 0 : MELT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.can, melted, still])

  const go = (patch: Partial<MarketState>) => {
    const next = { ...v, ...patch }
    const gain = pointsOf(next) - pointsOf(v)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const step = (patch: Partial<MarketState>) => {
    play('click')
    setReply(null)
    setAnswered(false)
    return go(patch)
  }
  const wrong = (patch: Partial<MarketState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setV({ ...v, ...patch })
  }
  const right = (patch: Partial<MarketState>, text: string) => {
    play('chime')
    setReply({ ok: true, text })
    return go({ ...patch, missed: false })
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  /* ---------- Jars and the strip ---------- */
  const waiting = v.liquid !== null && !v.recorded.includes(v.liquid)
  const dip = (m: LiquidId) => {
    if (waiting) return
    play('canoe')
    setReply(null)
    setShown(null)
    setV({ ...v, liquid: m, missed: false })
  }
  const { drag, start } = useDrag((id, target) => {
    if (v.step === 'test' && target === 'beaker') dip(id as LiquidId)
  })
  const sight = v.liquid ? sightOf(def, v.liquid) : 'none'
  const mode = v.step === 'meet' ? 'story' : v.step === 'can' || v.step === 'ask' ? 'can' : v.step === 'friends' ? 'friends' : 'bench'
  const dragged = drag?.id as LiquidId | undefined
  const gone = LIQUIDS.filter((m) => m === v.liquid || v.recorded.includes(m) || m === dragged)
  const spots: Spot[] = v.step !== 'test' ? [] : [
    {
      key: 'beaker',
      x: layout.beaker.x,
      y: layout.beaker.y - layout.beaker.h * 1.04,
      w: layout.beaker.w * 1.08,
      h: layout.beaker.h * 1.06,
      title: v.liquid ? liquidNames[v.liquid] : t.beaker,
      note: v.liquid ? '' : t.beakerEmpty,
      label: t.beaker,
      sight: v.liquid && shown === v.liquid ? `${t.bare}: ${t.sight[sight]}` : undefined,
      drop: waiting || v.recorded.length === LIQUIDS.length ? undefined : 'beaker',
    },
    ...(waiting ? [] : LIQUIDS.filter((m) => m === dragged || !gone.includes(m)).map((m): Spot => ({
      key: m,
      x: layout.tray[m].x - layout.cell.left + layout.cell.w / 2,
      y: layout.tray[m].y - layout.cell.h + 3,
      w: layout.cell.w,
      h: layout.cell.h,
      title: liquidNames[m],
      label: `${liquidNames[m]}: ${t.pour(liquidNames[m])}`,
      drag: m,
      onTap: () => dip(m),
    }))),
  ]

  const logTable = (inline: boolean) => (
    <div className={`foundry-rank market-log${inline ? ' is-inline' : ''}`}>
      <h3>{t.panelLog}</h3>
      <table>
        <thead><tr><th scope="col">{t.panelLiquid}</th><th scope="col">{t.panelBare}</th></tr></thead>
        <tbody>
          {LIQUIDS.map((m) => (
            <tr key={m} data-full={v.recorded.includes(m)}>
              <th scope="row">{liquidNames[m]}</th>
              <td>{v.recorded.includes(m) ? sights[sightOf(def, m)].short : '–'}</td>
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
  const logBox = (id: MarketLogId, label: string, hint: string) => (
    <div className="voyage-log">
      <label htmlFor="market-log"><strong>{t.logTitle}</strong> {label}</label>
      <textarea
        id="market-log"
        key={id}
        rows={3}
        maxLength={MARKET_LOG_MAX}
        placeholder={hint}
        aria-describedby="market-log-left"
        value={v.log[id] ?? ''}
        onChange={(e) => setV({ ...v, log: { ...v.log, [id]: e.target.value } })}
      />
      <span id="market-log-left">{t.logLeft(MARKET_LOG_MAX - (v.log[id]?.length ?? 0))}</span>
    </div>
  )
  const finish = () => {
    const next = step({ step: 'friends' })
    play('chime')
    setBest((b) => betterMarket(b, next, hardest))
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
          {first ? primary(t.begin, () => step({ beat: 1 })) : primary(t.toSand, () => step({ step: 'sand' }))}
        </div>
      </>
    )
  } else if (v.step === 'sand') {
    title = t.sandTitle
    body = (
      <>
        <p role="status">{v.sanded ? t.sanded : t.sand}</p>
        <div className="voyage-row">{v.sanded ? primary(t.toPredict, () => step({ step: 'predict' })) : primary(t.sandGo, () => {
          play('canoe')
          go({ sanded: true })
        })}</div>
      </>
    )
  } else if (v.step === 'predict') {
    mood = 'thinking'
    title = t.predictTitle
    body = v.most === null ? (
      <>
        <p id="voyage-question">{t.predictMost}</p>
        {choices(LIQUIDS.map((m) => ({ id: m, text: liquidNames[m] })), (id) => {
          play('click')
          go({ most: id as LiquidId })
        }, true)}
      </>
    ) : v.base === null ? (
      <>
        <p id="voyage-question">{t.predictBase}</p>
        {choices([{ id: 'yes', text: t.predictYes }, { id: 'no', text: t.predictNo }], (id) => {
          play('click')
          go({ base: id === 'yes' })
        }, true)}
      </>
    ) : (
      <>
        <p role="status">{t.predictDone}</p>
        <div className="voyage-row">{primary(t.toTest, () => step({ step: 'test' }))}</div>
      </>
    )
  } else if (v.step === 'test') {
    const all = v.recorded.length === LIQUIDS.length
    const m = v.liquid
    if (!reply) mood = 'thinking'
    title = t.testTitle
    body = (
      <>
        {!waiting && !all && <p>{t.test}</p>}
        {waiting && m && (shown === m ? (
          <>
            <p id="voyage-question"><strong>{t.look(liquidNames[m])}</strong></p>
            {choices(SIGHTS.map((id) => ({ id, text: sights[id].text })), (id) => {
              if (id !== sight) {
                wrong({ missed: true }, t.lookWrong)
                return
              }
              const s = sights[sight]
              right({ recorded: [...v.recorded, m], lookFirst: [...v.lookFirst, !v.missed] }, t.lookRight(liquidNames[m], s.text, s.coated))
            }, true)}
          </>
        ) : <p role="status">{t.watching} {t.speeded}</p>)}
        {replyBox}
        {all && <p>{t.testDone}</p>}
        {all && logBox('tests', t.logTests, t.logTestsHint)}
        <div className="voyage-row">
          {all && primary(t.toLiner, () => {
            if (!v.log.tests?.trim()) {
              play('knock')
              setReply({ ok: false, text: t.logNeeded })
              document.getElementById('market-log')?.focus()
              return
            }
            const next = commitStrips(def, session, v)
            if (next) keep(next)
            step({ step: 'can', liquid: null })
          })}
          <span className="voyage-count">{t.testCount(v.recorded.length)}</span>
        </div>
        {!wide && logTable(true)}
        <p className="voyage-small">{t.testVirtual}</p>
      </>
    )
  } else if (v.step === 'can') {
    if (!reply) mood = 'thinking'
    title = t.canTitle
    const act = (id: CanStep) => {
      const due = canSteps[v.can]
      if (id === due) {
        play('canoe')
        setReply(t.canDone[id] ? { ok: true, text: t.canDone[id] } : null)
        go({ can: v.can + 1 })
      } else if (id === 'pour' && v.can < 2) wrong({ safe: false }, t.canUnsafe)
      else wrong({}, id === 'pour' ? t.canHangFirst : id === 'hang' ? t.canSealedHang : t.canSandEarly)
    }
    body = v.can < 3 ? (
      <>
        <p className="voyage-small"><strong>{t.canWarn}</strong></p>
        {replyBox}
        <p id="voyage-question">{v.can === 0 ? t.canStart : t.canNext}</p>
        {choices(CAN_BUTTONS.filter((id) => canSteps.indexOf(id) >= v.can).map((id) => ({ id, text: t.canButtons[id] })), (id) => act(id as CanStep), true)}
      </>
    ) : v.can === 3 ? (
      <>
        <p className="voyage-small"><strong>{t.canWarn}</strong></p>
        {v.water === null ? (
          <>
            {replyBox}
            <p id="voyage-question">{t.waterAsk}</p>
            {choices(t.waterChoices, (id) => {
              play('click')
              setReply(null)
              go({ water: id as MarketState['water'] })
            })}
          </>
        ) : (
          <>
            <p role="status">{t.waterReady}</p>
            <div className="voyage-row">{primary(t.canButtons.pour, () => act('pour'))}</div>
          </>
        )}
      </>
    ) : !melted ? <p role="status">{t.waterWait}</p> : (
      <>
        <p role="status"><strong>{v.water === 'stays' ? t.waterRight : t.waterWrong}</strong> {t.waterShown}</p>
        {v.salt === null && (
          <>
            <p id="voyage-question"><strong>{t.saltAsk}</strong></p>
            {choices([t.saltChoices[1], t.saltChoices[0], t.saltChoices[2]], (id) => {
              const c = t.saltChoices.find((x) => x.id === id)!
              if (id === 'chloride') right({ salt: !v.missed }, c.feedback)
              else wrong({ missed: true }, c.feedback)
            })}
          </>
        )}
        {replyBox}
        {v.salt !== null && (
          <>
            {logBox('liner', t.logLiner, t.logLinerHint)}
            <div className="voyage-row">{primary(t.toAsk, () => {
              keep(saveMarketLog(def, session, v))
              step({ step: 'ask', missed: false })
            })}</div>
          </>
        )}
      </>
    )
  } else if (v.step === 'ask') {
    const all = def.explanation
    const at = Math.max(0, Math.min(all.length - 1, answered ? v.question - 1 : v.question))
    const item = all[at]!
    title = t.questionTitle(at + 1, all.length)
    const last = v.question >= all.length
    body = last && !answered ? (
      <div className="voyage-row">{primary(t.toFriends, finish)}</div>
    ) : (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!answered && item.kind === 'single' && choices(shuffled(item), (id) => {
          keep(answerMarket(def, session, item.id, [id]))
          if (id === item.correctChoiceId) {
            setAnswered(true)
            right({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed] }, item.feedbackCorrect ?? '')
          } else wrong({ missed: true }, `${item.choices.find((x) => x.id === id)?.feedback ?? item.feedbackIncorrect} ${t.hint}: ${item.hint}`)
        })}
        {replyBox}
        {answered && <div className="voyage-row">{primary(last ? t.toFriends : t.next, () => (last ? finish() : void step({})))}</div>}
      </>
    )
  } else {
    mood = 'happy'
    const stars = marketStars(v)
    title = t.endTitle
    body = (
      <>
        <p>{t.end}</p>
        <p>{t.endGift}</p>
        <div className="market-awards">
          <figure className="market-photo">
            <img src={friendsPhoto} alt={t.photoAlt} width="360" height="250" />
            <figcaption>{t.photoTitle}</figcaption>
          </figure>
          <section className="market-badge" aria-labelledby="market-badge-title">
            <img src={friendsBadge} alt="" width="180" height="200" />
            <div>
              <h3 id="market-badge-title">{t.badgeTitle}</h3>
              <p>{t.badgeFor}</p>
              <p className="voyage-small">{t.badgeNote}</p>
            </div>
          </section>
        </div>
        <ul className="voyage-result">
          {(['finish', 'safe', 'questions'] as const).map((k) => (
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
            {(['tests', 'liner'] as const).filter((id) => v.log[id]?.trim()).map((id) => <li key={id}><strong>{t.logNames[id]}:</strong> {v.log[id]}</li>)}
          </ul>
        </div>
        <p className="voyage-small">{evaluateCompletion(def, session).complete ? t.labDone : t.labOpen}</p>
        <div className="voyage-row">
          <a className="voyage-go" href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button type="button" className="voyage-alt" onClick={() => {
            play('click')
            setReply(null)
            setShown(null)
            setMelted(false)
            setV(newMarket())
          }}>{t.again}</button>
        </div>
      </>
    )
  }

  return (
    <main className="voyage foundry market" data-step={v.step} data-still={still}>
      <Hud v={v} points={pointsOf(v)} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        loading={t.loading}
        noGraphics={t.noGraphics}
        dragStart={start}
        view={{
          scene: 'market',
          mode,
          beat: v.beat,
          sanded: v.sanded,
          liquid: v.liquid,
          sight,
          coatedToo: v.liquid !== null && sightOf(def, v.liquid, 'lined') === 'bubbles',
          gone,
          can: v.can,
        }}
      >
        {mode === 'bench' && wide && (
          <div className="foundry-signs">
            <strong>{t.cluesTitle}</strong>
            {t.clues.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {mode === 'bench' && v.sanded && marketReached(v, 'predict') && (
          <>
            <p className="market-label is-coated">{t.coated}</p>
            <p className="market-label is-bare">{t.bare}</p>
          </>
        )}
        {wide && (v.step === 'test' || v.step === 'can' || v.step === 'ask') && logTable(false)}
        {mode === 'can' && v.can === canSteps.length && melted && (
          <>
            <p className="market-label is-liner">{t.labels.liner}</p>
            <p className="market-label is-water">{t.labels.water}</p>
            <p className="market-label is-copper">{t.labels.copper}</p>
          </>
        )}
        {mode === 'friends' && <p className="market-label market-sign">{t.sign}</p>}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who="kwabena" mood={mood} />
          <span aria-hidden="true">{t.kwabena}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      <p className="voyage-foot">
        <button type="button" className="voyage-alt" onClick={onSimple}>{simpleLabel}</button> <span>{simpleHint}</span>
      </p>
      {drag && <span className="foundry-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{liquidNames[drag.id as LiquidId]}</span>}
    </main>
  )
}
