// Experiment 2 virtual bench: six specimens in blue copper sulfate solution,
// drawn from recorded domain evidence only (see displacementView.ts for the
// code → trait mapping). During setup each beaker is the real radio control
// for the 'specimenMetal' apparatus variable; in later phases the beakers are
// inspection figures showing the latest recorded outcome per metal. This
// component never computes an outcome: an untested metal draws a plain
// specimen in blue solution, and aluminium additionally carries its striped
// oxide-film band until its delayed-start outcome is recorded. Deposits are
// PATTERNED copper (hatch / cross-hatch) with text chips and a legend —
// never colour alone, and never rust flecks: the reddish coating is copper
// metal deposited from the solution. Copper sulfate solution is a fixed
// bench condition here — no concentration or preparation is shown or needed.
import { explanationShown } from './benchContract'
import { useId, useMemo } from 'react'
import type { ExperimentDefinition, MetalId } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { observationValueText } from './format'
import { METAL_HEX } from '../labbench/benchModel'
import {
  recordedDisplacements,
  displacementTraitsFor,
  displacementChips,
  activityOrderFromDef,
  DISPLACEMENT_BENCH_ORDER,
  DISPLACEMENT_METALS,
  type DisplacementChip,
  type DisplacementTraits,
} from './displacementView'
import { OxideFilmSchematic, RedoxDiagram } from './DisplacementDiagrams'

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
const SOLUTION_PATH = 'M27 50 L93 50 L90 126 Q60 133 30 126 Z'

const CHIP_TEXT: Record<DisplacementChip, string> = {
  deposit: t.dispChipDeposit,
  darkDeposit: t.dispChipDarkDeposit,
  bubbles: t.dispChipBubbles,
  fading: t.dispChipFading,
  cloudy: t.dispChipCloudy,
  littleChange: t.dispChipLittle,
}

/** Shared pattern vocabulary (hatch = copper, cross-hatch = dark copper, dots = cloudy, stripes = oxide film). */
function PatternDefs({ uid }: { uid: string }) {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        <pattern id={`${uid}-copper`} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#b87333" />
          <path d="M-2 10 L10 -2" stroke="#8a5427" strokeWidth="2" />
        </pattern>
        <pattern id={`${uid}-copperDark`} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#6e3524" />
          <path d="M-2 10 L10 -2 M-2 -2 L10 10" stroke="#4a2115" strokeWidth="1.8" />
        </pattern>
        <pattern id={`${uid}-cloudy`} width="11" height="11" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="3" r="1.7" fill="#eef0e6" />
          <circle cx="7.5" cy="8.5" r="1.7" fill="#eef0e6" />
        </pattern>
        <pattern id={`${uid}-film`} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#9aa3ab" />
          <path d="M0 3 H6" stroke="#5d6b74" strokeWidth="1.8" />
        </pattern>
      </defs>
    </svg>
  )
}

