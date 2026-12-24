// The town challenge route (#/challenge/<id>): an optional, fictional
// decision model at one town place. Two are built, on one shared screen and
// grader: the shipyard anode decision (Exp3) and the pier protection
// decision (Exp1, V3.2 Task 7). Unknown ids get an honest not-found page.
// Completion is recorded separately from labs (src/data/townChallenges.ts)
// and never changes a lab result, the 6/6 count or the rust already drawn.
// Each opens only after its lab is officially completed (owner ruling,
// 24 Dec 2026: "gate both"), or once a decision is already recorded: saved
// decisions are never hidden.
import { useEffect, useState, type ReactElement } from 'react'
import { sound } from '../../audio/sound'
import { characters } from '../../content/characters'
import { townMentor } from '../../content/dialogue'
import type { OfficialExperimentId } from '../../content/investigations'
import { strings } from '../../content/strings'
import { applicationTasks } from '../../content/tasks'
import { loadTownChallenge, saveTownChallenge } from '../../data/townChallenges'
import {
  PIER_PROTECTION_CHALLENGE_ID,
  SHIPYARD_ANODE_CHALLENGE_ID,
  decisionFor,
  gradeDecision,
  isCompleteOutcome,
  type AnyDecisionTable,
  type TownChallengeRecord,
} from '../../town/challenge'
import { Bust } from '../../ui/characters/Bust'
import { PageLayout } from '../PageLayout'
import { parseChallengeProfileId, townHref } from '../router'
import { investigationHref } from '../investigationRoute'
import { loadTownExtras } from '../town/useTownExtras'
import './challenge.css'

const ama = characters.find((c) => c.id === townMentor.characterId)!

/** The way back from a challenge: the town hub, in the same learner scope (V3.2: class learners have their own town). */
export const challengeLeaveHref = (scope: string) => townHref(scope)

/** The words one decision needs (the shared screen words are in strings.challenge). */
interface DecisionText {
  title: string
  intro: string
  modelNote: string
  dialogueLines: readonly string[]
  problemTitle: string
  problem: string
  choiceLegend: string
  choices: Readonly<Record<string, string>>
  whyLegend: string
  justifications: Readonly<Record<string, string>>
  outcomes: Readonly<Record<string, string>>
  retryHint: string
  labTitle: string
  labBefore: string
  labAfter: string
  labLink: string
  waitingTitle: string
  waitingBody: string
}

interface DecisionConfig {
  table: AnyDecisionTable
  text: DecisionText
  /** Lines shown under a completing outcome. */
  doneLines: readonly string[]
  /** The outcome to show for a completed record whose latest check was another pair (shipyard). */
  latchedOutcome?: string
  Diagram: (props: { outcome: string | null }) => ReactElement
}

const CONFIGS: Record<string, DecisionConfig> = {
  [SHIPYARD_ANODE_CHALLENGE_ID]: {
    table: decisionFor(SHIPYARD_ANODE_CHALLENGE_ID)!,
    text: strings.challenge,
    doneLines: [strings.challenge.townChange],
    latchedOutcome: 'complete',
    Diagram: ShipyardDiagram,
  },
  [PIER_PROTECTION_CHALLENGE_ID]: {
    table: decisionFor(PIER_PROTECTION_CHALLENGE_ID)!,
    text: strings.pierChallenge,
    doneLines: [strings.pierChallenge.tradeOff, strings.pierChallenge.decisionSaved],
    Diagram: PierDiagram,
  },
}

export function ChallengeScreen({ challengeId }: { challengeId: string }) {
  const t = strings.challenge
  const config = Object.prototype.hasOwnProperty.call(CONFIGS, challengeId) ? CONFIGS[challengeId] : undefined
  const task = applicationTasks.find((a) => a.challengeId === challengeId)
  if (!config || !task) {
    return (
      <main className="challenge-screen">
        <h1>{t.notFound}</h1>
        <p>
          <a className="back-link" href={challengeLeaveHref(parseChallengeProfileId(window.location.hash))}>{t.leave}</a>
        </p>
      </main>
    )
  }
  return <DecisionChallenge key={challengeId} config={config} labId={task.linkedExperimentId} opensAfterLab={task.opensAfterLinkedLab} />
}

/** The outcome to show for a saved record on load: only for a completed decision. */
function restoredOutcome(config: DecisionConfig, record: TownChallengeRecord | null): string | null {
  if (!record?.completed) return null
  const last =
    record.choiceId !== null && record.justificationId !== null ? gradeDecision(config.table, record.choiceId, record.justificationId) : null
  if (last?.complete) return last.outcome
  return config.latchedOutcome ?? last?.outcome ?? null
}

