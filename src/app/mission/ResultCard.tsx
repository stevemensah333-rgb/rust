// The result of the fast-forward: one card, shown at once, with the boat as it ended up.
import { useEffect, useRef } from 'react'
import { strings } from '../../content/strings'
import type { Mission } from '../../content/types'
import type { FixOutcome, FixSelection } from '../../mission/flow'
import { Boat } from '../../ui/boat/Boat'
import { BudgetMeter } from './FixPanel'
import './fix.css'

interface Props {
  mission: Mission
  outcome: FixOutcome
  fix: FixSelection
  onNext: () => void
  onRetry: () => void
}

export function ResultCard({ mission, outcome, fix, onNext, onRetry }: Props) {
  const { fix: spec } = mission
  // Whole years passed, rounded down, so 19.6 years never reads as the 20-year goal.
  const ranOut = outcome.anodesRanOutAtYears === null ? null : Math.floor(outcome.anodesRanOutAtYears)
  const headline = outcome.survives
    ? strings.fix.held(spec.designLifeYears)
    : outcome.failedAtYears !== null
      ? strings.fix.failed(Math.floor(outcome.failedAtYears))
      : ranOut !== null
        ? strings.fix.ranOut(ranOut)
        : strings.fix.failed(spec.designLifeYears)
  // Move focus to the verdict so a screen reader says it.
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  const percent = Math.round(outcome.level * 100)
  return (
    <section className="result" data-testid="result" data-survives={outcome.survives} aria-labelledby="result-title">
      <h1 id="result-title" ref={title} tabIndex={-1}>
        {headline}
      </h1>
      <Boat
        level={outcome.level}
        propellerMetal={spec.partner.metal}
        anodes={fix.anodes}
        paint={fix.paint}
        title={strings.fix.boatLabel(strings.fix.hullRust(percent))}
      />
      {ranOut !== null && <p>{strings.fix.ranOutNote(ranOut)}</p>}
      <p>{strings.fix.hullResult(percent)}</p>
      <BudgetMeter spent={outcome.cost} budget={spec.budget} over={outcome.cost - spec.budget} />
      <div className="panel-actions">
        <button type="button" className="mission-btn" onClick={onNext}>
          {outcome.survives ? strings.mission.next : strings.fix.continue}
        </button>
        {!outcome.survives && (
          <button type="button" className="mission-btn mission-btn--quiet" onClick={onRetry}>
            {strings.fix.tryAgain}
          </button>
        )}
      </div>
    </section>
  )
}
