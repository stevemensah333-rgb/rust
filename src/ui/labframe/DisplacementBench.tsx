// Experiment 2 virtual bench: six specimens in blue copper sulfate solution,
// drawn from recorded domain evidence only (see displacementView.ts for the
// code → trait mapping). During setup each beaker is the real radio control
// for the 'specimenMetal' apparatus variable; in later phases the beakers are
// inspection figures showing the latest recorded outcome per metal. This
// component never computes an outcome: an untested metal draws a plain
// specimen in blue solution. Copper sulfate solution is a fixed bench
// condition here — no concentration or preparation is shown or needed.
import { useId, useMemo } from 'react'
import type { ExperimentDefinition, MetalId } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { observationValueText } from './format'
import { METAL_HEX } from '../labbench/benchModel'
import {
  recordedDisplacements,
  displacementTraits,
  DISPLACEMENT_METALS,
  type DisplacementTraits,
} from './displacementView'

const t = strings.lab

const BUBBLES: readonly [number, number, number][] = [
  [44, 92, 2.4],
  [58, 80, 3.2],
  [70, 88, 2.6],
  [82, 76, 2.2],
  [50, 100, 2],
  [66, 96, 2.8],
  [78, 102, 2.1],
]

const SOLUTION_BLUE = '#4a86c8'
const SOLUTION_FADED = '#b9d4ee'
const COPPER_RED = '#b87333'
const COPPER_DARK = '#6e3524'

/** One beaker. Traits come only from a recorded observation code. */
function Beaker({ metal, traits }: { metal: MetalId; traits: DisplacementTraits }) {
  const solution = traits.blueFaded ? SOLUTION_FADED : SOLUTION_BLUE
  const depositFill = traits.deposit === 'dark' ? COPPER_DARK : COPPER_RED
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" focusable="false" className="labframe-exp2-svg">
      {/* copper sulfate solution */}
      <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill={solution} opacity="0.8" />
      {traits.cloudy && <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill="#cfd4c9" opacity="0.55" />}
      {/* specimen strip */}
      <rect x="52" y="26" width="16" height="94" fill={METAL_HEX[metal].mid} stroke="#5d6b74" strokeWidth="1.5" />
      {/* deposited copper coating (below the solution line only) */}
      {traits.deposit !== 'none' && (
        <rect x="52" y="52" width="16" height="68" fill={depositFill} opacity="0.85" />
      )}
      {traits.bubbles &&
        BUBBLES.map(([x, y, r], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill="#eaf4f8"
            stroke="#8fb2c4"
            strokeWidth="0.8"
            className="labframe-exp2-bubble"
            style={{ animationDelay: `${i * 0.35}s` }}
          />
        ))}
      {/* glass */}
      <path d="M23 17 L97 17 L92 127 Q60 135 28 127 Z" fill="none" stroke="#7d8b94" strokeWidth="2" />
      <path d="M18 14 H102" stroke="#7d8b94" strokeWidth="3" strokeLinecap="round" />
      <path d="M34 26 L32 92" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
    </svg>
  )
}

export function DisplacementBench({
  def,
  state,
  dispatch,
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
}) {
  const uid = useId().replace(/:/g, '')
  const specimenVar = def.variables.find((v) => v.id === 'specimenMetal')
  const recorded = useMemo(() => recordedDisplacements(state), [state])
  const selectable = state.phase === 'setup'
  const selected = state.apparatus['specimenMetal']

  const metalName = (m: MetalId): string => {
    const name = strings.bench.metals[m]
    return `${m} — ${name.charAt(0).toUpperCase()}${name.slice(1)}`
  }
  const statusFor = (m: MetalId): string => {
    const code = recorded[m]
    return code !== undefined ? observationValueText(code) : t.dispNotTested
  }

  return (
    <div className="labframe-exp2">
      <p role="note" className="labframe-exp2-caption">
        {t.dispCaption}
      </p>
      <p className="labframe-exp2-note">{t.dispRecordedNote}</p>
      <fieldset className="labframe-var labframe-exp2-var">
        <legend>{specimenVar?.label}</legend>
        <div className="labframe-exp2-grid">
          {DISPLACEMENT_METALS.map((m) => {
            const code = recorded[m]
            const traits = displacementTraits(code)
            const isChosen = selected === m
            const statusId = `${uid}-disp-${m}`
            const inner = (
              <>
                <Beaker metal={m} traits={traits} />
                <span className="labframe-exp2-name">{metalName(m)}</span>
                <span id={statusId} className="labframe-exp2-status">
                  {statusFor(m)}
                </span>
                {isChosen && <span className="labframe-exp2-chosen">{t.dispChosen}</span>}
              </>
            )
            const shared = {
              className: `labframe-exp2-beaker${isChosen ? ' is-selected' : ''}`,
              'data-specimen': m,
              'data-outcome': code ?? 'none',
              'data-deposit': traits.deposit,
              'data-bubbles': String(traits.bubbles),
              'data-blue-faded': String(traits.blueFaded),
              'data-cloudy': String(traits.cloudy),
            } as const
            return selectable ? (
              <label key={m} {...shared}>
                <input
                  type="radio"
                  className="rc-visually-hidden"
                  name={`${uid}-specimenMetal`}
                  value={m}
                  checked={isChosen}
                  aria-label={metalName(m)}
                  aria-describedby={statusId}
                  onChange={() => dispatch({ type: 'setVariable', id: 'specimenMetal', value: m })}
                />
                {inner}
              </label>
            ) : (
              <div key={m} {...shared}>
                {inner}
              </div>
            )
          })}
        </div>
      </fieldset>
      <h3 className="labframe-exp2-list-title">{t.dispListTitle}</h3>
      <ul className="labframe-exp2-list">
        {DISPLACEMENT_METALS.map((m) => (
          <li key={m}>
            <strong>{metalName(m)}</strong> — {statusFor(m)}
          </li>
        ))}
      </ul>
    </div>
  )
}