function DecisionChallenge({ config, labId, opensAfterLab }: { config: DecisionConfig; labId: OfficialExperimentId; opensAfterLab: boolean }) {
  const t = strings.challenge
  const { table, text, Diagram } = config
  const challengeId = table.challengeId
  // The learner this decision belongs to: the route's class profile, else Explore.
  const [scope] = useState(() => parseChallengeProfileId(window.location.hash))
  const [loaded, setLoaded] = useState(false)
  const [record, setRecord] = useState<TownChallengeRecord | null>(null)
  const [labCompleted, setLabCompleted] = useState(false)
  const [showDialogue, setShowDialogue] = useState(true)
  const [choice, setChoice] = useState<string | null>(null)
  const [justification, setJustification] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void Promise.all([
      loadTownChallenge(scope, challengeId),
      loadTownExtras(undefined, scope).then((extras) => extras.completedLabs.has(labId)),
    ]).then(([rec, labDone]) => {
      if (!live) return
      setRecord(rec)
      setLabCompleted(labDone)
      if (rec?.choiceId && table.choices.includes(rec.choiceId)) setChoice(rec.choiceId)
      if (rec?.justificationId && table.justifications.includes(rec.justificationId)) setJustification(rec.justificationId)
      setOutcome(restoredOutcome(config, rec))
      setLoaded(true)
    })
    // Opened before any hub visit: record what was already earned, silently (V3.2 G04).
    void import('../../data/announcements').then((m) => m.seedAnnouncements(scope))
    return () => {
      live = false
    }
  }, [scope, challengeId, labId, table, config])

  if (!loaded) {
    return (
      <PageLayout title={text.title} intro={text.intro}>
        <p role="status">{t.loading}</p>
      </PageLayout>
    )
  }

  // Same rule as the task projection: open when the lab is completed, or once a decision is recorded.
  const waiting = opensAfterLab && !labCompleted && !(record && (record.completed || record.attempts > 0))
  if (waiting) {
    return (
      <PageLayout title={text.title} intro={text.intro} className="challenge-page">
        <main data-challenge={challengeId} data-waiting="">
          <section className="coast-card" aria-labelledby="challenge-waiting-title">
            <h2 id="challenge-waiting-title">{text.waitingTitle}</h2>
            <p>{text.waitingBody}</p>
            <p>
              <a className="coast-btn coast-btn--primary" href={investigationHref(labId, scope, 'challenge')}>
                {text.labLink}
              </a>
            </p>
          </section>
        </main>
      </PageLayout>
    )
  }

  const onCheck = () => {
    if (!choice || !justification) return
    const grade = gradeDecision(table, choice, justification)
    const attempts = (record?.attempts ?? 0) + 1
    const completed = (record?.completed ?? false) || grade.complete
    const next: TownChallengeRecord = {
      version: 1,
      challengeId,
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

  const done = outcome !== null && (isCompleteOutcome(table, outcome) || outcome === config.latchedOutcome)

  return (
    <PageLayout title={text.title} intro={text.intro} className="challenge-page">
      <main data-challenge={challengeId}>
        <p className="challenge-model-note" role="note">
          {text.modelNote}
        </p>

        {showDialogue && (
          <section className="coast-card challenge-ama" aria-label={ama.name}>
            <span className="challenge-ama-bust">
              <Bust expression="thinking" title={ama.name} skin={ama.skin} size={56} />
            </span>
            <div className="challenge-ama-body">
              {text.dialogueLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <button type="button" className="coast-btn coast-btn--quiet" onClick={() => setShowDialogue(false)}>
                {t.skipDialogue}
              </button>
            </div>
          </section>
        )}

        <section className="coast-card" aria-labelledby="challenge-problem-title">
          <h2 id="challenge-problem-title">{text.problemTitle}</h2>
          <p>{text.problem}</p>
          <Diagram outcome={outcome} />
        </section>

        <form
          className="coast-card challenge-plan"
          onSubmit={(e) => {
            e.preventDefault()
            onCheck()
          }}
        >
          <fieldset>
            <legend>{text.choiceLegend}</legend>
            <div className="coast-choice-list">
              {table.choices.map((id) => (
                <label className="coast-choice" key={id}>
                  <input
                    type="radio"
                    name="challenge-choice"
                    value={id}
                    checked={choice === id}
                    onChange={() => setChoice(id)}
                  />
                  <span>{text.choices[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{text.whyLegend}</legend>
            <div className="coast-choice-list">
              {table.justifications.map((id) => (
                <label className="coast-choice" key={id}>
                  <input
                    type="radio"
                    name="challenge-justification"
                    value={id}
                    checked={justification === id}
                    onChange={() => setJustification(id)}
                  />
                  <span>{text.justifications[id]}</span>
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
            <p>{text.outcomes[outcome]}</p>
            {done ? (
              <>
                {config.doneLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                <p>
                  <a className="back-link" href={challengeLeaveHref(scope)}>{t.leave}</a>
                </p>
              </>
            ) : record?.completed ? (
              // Completion latches: a later check with another pair never undoes it,
              // so the page says so instead of contradicting Tasks and the town.
              <>
                <p className="challenge-already-done" role="note">
                  {t.alreadyDone}
                </p>
                <p>
                  <a className="back-link" href={challengeLeaveHref(scope)}>{t.leave}</a>
                </p>
              </>
            ) : (
              <p className="coast-help">{text.retryHint}</p>
            )}
          </section>
        )}

        <section className="coast-card" aria-labelledby="challenge-lab-title">
          <h2 id="challenge-lab-title">{text.labTitle}</h2>
          <p>{labCompleted ? text.labAfter : text.labBefore}</p>
          <p>
            <a href={investigationHref(labId, scope, 'challenge')}>{text.labLink}</a>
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
function ShipyardDiagram({ outcome }: { outcome: string | null }) {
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

/** The pier legs in the sea: always under water at the bottom, the splash
 * zone just above the water, salty air on top. The drawing follows the
 * latest check: a coat over the legs, galvanised (zinc-coated) legs, zinc
 * blocks under the water that leave the splash zone unprotected, or rust
 * spreading after a seawater hosing. The rust already there is drawn in
 * every state but galvanise (new legs) and the coat (cleaned back to bare
 * steel first) — protection alone never un-rusts steel. */
function PierDiagram({ outcome }: { outcome: string | null }) {
  const p = strings.pierChallenge
  const d = p.diagram
  const legend: string[] = [d.steelLegs, d.splashZone, d.underSea]
  if (outcome === 'paint-coat') legend.push(d.coat)
  else if (outcome === 'galvanise') legend.push(d.zincCoat)
  else if (outcome === 'zinc-anodes') legend.push(d.existingRustStays, d.zincBlocks, d.splashUnprotected)
  else if (outcome === 'seawater-rinse') legend.push(d.rustFaster)
  else legend.push(d.existingRust)

  const legs = [110, 210]
  const legFill = outcome === 'galvanise' ? 'var(--zinc-left)' : 'var(--steel-left)'
  return (
    <figure className="challenge-diagram">
      <svg viewBox="0 0 340 200" role="img" aria-label={p.diagramLabel} data-diagram={outcome ?? 'before'}>
        {/* Splash zone band above the water, then the sea. */}
        <rect x={0} y={92} width={340} height={30} fill="var(--spray)" opacity={0.7} />
        <rect x={0} y={122} width={340} height={78} fill="var(--harbour-left)" opacity={0.85} />
        <line x1={0} y1={122} x2={340} y2={122} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="6 5" />
        <line x1={0} y1={92} x2={340} y2={92} stroke="var(--ink)" strokeWidth={1} strokeDasharray="2 4" />
        <text x={8} y={111} fontSize={11} fill="var(--ink)">{p.svgSplash}</text>
        <text x={8} y={190} fontSize={11} fill="var(--ink)">{p.svgSea}</text>
        {/* Deck and steel legs. */}
        <rect x={90} y={40} width={160} height={10} fill="var(--steel-top)" stroke="var(--ink)" strokeWidth={1.5} />
        {legs.map((x) => (
          <rect key={x} x={x} y={50} width={20} height={150} fill={legFill} stroke="var(--ink)" strokeWidth={2} />
        ))}
        {outcome === 'paint-coat' && (
          <g data-part="diagram-coat">
            {legs.map((x) => (
              <rect key={x} x={x - 3} y={50} width={26} height={150} fill="var(--paint-violet-left)" opacity={0.55} stroke="var(--ink)" strokeWidth={1.5} />
            ))}
          </g>
        )}
        {/* Rust already on the legs in the splash zone (galvanised legs are new;
            the coat plan cleans the legs back to bare steel first). */}
        {outcome !== 'galvanise' && outcome !== 'paint-coat' &&
          legs.map((x) => (
            <path
              key={x}
              d={`M${x + 2},100 q8,-6 16,0 q3,7 -2,12 q-8,4 -13,-1 q-4,-5 -1,-11 Z`}
              fill="var(--rust-2)"
              stroke="var(--rust-4)"
              strokeWidth={1.2}
            />
          ))}
        {outcome === 'zinc-anodes' && (
          <g data-part="diagram-zinc-blocks">
            {legs.map((x) => (
              <rect key={x} x={x + 20} y={150} width={16} height={20} fill="var(--zinc-left)" stroke="var(--ink)" strokeWidth={1.5} />
            ))}
            {legs.map((x) => (
              <path key={`s${x}`} d={`M${x + 4},114 q6,-3 12,1`} fill="none" stroke="var(--rust-3)" strokeWidth={2.5} />
            ))}
          </g>
        )}
        {outcome === 'seawater-rinse' && (
          <g data-part="diagram-rust-faster">
            {legs.map((x) => (
              <g key={x}>
                <circle cx={x + 6} cy={130} r={3.4} fill="var(--rust-2)" />
                <circle cx={x + 14} cy={84} r={3} fill="var(--rust-3)" />
                <circle cx={x + 10} cy={150} r={2.8} fill="var(--rust-2)" />
              </g>
            ))}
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
