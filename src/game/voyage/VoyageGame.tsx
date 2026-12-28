// Experiment 1 as a game. The voyage keeps its own story progress and rewards
// (voyageModel); every piece of lab evidence goes through the experiment
// session's reducer exactly as in the simple version, so completion, the
// notebook and teacher results see one investigation, not two.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ExperimentDefinition, ExplanationItemDef } from '../../content/types'
import { characters } from '../../content/characters'
import {
  bareSteps,
  crew,
  fixes,
  quickNotes,
  threats,
  voyageText as t,
  warmCup,
  type CrewId,
  type FixId,
} from '../../content/exp1Voyage'
import { lookCues } from '../../content/exp1Compare'
import { strings } from '../../content/strings'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import { saveExperimentSession } from '../../data/experimentSessions'
import { saveVoyage } from '../../data/voyages'
import { evaluateCompletion } from '../../sim/completion'
import { experimentReducer, type ExperimentSessionState } from '../../sim/experiment'
import { Bust } from '../../ui/characters/Bust'
import { applyAll, codeAt, comparisonActions } from '../../ui/labframe/compareModel'
import { observationValueText } from '../../ui/labframe/format'
import { STEEL_WOOL_MEDIA } from '../../ui/labframe/steelWoolView'
import { CREW_BOX, CUP_H, CUP_W, crewPlace } from './layout'
import { Stage, useStageLayout, type Spot } from './Stage'
import { HULL, hullPlaces } from './hullScene'
import {
  LOG_MAX,
  betterOf,
  budgetLeft,
  hasLog,
  hullOf,
  isRightThreat,
  newVoyage,
  pointsOf,
  reflectionOf,
  starsOf,
  type VoyageRecord,
  type VoyageState,
} from './voyageModel'
import { GAME_BUDGET, HARBOUR_RESERVE } from '../../content/exp1Voyage'
import './voyage.css'

const liquid = (i: number) => (strings.lab.options as Record<string, string>)[STEEL_WOOL_MEDIA[i]!] ?? ''

/** A fixed, per-question order that does not follow the answer key. */
function shuffled(item: ExplanationItemDef) {
  const weight = (id: string) => [...`${item.id}/${id}`].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)
  return [...item.choices].sort((a, b) => weight(a.id) - weight(b.id))
}