/** One beaker. Traits come only from a recorded observation code (plus aluminium's specimen film). */
function Beaker({ metal, traits, uid }: { metal: MetalId; traits: DisplacementTraits; uid: string }) {
  const solution = traits.blueFaded ? SOLUTION_FADED : SOLUTION_BLUE
  const depositFill = traits.deposit === 'copperDark' ? `url(#${uid}-copperDark)` : `url(#${uid}-copper)`
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" focusable="false" className="labframe-exp2-svg">
      {/* copper sulfate solution */}
      <path d={SOLUTION_PATH} fill={solution} opacity="0.8" />
      {traits.cloudy && <path d={SOLUTION_PATH} fill={`url(#${uid}-cloudy)`} opacity="0.9" />}
      {/* specimen strip */}
      <rect x="52" y="26" width="16" height="94" fill={METAL_HEX[metal].mid} stroke="#5d6b74" strokeWidth="1.5" />
      {/* aluminium's oxide film: intact band over the whole strip before its trial; breached (above the solution only) after */}
      {traits.film === 'intact' && <rect x="50" y="26" width="20" height="94" fill={`url(#${uid}-film)`} opacity="0.92" />}
      {traits.film === 'breached' && <rect x="50" y="26" width="20" height="24" fill={`url(#${uid}-film)`} opacity="0.92" />}
      {/* deposited copper coating (below the solution line only), patterned — never rust */}
      {traits.deposit !== 'none' && <rect x="52" y="52" width="16" height="68" fill={depositFill} />}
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

function ChipRow({ code, traits }: { code: string | undefined; traits: DisplacementTraits }) {
  const chips = displacementChips(code, traits)
  if (chips.length === 0) return null
  return (
    <span className="labframe-exp2-chips">
      {chips.map((chip) => (
        <span key={chip} className="labframe-exp2-chip" data-chip={chip}>
          {CHIP_TEXT[chip]}
        </span>
      ))}
    </span>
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
  const order = useMemo(() => activityOrderFromDef(def), [def])
  const selectable = state.phase === 'setup'
  const selected = state.apparatus['specimenMetal']
  // V3.1: the reference activity order is revealed only once the learner has
  // observed all six specimens, and the explanation figures wait for the
  // Explain stage — no answer sits beside the bench before discovery.
  const allObserved = DISPLACEMENT_METALS.every((m) => recorded[m] !== undefined)
  const explaining = explanationShown(state)
  // C08: the cKit reference order is the answer to the ranking question, so
  // it appears only after the learner has tried that question. Before then,
  // all six observations sit side by side in the neutral bench order.
  const rankingTried = state.explainDone || state.explainAttempts.some((x) => x.itemId === 'displacement-order')

  const metalName = (m: MetalId): string => {
    const name = strings.bench.metals[m]
    return `${m} — ${name.charAt(0).toUpperCase()}${name.slice(1)}`
  }
  const statusFor = (m: MetalId): string => {
    const code = recorded[m]
    return code !== undefined ? observationValueText(code) : t.dispNotTested
  }

  const legend: readonly { pattern: string; label: string; testId: string }[] = [
    { pattern: `${uid}-copper`, label: t.dispLegendCopper, testId: 'legend-copper' },
    { pattern: `${uid}-copperDark`, label: t.dispLegendDark, testId: 'legend-copper-dark' },
    { pattern: `${uid}-film`, label: t.dispLegendFilm, testId: 'legend-film' },
    { pattern: `${uid}-cloudy`, label: t.dispLegendCloudy, testId: 'legend-cloudy' },
  ]

  return (
    <div className="labframe-exp2">
      <PatternDefs uid={uid} />
      <p role="note" className="labframe-exp2-caption">
        {t.dispCaption}
      </p>
      <p className="labframe-exp2-note">{t.dispRecordedNote}</p>
      <fieldset className="labframe-var labframe-exp2-var">
        <legend>{specimenVar?.label}</legend>
        <div className="labframe-exp2-grid">
          {DISPLACEMENT_BENCH_ORDER.map((m) => {
            const code = recorded[m]
            const traits = displacementTraitsFor(m, code)
            const isChosen = selected === m
            const statusId = `${uid}-disp-${m}`
            const inner = (
              <>
                <Beaker metal={m} traits={traits} uid={uid} />
                <span className="labframe-exp2-name">{metalName(m)}</span>
                <span id={statusId} className="labframe-exp2-status">
                  {statusFor(m)}
                </span>
                <ChipRow code={code} traits={traits} />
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
              'data-film': traits.film,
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

      <p className="labframe-exp2-legend-title">{t.dispLegendTitle}</p>
      <ul className="labframe-exp2-legend">
        {legend.map((item) => (
          <li key={item.testId} data-testid={item.testId}>
            <svg viewBox="0 0 24 14" aria-hidden="true" focusable="false" className="labframe-exp2-swatch">
              <rect width="24" height="14" fill={`url(#${item.pattern})`} stroke="#5d6b74" />
            </svg>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>

      {allObserved && !rankingTried && (
        <section className="labframe-exp2-observed" data-testid="exp2-observed">
          <h3 className="labframe-exp2-list-title">{t.dispObservedTitle}</h3>
          <p className="labframe-exp2-note">{t.dispObservedNote}</p>
          <ul className="labframe-exp2-compare">
            {DISPLACEMENT_BENCH_ORDER.map((m) => (
              <li key={m} data-observed-metal={m} className="labframe-exp2-compare-item">
                <strong>{metalName(m)}</strong>
                <ChipRow code={recorded[m]} traits={displacementTraitsFor(m, recorded[m])} />
                <span className="labframe-exp2-compare-none">{statusFor(m)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {allObserved && rankingTried && (
      <>
      <h3 className="labframe-exp2-list-title">{t.dispCompareTitle}</h3>
      <p className="labframe-exp2-note">{t.dispCompareNote}</p>
      <ol className="labframe-exp2-compare">
        {order.map((m, i) => (
          <li key={m} data-compare-metal={m} className="labframe-exp2-compare-item">
            <strong>
              {i + 1}. {metalName(m)}
            </strong>
            <ChipRow code={recorded[m]} traits={displacementTraitsFor(m, recorded[m])} />
            {displacementChips(recorded[m], displacementTraitsFor(m, recorded[m])).length === 0 && (
              <span className="labframe-exp2-compare-none">{statusFor(m)}</span>
            )}
          </li>
        ))}
        <li data-compare-metal="Cu" className="labframe-exp2-compare-item is-reference">
          <strong>{metalName('Cu')}</strong>
          <span>{t.dispCopperRef}</span>
        </li>
      </ol>
      </>
      )}

      {explaining && (
        <>
          <OxideFilmSchematic />
          <RedoxDiagram />
        </>
      )}

      <h3 className="labframe-exp2-list-title">{t.dispListTitle}</h3>
      <ul className="labframe-exp2-list">
        {DISPLACEMENT_BENCH_ORDER.map((m) => (
          <li key={m}>
            <strong>{metalName(m)}</strong> — {statusFor(m)}
          </li>
        ))}
      </ul>
    </div>
  )
}
