// Observe (design §4, spec §7): the answer, with a reason from the engine. Being wrong is normal.
import { forwardRef } from 'react'
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import type { Grade } from '../../mission/flow'
import { ungradedReason } from '../../mission/predictReason'
import { galvanicCouple } from '../../sim'
import { Drop } from '../../ui/drop/Drop'
import './panels.css'

interface Props {
  pair: [MetalId, MetalId]
  grade: Grade | null
  predictions: { questionId: string; correct: boolean }[]
  onDive: () => void
  onNext: () => void
}

export const ObservePanel = forwardRef<HTMLButtonElement, Props>(function ObservePanel(
  { pair, grade, predictions, onDive, onNext },
  dropRef,
) {
  const o = strings.observe
  const names = strings.bench.metals
  const { anode, cathode } = galvanicCouple(pair[0], pair[1])
  const right = predictions.filter((p) => p.correct).length
  const reason = ungradedReason(pair)

  return (
    <section className="panel observe-panel" data-grade={grade ?? 'none'}>
      <div className="observe-text">
        {grade && grade !== 'ungraded' && <p className="reveal">{grade === 'right' ? o.right : o.wrong}</p>}
        {grade === 'ungraded' && <p className="reveal">{o.notGraded}</p>}
        {anode && cathode && <p>{o.reason(names[anode], names[cathode])}</p>}
        {reason && <p>{strings.predict.ungraded[reason]}</p>}
        {grade === 'wrong' && <p className="panel-note">{o.wrongNote}</p>}
        {predictions.length > 0 && <p className="panel-record">{o.record(right, predictions.length)}</p>}
        <p className="panel-actions">
          <button type="button" className="mission-btn" onClick={onNext}>
            {o.next}
          </button>
        </p>
      </div>
      <div className="observe-drop">
        <button type="button" ref={dropRef} className="drop-btn" onClick={onDive} aria-label={strings.dive.open}>
          <Drop size={112} label={strings.dive.open} />
        </button>
        <span className="drop-caption" aria-hidden="true">{strings.dive.open}</span>
      </div>
    </section>
  )
})