/** Records the four cups as ordinary trials and opens the explanation. Null when the lab refuses. */
export function commitEvidence(def: ExperimentDefinition, session: ExperimentSessionState, v: VoyageState): ExperimentSessionState | null {
  const choice = STEEL_WOOL_MEDIA[v.predicted ?? 0]!
  let s = session
  // A trial left open in the simple version is finished with this prediction first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId: choice }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  const looks = def.looks ?? []
  const done = applyAll(def, s, comparisonActions(def, STEEL_WOOL_MEDIA, choice, v.notes, looks[v.reached]!.minutes))
  if (!done) return null
  // The ship's log is the learner's own reflection: notebook and teacher results already carry it.
  const text = reflectionOf(v, looks.map((l) => l.id), t.logNames, done.reflection)
  const logged = experimentReducer(done, { type: 'setReflection', text }, def)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

function Speaker({ who, mood }: { who: 'ama' | 'captain'; mood: 'neutral' | 'happy' | 'worried' | 'thinking' }) {
  if (who === 'ama') return <Bust expression={mood} title={t.ama} skin={characters[0]!.skin} size={92} />
  return (
    <svg viewBox="0 0 160 180" width="92" height="103.5" role="img" aria-label={t.captain}>
      <path d="M20 180Q22 132 80 128Q138 132 140 180z" fill="var(--ink)" />
      <path d="M58 130L80 156L102 130z" fill="var(--paper)" />
      <path d="M74 142h12l-3 26h-6z" fill="var(--harbour)" />
      {[62, 98].map((x) => <circle key={x} cx={x} cy="166" r="3.5" fill="var(--sand)" />)}
      <rect x="68" y="110" width="24" height="24" rx="6" fill="#5D4037" />
      <ellipse cx="80" cy="84" rx="33" ry="37" fill="#5D4037" />
      <path d="M40 62Q36 32 80 30Q124 32 120 62z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M42 58H118V68Q80 60 42 68z" fill="var(--ink)" />
      <circle cx="80" cy="47" r="7" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx="67" cy="86" r="4" fill="var(--ink)" />
      <circle cx="93" cy="86" r="4" fill="var(--ink)" />
      <g fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round">
        <path d={mood === 'worried' ? 'M59 76L74 71M86 71L101 76' : 'M59 74L74 74M86 74L101 74'} />
        <path d={mood === 'happy' ? 'M69 101Q80 113 91 101' : mood === 'worried' ? 'M70 107Q80 100 90 107' : 'M71 105L89 105'} />
      </g>
    </svg>
  )
}

function Hud({ v }: { v: VoyageState }) {
  const points = pointsOf(v)
  const stars = starsOf(v).count
  const hull = hullOf(v)
  const stage = v.step === 'crew' ? 0 : v.step === 'pour' || v.step === 'predict' || v.step === 'watch' ? 1 : v.step === 'dock' ? 3 : 2
  return (
    <header className="voyage-hud">
      <div className="voyage-title">
        <h1>
          <span>{t.labName}</span> {t.title}
        </h1>
      </div>
      <dl className="voyage-meters">
        <div className="is-points">
          <dt>{t.points}</dt>
          <dd key={points}>{points}</dd>
        </div>
        <div>
          <dt>{t.stars}</dt>
          <dd>
            <span className="rc-visually-hidden">{t.starsText(stars)}</span>
            <span aria-hidden="true" className="voyage-stars">
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < stars ? 'is-on' : ''}>★</span>
              ))}
            </span>
          </dd>
        </div>
        <div>
          <dt>{t.budget}</dt>
          <dd>{t.money(v.step === 'dock' ? budgetLeft(v) : GAME_BUDGET)}</dd>
        </div>
        <div>
          <dt>{t.hull}</dt>
          <dd>
            <span className="rc-visually-hidden">{t.hullText(hull)}</span>
            <span aria-hidden="true" className="voyage-hull">
              <span style={{ width: `${hull}%` }} />
              <b>{hull}%</b>
            </span>
          </dd>
        </div>
      </dl>
      <ol className="voyage-steps" aria-label={t.stepsLabel}>
        {t.steps.map((name, i) => (
          <li key={name} aria-current={i === stage ? 'step' : undefined} className={i < stage ? 'is-done' : undefined}>
            {name}
          </li>
        ))}
      </ol>
    </header>
  )
}

