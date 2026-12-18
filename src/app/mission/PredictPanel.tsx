// Predict (design §4): the student commits to a guess before the dial unlocks.
// Works for any pair; pairs with no clear answer say why, in words.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import type { Grade } from '../../mission/flow'
import { ungradedReason } from '../../mission/predictReason'
import { galvanicCouple } from '../../sim'
import './panels.css'

interface Props {
  pair: [MetalId, MetalId]
  /** The locked-in prediction, or null. */
  prediction: MetalId | null
  /** How the locked prediction was graded. Shown straight away when the panel is a practice try (not the page). */
  grade?: Grade | null
  onLock: (metal: MetalId) => void
  /** Shown as the page heading on the predict step; on the bench it is a smaller heading. */
  asPage?: boolean
  /** Commit the selected prediction and advance from the mission page in one action. */
  onContinue?: (metal: MetalId) => void
}

export function PredictPanel({ pair, prediction, grade = null, onLock, asPage = false, onContinue }: Props) {
  const [choice, setChoice] = useState<MetalId | null>(prediction)
  const headingId = useId()
  const reason = ungradedReason(pair)
  const locked = prediction !== null
  const names = strings.bench.metals
  const { anode, cathode } = galvanicCouple(pair[0], pair[1])
  const Heading = asPage ? 'h1' : 'h2'

  return (
    <section className="panel predict-panel">
      <Heading id={headingId} tabIndex={asPage ? -1 : undefined}>
        {asPage ? strings.predict.prompt : strings.predict.tryOther}
      </Heading>
      <div role="radiogroup" aria-labelledby={headingId} className="choice-row">
        {pair.map((m) => (
          <label key={m} className="choice choice--metal">
            <input
              type="radio"
              name="predict"
              value={m}
              checked={choice === m}
              disabled={locked}
              onChange={() => setChoice(m)}
            />
            <span>{names[m].charAt(0).toUpperCase() + names[m].slice(1)}</span>
          </label>
        ))}
      </div>
      {reason && <p className="panel-note">{strings.predict.ungraded[reason]}</p>}
      {!reason && !locked && <p className="panel-note">{asPage ? strings.predict.nextHint : strings.predict.hint}</p>}
      <p className="panel-actions">
        <button
          type="button"
          className="mission-btn"
          disabled={choice === null || (locked && !asPage)}
          onClick={() => {
            if (choice === null) return
            if (asPage && onContinue) onContinue(choice)
            else onLock(choice)
          }}
        >
          {asPage ? strings.mission.next : strings.predict.lock}
        </button>
      </p>
      <p className="panel-locked" role="status">
        {prediction ? (asPage ? strings.predict.lockedNext : strings.predict.locked)(names[prediction]) : ''}
      </p>
      {/* A practice pair has no later step to show the answer, so it is shown here. */}
      {!asPage && (
        <div className="panel-reveal" role="status" data-testid="predict-reveal">
          {prediction && grade && (
            <>
              <p>{grade === 'right' ? strings.observe.right : grade === 'wrong' ? strings.observe.wrong : strings.observe.notGraded}</p>
              {anode && cathode && <p>{strings.observe.reason(names[anode], names[cathode])}</p>}
              {grade === 'wrong' && <p className="panel-note">{strings.observe.wrongNote}</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}
