// The town challenge route (#/challenge/<id>): an optional, fictional
// decision model at one town place. Only the shipyard anode challenge is
// built; unknown ids get an honest not-found page. Completion is recorded
// separately from labs and missions (src/data/townChallenges.ts) and only
// changes town dressing — the shipyard's zinc block — never a lab result,
// a mission star, or the rust already drawn on the hull.
import { useEffect, useState } from 'react'
import { sound } from '../../audio/sound'
import { characters } from '../../content/characters'
import { townMentor } from '../../content/dialogue'
import { strings } from '../../content/strings'
import { loadTownChallenge, saveTownChallenge } from '../../data/townChallenges'
import {
  SHIPYARD_ANODE_CHALLENGE_ID,
  SHIPYARD_CHOICES,
  SHIPYARD_JUSTIFICATIONS,
  gradeShipyardChallenge,
  type ShipyardChoiceId,
  type ShipyardJustificationId,
  type ShipyardOutcomeKind,
  type TownChallengeRecord,
} from '../../town/challenge'
import { Bust } from '../../ui/characters/Bust'
import { PageLayout } from '../PageLayout'
import { parseChallengeProfileId, townHref } from '../router'
import { investigationHref } from '../investigationRoute'
import { loadTownExtras } from '../town/useTownExtras'
import './challenge.css'

const ama = characters.find((c) => c.id === townMentor.characterId)!
const GALVANIC_LAB_ID = 'fruit-juice-objective'

/** The way back from a challenge: the town hub, in the same learner scope (V3.2: class learners have their own town). */
export const challengeLeaveHref = (scope: string) => townHref(scope)

export function ChallengeScreen({ challengeId }: { challengeId: string }) {
  const t = strings.challenge
  if (challengeId !== SHIPYARD_ANODE_CHALLENGE_ID) {
    return (
      <main className="challenge-screen">
        <h1>{t.notFound}</h1>
        <p>
          <a className="back-link" href={challengeLeaveHref(parseChallengeProfileId(window.location.hash))}>{t.leave}</a>
        </p>
      </main>
    )
  }
  return <ShipyardChallenge />
}