export function VoyageGame({
  def,
  profileId,
  session: savedSession,
  record,
  onSimple,
}: {
  def: ExperimentDefinition
  profileId: string
  session: ExperimentSessionState
  record: VoyageRecord | null
  onSimple: () => void
}) {
  const [v, setV] = useState<VoyageState>(() => record?.current ?? newVoyage())
  const [best, setBest] = useState(record?.best ?? null)
  const [session, setSession] = useState(savedSession)
  const [talk, setTalk] = useState<CrewId | null>(null)
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null)
  /** The question on screen stays up for its feedback after it is counted. */
  const [review, setReview] = useState<ExplanationItemDef | null>(null)
  const [toast, setToast] = useState('')
  /** Which protection the hull close-up is playing. */
  const [guard, setGuard] = useState<FixId | null>(null)
  const [run, setRun] = useState(0)
  const [docked, setDocked] = useState(record?.current.step === 'dock')
  const { play } = useSound()
  const layout = useStageLayout()
  const looks = def.looks ?? []

  const firstSave = useRef(true)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
      return
    }
    void saveVoyage(profileId, { version: 1, current: v, best }).catch(() => undefined)
  }, [v, best, profileId])

  const headRef = useRef<HTMLHeadingElement>(null)
  const place = `${v.step}:${v.look}:${review?.id ?? v.question}`
  const lastPlace = useRef(place)
  useEffect(() => {
    if (lastPlace.current === place) return
    lastPlace.current = place
    headRef.current?.focus({ preventScroll: true })
    // On small screens the talk box can sit below the fold; bring it in gently.
    headRef.current?.scrollIntoView({ block: 'nearest' })
  }, [place])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const go = (patch: Partial<VoyageState>) => {
    const next = { ...v, ...patch }
    const gain = pointsOf(next) - pointsOf(v)
    if (gain > 0) setToast(t.gained(gain))
    setV(next)
    return next
  }
  const wrong = (patch: Partial<VoyageState>, text: string) => {
    play('knock')
    setReply({ ok: false, text })
    setToast(t.wrong)
    setV({ ...v, ...patch, mistakes: v.mistakes + 1 })
  }
  const step = (patch: Partial<VoyageState>) => {
    play('click')
    setReply(null)
    return go(patch)
  }
  const keep = (next: ExperimentSessionState) => {
    setSession(next)
    void saveExperimentSession(profileId, next).catch(() => undefined)
  }

  /* ---------- What each cup shows ---------- */
  const minutes = looks[v.look]?.minutes ?? 0
  const codes = useMemo(
    () => STEEL_WOOL_MEDIA.map((m) => (v.step === 'crew' || v.step === 'pour' || v.step === 'predict' ? undefined : codeAt(def, m, minutes))),
    [def, v.step, minutes],
  )
  const look = looks[v.look]
  const row = (look && v.notes[look.id]) ?? [null, null, null, null]
  const noting = v.step === 'watch' && look?.noReference === true
  const nextCup = noting ? row.findIndex((n) => n === null) : -1

  const log = (text: string, rest: boolean) => {
    if (!look || nextCup < 0) return
    play('click')
    go({ notes: { ...v.notes, [look.id]: row.map((n, i) => (n === null && (i === nextCup || rest) ? text : n)) } })
  }

  const cupTap = (i: number): (() => void) | undefined => {
    if (v.step === 'pour') {
      if (v.poured[i]) return undefined
      return () => {
        play('canoe')
        go({ poured: v.poured.map((p, j) => p || j === i) })
      }
    }
    if (v.step === 'predict') return () => step({ predicted: i })
    if (v.step === 'watch' && look?.id === 'fifteen-twenty' && !v.spotted)
      return () => {
        if (STEEL_WOOL_MEDIA[i] === warmCup) {
          play('chime')
          setReply({ ok: true, text: t.spotRight })
          go({ spotted: true })
        } else wrong({ spotTries: v.spotTries + 1 }, t.spotWrong)
      }
    return undefined
  }
  // The spoken name starts with the words on the tag, then says what a tap does.
  const cupLabel = (i: number): string => {
    const does = v.step === 'pour' ? t.pourCup : v.step === 'predict' ? t.predictCup : t.spotCup
    return `${t.cup(i + 1)} ${t.short[i]}: ${does}${codes[i] ? `. ${observationValueText(codes[i]!)}` : ''}`
  }

  const scene = v.step === 'crew' ? 'crew' : v.step === 'dock' ? 'dock' : v.step === 'fix' ? 'hull' : 'bench'
  const spots: Spot[] =
    scene === 'crew'
      ? crew.map((c) => {
          const at = layout.crew[crewPlace(c.id)]!
          const w = CREW_BOX.w * layout.crewScale
          const h = CREW_BOX.h * layout.crewScale
          return {
            key: c.id,
            x: at.x,
            y: at.y - h / 2,
            w,
            h,
            title: c.name,
            label: t.meet(c.name),
            state: talk === c.id ? 'picked' : v.met.includes(c.id) ? 'done' : undefined,
            onTap: () => {
              play('click')
              setTalk(c.id)
              if (!v.met.includes(c.id)) go({ met: [...v.met, c.id] })
            },
          }
        })
      : scene === 'bench'
        ? layout.cups.map((at, i) => {
            const h = CUP_H * layout.cupScale
            const code = codes[i]
            return {
              key: `cup-${i + 1}`,
              x: at.x,
              y: at.y - h - 6,
              w: (CUP_W + 22) * layout.cupScale,
              h: h + 12,
              title: code && v.spotted ? `${t.cup(i + 1)}: ${t.short[i]}` : t.cup(i + 1),
              note: code && v.spotted ? observationValueText(code) : t.short[i]!,
              label: cupLabel(i),
              state: v.step === 'predict' && v.predicted === i ? 'picked' : undefined,
              onTap: cupTap(i),
            }
          })
        : []

  const hullAt = hullPlaces(layout)
  const partTags: [string, number, number, boolean][] =
    guard === 'zinc'
      ? [[t.zincTag, hullAt.anode.x, hullAt.anode.y - 17, false]]
      : guard === 'current'
        ? [[t.anodeTag, hullAt.bar.x, hullAt.bar.y, true], [t.powerTag, hullAt.power.x, hullAt.power.y + (layout.id === 'wide' ? 34 : 24), false]]
        : []

  /* ---------- The talk box ---------- */
  let who: 'ama' | 'captain' = 'ama'
  let mood: 'neutral' | 'happy' | 'worried' | 'thinking' = 'neutral'
  let title = ''
  let body: ReactNode = null

  const replyBox = (
    <div role="status" className="voyage-reply-slot">
      {reply && <p className={`voyage-reply${reply.ok ? ' is-ok' : ''}`}>{reply.text}</p>}
    </div>
  )
  const primary = (label: string, onClick: () => void) => (
    <button type="button" className="voyage-go" onClick={onClick}>
      {label}
    </button>
  )
  const clock = v.step === 'watch' && (
    <ol className="voyage-clock" aria-label={t.clock}>
      {looks.map((l, i) => (
        <li key={l.id}>
          <button type="button" aria-current={i === v.look ? 'step' : undefined} disabled={i > v.reached || !v.spotted} onClick={() => step({ look: i })}>
            {l.label.replace(/ look.*$/, '')}
          </button>
        </li>
      ))}
    </ol>
  )

  const logBox = v.step === 'watch' && look && (
    <div className="voyage-log">
      <label htmlFor="voyage-log">
        <strong>{t.logTitle}</strong> {t.logLabel(look.label.replace(/ \(.*$/, ''))}
      </label>
      <textarea
        id="voyage-log"
        key={look.id}
        rows={3}
        maxLength={LOG_MAX}
        placeholder={t.logHints[look.id]}
        aria-describedby="voyage-log-left"
        value={v.log[look.id] ?? ''}
        onChange={(e) => {
          setV({ ...v, log: { ...v.log, [look.id]: e.target.value } })
          if (reply && !reply.ok) setReply(null)
        }}
      />
      <span id="voyage-log-left">{t.logLeft(LOG_MAX - (v.log[look.id]?.length ?? 0))}</span>
    </div>
  )

  if (v.step === 'crew') {
    const all = v.met.length === crew.length
    const speaking = crew.find((c) => c.id === talk)
    mood = all ? 'happy' : 'worried'
    title = t.introTitle
    body = (
      <>
        <p role="status">{speaking ? <><strong>{speaking.name}:</strong> “{speaking.line}”</> : t.intro}</p>
        {all && <p>{t.introDone}</p>}
        <div className="voyage-row">
          <span className="voyage-count">{t.introCount(v.met.length)}</span>
          {all && primary(t.toBench, () => step({ step: 'pour' }))}
        </div>
      </>
    )
  } else if (v.step === 'pour') {
    const n = v.poured.filter(Boolean).length
    title = t.pourTitle
    body = (
      <>
        <p>{t.pour}</p>
        <p className="voyage-small">{t.virtual}</p>
        <div className="voyage-row">
          <span className="voyage-count" role="status">{t.pourCount(n)}</span>
          {n === 4 && primary(t.toPredict, () => step({ step: 'predict' }))}
        </div>
      </>
    )
  } else if (v.step === 'predict') {
    mood = 'thinking'
    title = t.predictTitle
    body = (
      <>
        <p>{t.predict}</p>
        <div className="voyage-row">
          <span className="voyage-count" role="status">{v.predicted === null ? '' : `${t.cup(v.predicted + 1)}: ${liquid(v.predicted)}`}</span>
          {v.predicted !== null && primary(t.startClock, () => step({ step: 'watch', look: 0, reached: 0 }))}
        </div>
      </>
    )
  } else if (v.step === 'watch' && noting && look) {
    mood = 'thinking'
    title = t.noteTitle(look.label)
    const last = row.slice(0, nextCup < 0 ? 4 : nextCup).at(-1)
    body = (
      <>
        {clock}
        {nextCup >= 0 ? (
          <>
            <p role="status">{t.note(nextCup + 1, liquid(nextCup))}</p>
            <div className="voyage-choices is-short">
              {quickNotes.map((q) => (
                <button key={q} type="button" onClick={() => log(q, false)}>{q}</button>
              ))}
              <button type="button" onClick={() => log('', false)}>{t.noteUnsure}</button>
              {nextCup > 0 && last !== null && last !== undefined && (
                <button type="button" className="is-quiet" onClick={() => log(last, true)}>{t.noteRest}</button>
              )}
            </div>
            <p className="voyage-small">{t.noteWhy}</p>
            {logBox}
          </>
        ) : (
          <>
            <p role="status">{t.noteDone}</p>
            {logBox}
            <div className="voyage-row">
              {v.look < looks.length - 1 &&
                primary(strings.lab.lookAdvance(looks[v.look + 1]!.label), () => step({ look: v.look + 1, reached: Math.max(v.reached, v.look + 1) }))}
            </div>
          </>
        )}
      </>
    )
  } else if (v.step === 'watch' && look) {
    const over = looks[looks.length - 1]!
    const slept = look.id === over.id
    mood = v.spotted ? 'happy' : 'worried'
    title = v.spotted ? look.label.replace(/ \(.*$/, '') : t.spotTitle
    const toCaptain = () => {
      if (!hasLog(v)) {
        play('knock')
        setReply({ ok: false, text: t.logNeeded })
        document.getElementById('voyage-log')?.focus()
        return
      }
      const next = commitEvidence(def, session, v)
      if (next) keep(next)
      step({ step: 'captain', question: 0, firstTry: [], missed: false })
    }
    body = (
      <>
        {clock}
        {!v.spotted ? <p>{t.spot}</p> : slept ? <p role="status">{t.overnightDone}</p> : reply?.ok ? null : <p>{lookCues[warmCup]}</p>}
        {!slept && replyBox}
        {v.spotted && logBox}
        {slept && replyBox}
        {v.spotted && (
          <div className="voyage-row">
            {v.reached < looks.length - 1
              ? primary(t.overnight, () => step({ look: looks.length - 1, reached: looks.length - 1 }))
              : primary(t.toCaptain, toCaptain)}
          </div>
        )}
      </>
    )
  } else if (v.step === 'captain') {
    who = 'captain'
    const item = review ?? def.explanation[v.question]!
    const number = def.explanation.indexOf(item) + 1
    mood = review ? 'happy' : reply && !reply.ok ? 'worried' : 'neutral'
    title = t.questionTitle(number, def.explanation.length)
    const answer = (id: string) => {
      const choice = item.choices.find((x) => x.id === id)!
      if (session.phase === 'explain' && def.explanation[session.explainIndex]?.id === item.id) {
        let next = experimentReducer(session, { type: 'answerExplain', answer: [id] }, def)
        if (next.explainDone && next.phase === 'observe') next = experimentReducer(next, { type: 'next' }, def)
        keep(next)
      }
      if (item.kind === 'single' && id === item.correctChoiceId) {
        play('chime')
        setReview(item)
        setReply({ ok: true, text: item.feedbackCorrect ?? '' })
        go({ question: v.question + 1, firstTry: [...v.firstTry, !v.missed], missed: false })
      } else wrong({ missed: true }, `${choice.feedback ?? item.feedbackIncorrect}${item.hint ? ` ${t.hint}: ${item.hint}` : ''}`)
    }
    body = (
      <>
        <p id="voyage-question">{item.prompt}</p>
        {!review && (
          <div className="voyage-choices" role="group" aria-labelledby="voyage-question">
            {shuffled(item).map((x) => (
              <button key={x.id} type="button" onClick={() => answer(x.id)}>{x.text}</button>
            ))}
          </div>
        )}
        {replyBox}
        {review && (
          <div className="voyage-row">
            {primary(t.carryOn, () => {
              setReview(null)
              step(v.question >= def.explanation.length ? { step: 'threat' } : {})
            })}
          </div>
        )}
      </>
    )
  } else if (v.step === 'threat') {
    who = 'captain'
    mood = v.threatNamed ? 'happy' : 'worried'
    title = t.threatTitle
    body = (
      <>
        <p id="voyage-question">{t.threat}</p>
        {!v.threatNamed && (
          <div className="voyage-choices" role="group" aria-labelledby="voyage-question">
            {threats.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => {
                  if (isRightThreat(x.id)) {
                    play('chime')
                    setReply({ ok: true, text: x.feedback })
                    go({ threatNamed: true })
                  } else wrong({ threatTries: v.threatTries + 1 }, x.feedback)
                }}
              >
                {x.text}
              </button>
            ))}
          </div>
        )}
        {replyBox}
        {v.threatNamed && <div className="voyage-row">{primary(t.carryOn, () => step({ step: 'fix' }))}</div>}
      </>
    )
  } else if (v.step === 'fix') {
    who = 'captain'
    const shown = fixes.find((f) => f.id === guard)
    const all = v.tested.length === fixes.length
    mood = shown ? 'thinking' : 'worried'
    title = shown ? shown.name : t.fixWhyTitle
    const short = shown !== undefined && GAME_BUDGET - shown.price < HARBOUR_RESERVE
    const show = (id: FixId | null) => {
      play('click')
      setGuard(id)
      setRun((n) => n + 1)
      if (id && !v.tested.includes(id)) go({ tested: [...v.tested, id] })
    }
    body = (
      <>
        {!shown && <p>{t.fixWhy}</p>}
        <div role="status">
          <ol className="voyage-how">
            {(shown?.steps ?? bareSteps).map((line) => <li key={line}>{line}</li>)}
          </ol>
        </div>
        <h3 id="voyage-question">{t.fixTest}</h3>
        <p>{t.fix}</p>
        <div className="voyage-choices is-cards" role="group" aria-labelledby="voyage-question">
          <button type="button" aria-pressed={!shown} onClick={() => show(null)}>
            <strong>{t.fixBare}</strong>
          </button>
          {fixes.map((f) => (
            <button key={f.id} type="button" aria-pressed={guard === f.id} onClick={() => show(f.id)}>
              <strong>{v.tested.includes(f.id) ? '✓ ' : ''}{f.name}</strong>
              <span className="voyage-price">
                {t.money(f.price)}, {t.fixLeft(GAME_BUDGET - f.price)}
              </span>
            </button>
          ))}
        </div>
        <p className="voyage-small">{t.fixNote}</p>
        {all && short && <p className="voyage-reply" role="status">{t.fixShort}</p>}
        <div className="voyage-row">
          <span className="voyage-count" role="status">{t.fixTested(v.tested.length)}</span>
          {all && shown && primary(t.sail(shown.name), () => {
            setDocked(false)
            const next = step({ step: 'dock', fix: shown.id })
            setBest((b) => betterOf(b, next))
          })}
          <button type="button" className="voyage-alt" onClick={() => setRun((n) => n + 1)}>{t.fixReplay}</button>
        </div>
      </>
    )
  } else {
    who = docked ? 'captain' : 'ama'
    mood = 'happy'
    const stars = starsOf(v)
    const complete = evaluateCompletion(def, session).complete
    title = docked ? t.dockTitle : t.dockSailing
    body = !docked ? (
      <p>{fixes.find((f) => f.id === v.fix)?.result}</p>
    ) : (
      <>
        <p>{t.dock} {fixes.find((f) => f.id === v.fix)?.result}</p>
        <ul className="voyage-result">
          {(['finish', 'threat', 'budget'] as const).map((k) => (
            <li key={k} className={stars[k] ? 'is-on' : ''}>
              <span aria-hidden="true">★</span> {t.starList[k]}
              <span className="rc-visually-hidden">{stars[k] ? ' (earned)' : ' (not yet)'}</span>
            </li>
          ))}
        </ul>
        {best && <p><strong>{t.best(best.points, best.stars)}</strong></p>}
        {hasLog(v) && (
          <div className="voyage-log">
            <strong>{t.logRead}</strong>
            <ul>
              {looks.filter((l) => v.log[l.id]?.trim()).map((l) => <li key={l.id}><strong>{t.logNames[l.id]}:</strong> {v.log[l.id]}</li>)}
            </ul>
          </div>
        )}
        <p className="voyage-small">{complete ? t.lab : t.labOpen}</p>
        <div className="voyage-row">
          <a className="voyage-go" href={profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)}>{t.onward}</a>
          <button
            type="button"
            className="voyage-alt"
            onClick={() => {
              play('click')
              setTalk(null)
              setGuard(null)
              setReply(null)
              setDocked(false)
              setV(newVoyage())
            }}
          >
            {t.again}
          </button>
        </div>
      </>
    )
  }

  return (
    <main className="voyage" data-step={v.step}>
      <Hud v={v} />
      <Stage
        layout={layout}
        spots={spots}
        spotsLabel={title}
        view={{
          scene,
          met: v.met,
          salty: [false, true, false, true],
          poured: v.poured,
          codes,
          focus: noting && nextCup >= 0 ? nextCup : null,
          fix: v.fix,
          guard: guard ?? 'bare',
          run,
          onDocked: () => setDocked(true),
        }}
      >
        {scene === 'bench' && layout.id === 'wide' && (
          <div className="voyage-board">
            <strong>{t.boardTitle}</strong>
            {(v.spotted ? t.boardAfter : t.board).map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        {scene === 'hull' && (
          <>
            <p className={`voyage-verdict${guard ? ' is-ok' : ''}`}>{guard ? `✓ ${t.good}` : `✕ ${t.bad}`}</p>
            {([['water', HULL.surface + 0.015], ['steel', HULL.steel + 0.035], ['inside', HULL.inside + 0.03]] as const).map(([id, y]) => (
              <span key={id} className="voyage-layer" style={{ top: `${y * 100}%` }}>{t[id]}</span>
            ))}
            {guard === 'paint' && <span className="voyage-layer" style={{ top: `${(HULL.steel - 0.055) * 100}%` }}>{t.paintTag}</span>}
            {partTags.map(([name, x, y, on]) => (
              <span key={name} className={`voyage-part${on ? ' is-dark' : ''}`} style={{ left: `${(x / layout.w) * 100}%`, top: `${(y / layout.h) * 100}%` }}>{name}</span>
            ))}
            <ul className="voyage-legend">
              {t.legend.filter(([id]) => (id === 'f' ? !guard : id === 'z' ? guard === 'zinc' : id === 'e' ? guard !== 'paint' : true)).map(([id, name]) => (
                <li key={id}><i data-kind={id} aria-hidden="true" />{name}</li>
              ))}
            </ul>
          </>
        )}
        <p className={`voyage-toast${toast ? ' is-on' : ''}`} role="status">{toast}</p>
      </Stage>
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who={who} mood={mood} />
          <span aria-hidden="true">{who === 'ama' ? t.ama : t.captain}</span>
        </div>
        <div className="voyage-words">
          <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{title}</h2>
          {body}
        </div>
      </section>
      <p className="voyage-foot">
        <button type="button" className="voyage-alt" onClick={onSimple}>{t.simple}</button> <span>{t.simpleHint}</span>
      </p>
    </main>
  )
}
