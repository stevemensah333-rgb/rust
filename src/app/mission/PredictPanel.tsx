// Predict (design §4): the student commits to a guess before the dial unlocks.
// Works for any pair; pairs with no clear answer say why, in words.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import { ungradedReason } from '../../mission/predictReason'
import './panels.css'

interface Props {
  pair: [MetalId, MetalId]
  /** The locked-in prediction, or null. */
  prediction: MetalId | null
  onLock: (metal: MetalId) => void
  /** Shown as the page heading on the predict step; on the bench it is a smaller heading. */
  asPage?: boolean
}

export function PredictPanel({ pair, prediction, onLock, asPage = false }: Props) {
  const [choice, setChoice] = useState<MetalId | null>(prediction)
  const headingId = useId()
  const reason = ungradedReason(pair)
  const locked = prediction !== null
  const names = strings.bench.metals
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
      {!reason && !locked && <p className="panel-note">{strings.predict.hint}</p>}
      <p className="panel-actions">
        <button type="button" className="mission-btn" disabled={choice === null || locked} onClick={() => choice && onLock(choice)}>
          {strings.predict.lock}
        </button>
      </p>
      <p className="panel-locked" role="status">
        {prediction ? strings.predict.locked(names[prediction]) : ''}
      </p>
    </section>
  )
}