function ShipyardChallenge() {
  const t = strings.challenge
  // The learner this decision belongs to: the route's class profile, else Explore.
  const [scope] = useState(() => parseChallengeProfileId(window.location.hash))
  const [loaded, setLoaded] = useState(false)
  const [record, setRecord] = useState<TownChallengeRecord | null>(null)
  const [labCompleted, setLabCompleted] = useState(false)
  const [showDialogue, setShowDialogue] = useState(true)
  const [choice, setChoice] = useState<ShipyardChoiceId | null>(null)
  const [justification, setJustification] = useState<ShipyardJustificationId | null>(null)
  const [outcome, setOutcome] = useState<ShipyardOutcomeKind | null>(null)

  useEffect(() => {
    let live = true
    void loadTownChallenge(scope, SHIPYARD_ANODE_CHALLENGE_ID).then((rec) => {
      if (!live) return
      setRecord(rec)
      setLoaded(true)
      if (rec?.choiceId && SHIPYARD_CHOICES.includes(rec.choiceId as ShipyardChoiceId)) {
        setChoice(rec.choiceId as ShipyardChoiceId)
      }
      if (rec?.justificationId && SHIPYARD_JUSTIFICATIONS.includes(rec.justificationId as ShipyardJustificationId)) {
        setJustification(rec.justificationId as ShipyardJustificationId)
      }
      if (rec?.completed) setOutcome('complete')
    })
    void loadTownExtras(undefined, scope).then((extras) => {
      if (live) setLabCompleted(extras.completedLabs.has(GALVANIC_LAB_ID))
    })
    // Opened before any hub visit: record what was already earned, silently (V3.2 G04).
    void import('../../data/announcements').then((m) => m.seedAnnouncements(scope))
    return () => {
      live = false
    }
  }, [scope])

  if (!loaded) {
    return (
      <PageLayout title={t.title} intro={t.intro}>
        <p role="status">{t.loading}</p>
      </PageLayout>
    )
  }

  const onCheck = () => {
    if (!choice || !justification) return
    const grade = gradeShipyardChallenge(choice, justification)
    const attempts = (record?.attempts ?? 0) + 1
    const completed = (record?.completed ?? false) || grade.complete
    const next: TownChallengeRecord = {
      version: 1,
      challengeId: SHIPYARD_ANODE_CHALLENGE_ID,
      completed,
      firstTryComplete: record?.firstTryComplete ?? (grade.complete && attempts === 1),
      choiceId: choice,
      justificationId: justification,
      attempts,
      updatedAt: Date.now(),
    }
    setRecord(next)
    setOutcome(grade.outcome)
    sound.play(grade.complete ? 'chime' : 'click')
    void saveTownChallenge(scope, next)
  }

  return (
    <PageLayout title={t.title} intro={t.intro} className="challenge-page">
      <main data-challenge={SHIPYARD_ANODE_CHALLENGE_ID}>
        <p className="challenge-model-note" role="note">
          {t.modelNote}
        </p>

        {showDialogue && (
          <section className="coast-card challenge-ama" aria-label={ama.name}>
            <span className="challenge-ama-bust">
              <Bust expression="thinking" title={ama.name} skin={ama.skin} size={56} />
            </span>
            <div className="challenge-ama-body">
              {t.dialogueLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <button type="button" className="coast-btn coast-btn--quiet" onClick={() => setShowDialogue(false)}>
                {t.skipDialogue}
              </button>
            </div>
          </section>
        )}

        <section className="coast-card" aria-labelledby="challenge-problem-title">
          <h2 id="challenge-problem-title">{t.problemTitle}</h2>
          <p>{t.problem}</p>
          <ShipyardDiagram outcome={outcome} />
        </section>

        <form
          className="coast-card challenge-plan"
          onSubmit={(e) => {
            e.preventDefault()
            onCheck()
          }}
        >
          <fieldset>
            <legend>{t.choiceLegend}</legend>
            <div className="coast-choice-list">
              {SHIPYARD_CHOICES.map((id) => (
                <label className="coast-choice" key={id}>
                  <input
                    type="radio"
                    name="challenge-choice"
                    value={id}
                    checked={choice === id}
                    onChange={() => setChoice(id)}
                  />
                  <span>{t.choices[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t.whyLegend}</legend>
            <div className="coast-choice-list">
              {SHIPYARD_JUSTIFICATIONS.map((id) => (
                <label className="coast-choice" key={id}>
                  <input
                    type="radio"
                    name="challenge-justification"
                    value={id}
                    checked={justification === id}
                    onChange={() => setJustification(id)}
                  />
                  <span>{t.justifications[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="coast-actions">
            <button type="submit" className="coast-btn coast-btn--primary" disabled={!choice || !justification}>
              {t.check}
            </button>
          </div>
          {!choice || !justification ? <p className="coast-help">{t.chooseBoth}</p> : null}
        </form>

        {outcome && (
          <section className="coast-card challenge-outcome" aria-labelledby="challenge-outcome-title" data-outcome={outcome} aria-live="polite">
            <h2 id="challenge-outcome-title">{t.outcomeTitle}</h2>
            <p>{t.outcomes[outcome]}</p>
            {outcome === 'complete' ? (
              <>
                <p>{t.townChange}</p>
                <p>
                  <a className="back-link" href={challengeLeaveHref(scope)}>{t.leave}</a>
                </p>
              </>
            ) : (
              <p className="coast-help">{t.retryHint}</p>
            )}
          </section>
        )}

        <section className="coast-card" aria-labelledby="challenge-lab-title">
          <h2 id="challenge-lab-title">{t.labTitle}</h2>
          <p>{labCompleted ? t.labAfter : t.labBefore}</p>
          <p>
            <a href={investigationHref(GALVANIC_LAB_ID, scope, 'challenge')}>{t.labLink}</a>
          </p>
        </section>
      </main>
    </PageLayout>
  )
}

/** The modelled hull in seawater. The drawing follows the latest check: a
 * zinc block wasting in place of the steel, paint over spreading rust, or
 * a copper plate making the steel rust faster. The existing rust patch is
 * drawn in every state — protection never un-rusts steel. */
function ShipyardDiagram({ outcome }: { outcome: ShipyardOutcomeKind | null }) {
  const t = strings.challenge
  const d = t.diagram
  const legend: string[] = [d.steelHull, d.copperFitting, d.seawater]
  if (outcome === 'complete' || outcome === 'right-move-wrong-reason') legend.push(d.existingRustStays, d.zincBlock)
  else if (outcome === 'paint-over-rust') legend.push(d.rustUnderFilm, d.paintFilm)
  else if (outcome === 'copper-plate') legend.push(d.rustFaster, d.copperPlate)
  else legend.push(d.existingRust)

  return (
    <figure className="challenge-diagram">
      <svg viewBox="0 0 340 200" role="img" aria-label={t.diagramLabel} data-diagram={outcome ?? 'before'}>
        <rect x={0} y={112} width={340} height={88} fill="var(--harbour-left)" opacity={0.85} />
        <line x1={0} y1={112} x2={340} y2={112} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="6 5" />
        {/* Steel hull, crossing the waterline. */}
        <polygon points="70,60 200,60 200,140 95,140 70,118" fill="var(--steel-left)" stroke="var(--ink)" strokeWidth={2} />
        <polygon points="200,112 200,140 95,140 82,112" fill="var(--steel-right)" opacity={0.55} />
        <rect x={70} y={52} width={130} height={8} fill="var(--steel-top)" stroke="var(--ink)" strokeWidth={1.5} />
        {/* Copper propeller fitting, bolted through the hull below the waterline. */}
        <rect x={188} y={94} width={14} height={28} fill="var(--copper-top)" stroke="var(--ink)" strokeWidth={1.5} />
        <rect x={184} y={122} width={32} height={28} fill="var(--copper-right)" stroke="var(--ink)" strokeWidth={1.5} />
        {/* Rust already creeping at the waterline. */}
        <path
          d="M186,106 q10,-7 21,-1 q5,6 -1,13 q-11,5 -19,-1 q-5,-5 -1,-11 Z"
          fill="var(--rust-2)"
          stroke="var(--rust-4)"
          strokeWidth={1.2}
        />
        {(outcome === 'complete' || outcome === 'right-move-wrong-reason') && (
          <g data-part="diagram-anode">
            <rect x={104} y={118} width={36} height={24} fill="var(--zinc-left)" stroke="var(--ink)" strokeWidth={2} />
            <path d="M110,140 L122,120 M120,140 L132,120 M130,140 L140,124" stroke="var(--ink)" strokeWidth={1.2} opacity={0.5} />
            <circle cx={116} cy={128} r={2} fill="var(--ink)" opacity={0.4} />
            <circle cx={128} cy={134} r={1.7} fill="var(--ink)" opacity={0.4} />
          </g>
        )}
        {outcome === 'paint-over-rust' && (
          <g data-part="diagram-paint">
            <polygon points="150,60 200,60 200,140 150,140" fill="var(--harbour-top)" opacity={0.55} stroke="var(--ink)" strokeWidth={1.5} />
            <circle cx={162} cy={132} r={3.4} fill="var(--rust-2)" />
            <circle cx={178} cy={136} r={2.8} fill="var(--rust-3)" />
            <circle cx={193} cy={130} r={3} fill="var(--rust-2)" />
            <path d="M150,140 q6,6 14,4" fill="none" stroke="var(--rust-3)" strokeWidth={2.5} />
          </g>
        )}
        {outcome === 'copper-plate' && (
          <g data-part="diagram-copper-plate">
            <rect x={222} y={106} width={16} height={46} fill="var(--copper-left)" stroke="var(--ink)" strokeWidth={1.5} />
            <path
              d="M202,102 q12,-6 20,2 q4,10 -3,18 q-10,6 -17,0 q-5,-8 0,-20 Z"
              fill="var(--rust-2)"
              stroke="var(--rust-4)"
              strokeWidth={1.2}
            />
          </g>
        )}
      </svg>
      <ul className="challenge-legend">
        {legend.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </figure>
  )
}
