// Fix the boat (spec §4 step 7): choose anodes and paint within a budget, then fast-forward the design life.
// Everything shown comes from the mission content; the hull follows the same simulation the outcome uses.
import { useEffect, useMemo, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import type { AnodeMetal, Mission } from '../../content/types'
import { type FixSelection, fixCost, fixScenario } from '../../mission/flow'
import { DAYS_PER_YEAR, corrosionLevel, dialForDays, simulateSteel } from '../../sim'
import type { MissionVisualAdapter } from './MissionVisual'
import { TimeDial } from './TimeDial'
import './fix.css'

/** The fast-forward takes this long when motion is allowed. */
export const FAST_FORWARD_MS = 2500

interface Props {
  mission: Mission
  fix: FixSelection
  reducedMotion: boolean
  onChange: (fix: FixSelection) => void
  onRun: () => void
  visualAdapter: MissionVisualAdapter
}

export function FixPanel({ mission, fix, reducedMotion, onChange, onRun, visualAdapter: Visual }: Props) {
  const spec = mission.fix
  const life = spec.designLifeYears
  const anodeOptions = spec.options.flatMap((o) => (o.kind === 'anodes' ? [o] : []))
  const paintOption = spec.options.find((o) => o.kind === 'paint')
  const selected = fix.anodes ? anodeOptions.find((o) => o.metal === fix.anodes?.metal) : undefined
  const maxCount = selected?.maxCount ?? 0
  const count = fix.anodes?.count ?? 0

  const spent = fixCost(mission, fix)
  const over = spent - spec.budget

  const [years, setYears] = useState<number | null>(null)
  const running = years !== null
  const scenario = useMemo(() => fixScenario(mission, fix), [mission, fix])
  const level = running ? corrosionLevel(simulateSteel(scenario, years).lossUm, spec.allowanceUm.value) : 0

  // Keep the latest callback without restarting the animation when the parent re-renders.
  const run = useRef(onRun)
  run.current = onRun
  useEffect(() => {
    if (years === null) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      // Firefox gives the frame's start time, which can be before `start`: never go below 0.
      const t = Math.min(1, Math.max(0, (now - start) / FAST_FORWARD_MS))
      if (t >= 1) {
        run.current()
        return
      }
      setYears(t * life)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // Started once per click; `years` is only read for the null check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years === null])

  const start = () => {
    if (reducedMotion) onRun()
    else setYears(0)
  }

  const chooseMetal = (metal: AnodeMetal | null) =>
    onChange({ ...fix, anodes: metal === null ? null : { metal, count: fix.anodes?.metal === metal ? fix.anodes.count : Math.max(1, fix.anodes?.count ?? 1) } })
  const setCount = (n: number) => fix.anodes && onChange({ ...fix, anodes: { ...fix.anodes, count: Math.min(maxCount, Math.max(0, n)) } })

  const percent = Math.round(level * 100)
  const boatLabel = strings.fix.boatLabel(running ? strings.fix.hullRust(percent) : strings.fix.hullNew)

  return (
    <section className="fix" aria-labelledby="fix-title">
      <h1 id="fix-title" tabIndex={-1}>
        {strings.fix.title}
      </h1>
      <p className="fix-intro">{strings.fix.intro(life, spec.budget)}</p>

      <div className="fix-grid">
        <div className="fix-stage">
          <Visual mission={mission} level={level} fix={fix} title={boatLabel} />
          <TimeDial value={dialForDays((years ?? 0) * DAYS_PER_YEAR)} onChange={() => {}} disabled />
        </div>

        <div className="fix-controls">
          <fieldset className="fix-group" disabled={running}>
            <legend>{strings.fix.anodeGroup}</legend>
            <div className="fix-choices">
              {anodeOptions.map((o) => (
                <label key={o.id} className="fix-choice">
                  <input type="radio" name="anode-metal" checked={fix.anodes?.metal === o.metal} onChange={() => chooseMetal(o.metal)} />
                  <span className="fix-choice-name">{strings.fix.anodeNames[o.metal]}</span>
                  <span className="fix-choice-cost">{strings.fix.each(o.costEach)}</span>
                </label>
              ))}
              <label className="fix-choice">
                <input type="radio" name="anode-metal" checked={fix.anodes === null} onChange={() => chooseMetal(null)} />
                <span className="fix-choice-name">{strings.fix.anodeNone}</span>
              </label>
            </div>
          </fieldset>

          <div className="fix-group" role="group" aria-label={strings.fix.count}>
            <span className="fix-label">{strings.fix.count}</span>
            <div className="fix-stepper">
              <button type="button" className="mission-btn fix-step" aria-label={strings.fix.fewer} disabled={running || !fix.anodes || count <= 0} onClick={() => setCount(count - 1)}>
                −
              </button>
              <output className="fix-count" data-testid="anode-count" aria-live="polite">
                {strings.fix.countValue(count)}
              </output>
              <button type="button" className="mission-btn fix-step" aria-label={strings.fix.more} disabled={running || !fix.anodes || count >= maxCount} onClick={() => setCount(count + 1)}>
                +
              </button>
            </div>
          </div>

          {paintOption?.kind === 'paint' && (
            <label className="fix-choice fix-paint">
              <input type="checkbox" checked={fix.paint} disabled={running} onChange={(e) => onChange({ ...fix, paint: e.target.checked })} />
              <span className="fix-choice-name">{strings.fix.paint}</span>
              <span className="fix-choice-cost">{strings.fix.paintCost(paintOption.cost)}</span>
            </label>
          )}

          {/* Always in the page, so the hint is read out when it appears. */}
          <p className="fix-note" role="status">
            {selected?.kind === 'anodes' && selected.note ? selected.note.text : ''}
          </p>
          <BudgetMeter spent={spent} budget={spec.budget} over={over} />

          <button type="button" className="mission-btn mission-btn--primary fix-go" disabled={running} onClick={start}>
            {running ? strings.fix.running : strings.fix.fastForward(life)}
          </button>
        </div>
      </div>
    </section>
  )
}

export function BudgetMeter({ spent, budget, over }: { spent: number; budget: number; over: number }) {
  const isOver = over > 0
  return (
    <div className={isOver ? 'budget budget--over' : 'budget'}>
      <div
        className="budget-bar"
        role="meter"
        aria-label={strings.fix.meter}
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={Math.min(spent, budget)}
        aria-valuetext={strings.fix.spent(spent, budget)}
      >
        <div className="budget-fill" style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }} />
      </div>
      <p className="budget-text">
        <Coin />
        {strings.fix.spent(spent, budget)}
      </p>
      {isOver && (
        <p className="budget-over" role="status">
          <strong>{strings.fix.over(over)}</strong>. {strings.fix.overNote}
        </p>
      )}
    </div>
  )
}

/** A plain game coin beside the budget. Credits are a game unit, not real money. Decorative: the words say it all. */
function Coin() {
  return (
    <svg className="coin" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx="12" cy="12" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
    </svg>
  )
}
