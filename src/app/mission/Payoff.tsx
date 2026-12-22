// What happens after a hull survives: the boat is restored, the character thanks you, then the career card and your results.
// No step waits on a timer. The restore animation never blocks the Next button.
import { useEffect, useRef, useState } from 'react'
import { careers } from '../../content/careers'
import { characters } from '../../content/characters'
import { dialogue } from '../../content/dialogue'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import { computeStars, type FixOutcome, type FixSelection, type MissionState } from '../../mission/flow'
import type { MissionVisualAdapter } from './MissionVisual'
import { exploreHref } from '../router'
import { CareerCard } from './CareerCard'
import { dismissCareer, isCareerDismissed } from '../../ui/careerDismiss'
import { restoreLevel, starReasons } from './payoffLogic'
import { ScenePlayer } from './ScenePlayer'
import './payoff.css'

interface Props {
  mission: Mission
  backHref?: string
  backLabel?: string
  outcome: FixOutcome
  fix: FixSelection
  explainedFirstTry: boolean
  predictions: MissionState['predictions']
  reducedMotion: boolean
  damaged: boolean
  /** A mission that was already solved when it loaded skips the restore and the success scene. */
  startAtCard?: boolean
  /** Link to this investigation's field notebook page, when the caller has one. */
  notebookHref?: string
  onPlayAgain: () => void
  visualAdapter: MissionVisualAdapter
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1)

type Phase = 'restore' | 'scene' | 'card'

function Star({ earned }: { earned: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" className={earned ? 'star star--on' : 'star'}>
      <polygon
        points="12,2.5 14.9,8.7 21.5,9.5 16.6,14.1 17.9,20.7 12,17.4 6.1,20.7 7.4,14.1 2.5,9.5 9.1,8.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The hull level over time: from the outcome's level to 0 in 1.2 s (or straight to 0 under reduced motion). */
function useRestore(from: number, reducedMotion: boolean): number {
  const [level, setLevel] = useState(reducedMotion ? 0 : from)
  useEffect(() => {
    if (reducedMotion) {
      setLevel(0)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const l = restoreLevel(from, now - start)
      setLevel(l)
      if (l > 0) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [from, reducedMotion])
  return level
}

export function Payoff({ mission, backHref = exploreHref(mission.id), backLabel = strings.mission.backToExplore, outcome, fix, explainedFirstTry, predictions, reducedMotion, damaged, startAtCard = false, notebookHref, onPlayAgain, visualAdapter: Visual }: Props) {
  // Mounted only while the step is 'payoff', so a later visit starts again from the restore.
  const [phase, setPhase] = useState<Phase>(startAtCard ? 'card' : 'restore')
  const [careerDismissed, setCareerDismissed] = useState(() => {
    const c = careers.find((x) => x.characterId === mission.crewId)
    return c ? isCareerDismissed(c.id) : false
  })
  const level = useRestore(outcome.level, reducedMotion)
  const t = strings.payoff
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (phase !== 'scene') title.current?.focus()
  }, [phase])

  if (phase === 'scene') {
    const sc = dialogue.find((d) => d.id === mission.successSceneId)
    const ch = characters.find((c) => c.id === mission.crewId)
    if (sc && ch) {
      return (
        <main className="scene-main">
          {damaged && <p role="status">{strings.mission.damaged}</p>}
          <ScenePlayer key={sc.id} scene={sc} character={ch} onDone={() => setPhase('card')} />
        </main>
      )
    }
  }

  const structureVisual = (
    <Visual
      mission={mission}
      level={level}
      fix={fix}
      title={strings.fix.boatLabel(strings.fix.hullRust(Math.round(level * 100)))}
    />
  )

  if (phase === 'restore') {
    return (
      <main>
        {damaged && <p role="status">{strings.mission.damaged}</p>}
        <section className="payoff payoff-restore">
          <h1 ref={title} tabIndex={-1}>
            {t.title}
          </h1>
          <div className={reducedMotion ? 'restore-stage restore-stage--fade' : 'restore-stage'} data-testid="restore-stage" data-motion={reducedMotion ? 'fade' : 'peel'}>
            {structureVisual}
          </div>
          <p>{t.restoreNote}</p>
          <p>
            <button type="button" className="mission-btn" onClick={() => setPhase('scene')}>
              {strings.mission.next}
            </button>
          </p>
        </section>
      </main>
    )
  }

  const career = careers.find((c) => c.characterId === mission.crewId)
  const character = characters.find((c) => c.id === mission.crewId)
  const stars = computeStars({ survives: outcome.survives, withinBudget: outcome.withinBudget, explainedFirstTry })
  const reasons = starReasons({ survives: outcome.survives, withinBudget: outcome.withinBudget, explainedFirstTry })
  const earnedWords = reasons.filter((r) => r.earned).map((r) => t.reasons[r.key])
  const right = predictions.filter((p) => p.correct).length
  return (
    <main>
      {damaged && <p role="status">{strings.mission.damaged}</p>}
      <section className="payoff payoff-card">
        <h1 ref={title} tabIndex={-1}>
          {t.solvedTitle}
        </h1>
        <div className="payoff-grid">
          {career && character && !careerDismissed && (
            <div className="career-slot">
              <CareerCard career={career} character={character} />
              <p>
                <button
                  type="button"
                  className="payoff-back"
                  onClick={() => {
                    dismissCareer(career.id)
                    setCareerDismissed(true)
                    title.current?.focus()
                  }}
                >
                  {strings.lab.careerHide}
                </button>
              </p>
            </div>
          )}
          <div className="payoff-results">
            <section className="stars" aria-labelledby="stars-title">
              <h2 id="stars-title">{t.starsHeading}</h2>
              <p className="stars-summary">{t.starsSummary(stars, earnedWords)}</p>
              <ul>
                {reasons.map((r) => (
                  <li key={r.key} className={r.earned ? 'on' : ''}>
                    <Star earned={r.earned} />
                    <span>
                      {cap(t.reasons[r.key])}: {r.earned ? t.earned : t.notEarned}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            {predictions.length > 0 && (
              <section className="record">
                <p className="record-line">{strings.observe.record(right, predictions.length)}</p>
                {right < predictions.length && <p>{t.recordNote}</p>}
              </section>
            )}
            <p className="payoff-actions">
              <button type="button" className="mission-btn mission-btn--quiet" onClick={onPlayAgain}>
                {t.playAgain}
              </button>
              <a className="payoff-back" href={backHref}>
                {backLabel}
              </a>
              {notebookHref && (
                <a className="payoff-back" href={notebookHref}>
                  {strings.notebook.panelTitle}
                </a>
              )}
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
