// Experiment 6 virtual bench: one externally driven plating cell — copper
// penny, zinc electrode, virtual electrolyte and virtual external battery —
// drawn from recorded domain evidence only (see silverPenniesView.ts). During
// setup the arrangement cards set the 'circuitMode' apparatus variable and
// the duration presets set the trial's simulated minutes; in later phases the
// scene shows the current trial's recorded penny appearance. This component
// never computes an outcome: before a trial it previews wiring/labels only
// and draws no coating. The coating drawn is zinc (bright hatch or dull
// speckle) over a copper penny — the text beside the scene always says so,
// because “silver” here is a colour, not the metal. No electrolyte/battery
// quantities or assembly steps are shown anywhere.
import { useId, useMemo, useState } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { strings } from '../../content/strings'
import {
  SILVER_PENNY_PROLONGED_MINUTES,
  SILVER_PENNY_STANDARD_MINUTES,
  type ExperimentAction,
  type ExperimentSessionState,
} from '../../sim/experiment'
import { formatSimulatedMinutes, observationValueText } from './format'
import {
  currentSilverCode,
  currentSilverTraits,
  latestSilverByMode,
  recordedSilverTrials,
  silverDurationBand,
  SILVER_MODES,
  type SilverDurationBand,
  type SilverMode,
} from './silverPenniesView'

const t = strings.lab

const MODE_LABELS: Record<SilverMode, string> = {
  correct: t.silverModeCorrect,
  reversed: t.silverModeReversed,
  'no-power': t.silverModeNoPower,
  disconnected: t.silverModeDisconnected,
}

const MODE_SHORT: Record<SilverMode, string> = {
  correct: 'Correct polarity',
  reversed: 'Reversed polarity',
  'no-power': 'No power',
  disconnected: 'Incomplete circuit',
}

const BAND_LABELS: Record<SilverDurationBand, string> = {
  none: t.silverDurationNone,
  brief: t.silverDurationBrief,
  standard: t.silverDurationStandard,
  prolonged: t.silverDurationProlonged,
}

const DURATION_PRESETS: readonly { band: SilverDurationBand; minutes: number }[] = [
  { band: 'none', minutes: 0 },
  { band: 'brief', minutes: 10 },
  { band: 'standard', minutes: SILVER_PENNY_STANDARD_MINUTES },
  { band: 'prolonged', minutes: SILVER_PENNY_PROLONGED_MINUTES + 60 },
]

const BUBBLES: readonly [number, number, number][] = [
  [438, 150, 3],
  [452, 168, 2.4],
  [444, 190, 2.8],
  [458, 214, 2.2],
  [430, 226, 2.6],
]

function modeSummary(mode: SilverMode | undefined): string {
  switch (mode) {
    case 'correct':
      return `${t.silverZincLabel}: ${t.silverAnode}. ${t.silverPennyLabel}: ${t.silverCathode}.`
    case 'reversed':
      return `${t.silverPennyLabel}: ${t.silverAnode}. ${t.silverZincLabel}: ${t.silverCathode}.`
    case 'no-power':
      return `${t.silverBatteryLabel}: ${t.silverNoDrive}.`
    case 'disconnected':
      return `${t.silverIncomplete} — ${t.silverNoDrive}.`
    default:
      return t.silverModeNote
  }
}

function PlatingDiagram() {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  const ink = '#102a3c'
  return (
    <figure className="labframe-diagram">
      <figcaption>
        <strong>{t.silverDiagramTitle}.</strong> {t.silverDiagramAlt}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.silverDiagramHide : t.silverDiagramShow}
      </button>
      <ul className="labframe-diagram-points">
        {t.silverDiagramPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid="exp6-plating-diagram-svg"
          viewBox="0 0 560 300"
          role="img"
          aria-label={t.silverDiagramAlt}
          className="labframe-diagram-svg"
        >
          <defs>
            <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={ink} />
            </marker>
          </defs>
          {/* electrolyte bath */}
          <rect x="60" y="120" width="440" height="140" fill="#bcd3e2" opacity="0.55" stroke={ink} strokeWidth="2" />
          <text x="280" y="282" textAnchor="middle" fontSize={14} fontWeight={700} fill={ink}>
            {t.silverElectrolyteLabel}
          </text>
          {/* zinc anode */}
          <rect x="100" y="120" width="44" height="130" fill="#9fb0ba" stroke={ink} strokeWidth="2" />
          <text x="122" y="104" textAnchor="middle" fontSize={14} fontWeight={700} fill={ink}>
            Zn anode (+)
          </text>
          <text x="122" y="88" textAnchor="middle" fontSize={12} fill={ink}>
            oxidation
          </text>
          {/* penny cathode */}
          <circle cx="430" cy="185" r="52" fill="#b87333" stroke={ink} strokeWidth="2" />
          <circle cx="430" cy="185" r="52" fill="none" stroke="#5d3a17" strokeWidth="10" opacity="0.45" />
          <text x="430" y="104" textAnchor="middle" fontSize={14} fontWeight={700} fill={ink}>
            Cu penny cathode (−)
          </text>
          <text x="430" y="88" textAnchor="middle" fontSize={12} fill={ink}>
            reduction: Zn deposits
          </text>
          {/* external battery */}
          <rect x="230" y="24" width="100" height="46" rx="8" fill="#43505a" stroke={ink} strokeWidth="2" />
          <text x="280" y="52" textAnchor="middle" fontSize={14} fontWeight={700} fill="#f9f6ed">
            Battery
          </text>
          <text x="280" y="86" textAnchor="middle" fontSize={12} fill={ink}>
            external source drives it
          </text>
          {/* electron paths in the wires */}
          <path d="M144 120 C180 92 210 84 240 76" fill="none" stroke={ink} strokeWidth="2.5" strokeDasharray="6 5" markerEnd={`url(#${uid}-arrow)`} />
          <path d="M320 76 C360 86 392 104 414 132" fill="none" stroke={ink} strokeWidth="2.5" strokeDasharray="6 5" markerEnd={`url(#${uid}-arrow)`} />
          <text x="208" y="96" textAnchor="middle" fontSize={13} fontWeight={700} fill={ink}>
            e⁻
          </text>
          <text x="362" y="96" textAnchor="middle" fontSize={13} fontWeight={700} fill={ink}>
            e⁻
          </text>
        </svg>
      )}
    </figure>
  )
}

export function SilverPenniesBench({
  def,
  state,
  dispatch,
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
}) {
  const uid = useId().replace(/:/g, '')
  const modeVar = def.variables.find((v) => v.id === 'circuitMode')
  const rawMode = state.apparatus['circuitMode']
  const mode = (SILVER_MODES as readonly string[]).includes(rawMode as string) ? (rawMode as SilverMode) : undefined
  const selectable = state.phase === 'setup'
  const band = silverDurationBand(state.simulatedMinutes)
  const code = currentSilverCode(state)
  const traits = currentSilverTraits(state)
  const trials = useMemo(() => recordedSilverTrials(state), [state])
  const latestByMode = useMemo(() => latestSilverByMode(trials), [trials])

  const powered = mode === 'correct' || mode === 'reversed'
  const znSign = mode === 'reversed' ? '−' : '+'
  const pennySign = mode === 'reversed' ? '+' : '−'
  const positiveStroke = '#b0413e'
  const negativeStroke = '#26343d'
  const idleStroke = '#7d8b94'
  const znStroke = !powered ? idleStroke : znSign === '+' ? positiveStroke : negativeStroke
  const pennyStroke = !powered ? idleStroke : pennySign === '+' ? positiveStroke : negativeStroke
  const dashed = !powered || mode === undefined
  const coatingFill =
    traits.coating === 'bright' ? `url(#${uid}-zincBright)` : traits.coating === 'duller' ? `url(#${uid}-zincDull)` : undefined

  const coatingChip =
    traits.coating === 'bright' ? t.silverCoatingBright : traits.coating === 'duller' ? t.silverCoatingDuller : undefined

  return (
    <div
      className="labframe-silver"
      data-testid="silver-pennies-bench"
      data-mode={mode ?? 'unset'}
      data-appearance={code ?? 'none'}
      data-coating={traits.coating}
      data-bubbles={traits.bubblesMayOccur ? 'may-occur' : 'none'}
      data-duration-band={band}
    >
      <p className="labframe-exp2-caption">{t.silverCaption}</p>
      <p role="note" className="labframe-exp2-note">
        {t.silverSafetyNote}
      </p>

      <figure className="labframe-silver-scene">
        <svg viewBox="0 0 560 330" aria-hidden="true" focusable="false" className="labframe-silver-svg">
          <defs>
            <pattern id={`${uid}-zincBright`} width="9" height="9" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="#cfd6da" />
              <path d="M-2 11 L11 -2" stroke="#8fa0a8" strokeWidth="2.2" />
            </pattern>
            <pattern id={`${uid}-zincDull`} width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill="#aeb8bd" />
              <circle cx="2.5" cy="3" r="1.4" fill="#7e8b91" />
              <circle cx="7.5" cy="8" r="1.4" fill="#7e8b91" />
            </pattern>
          </defs>

          {/* battery */}
          <rect x="228" y="20" width="104" height="52" rx="8" fill={powered ? '#43505a' : '#8b9499'} stroke="#102a3c" strokeWidth="2" />
          <text x="280" y="52" textAnchor="middle" fontSize={15} fontWeight={700} fill="#f9f6ed">
            {t.silverBatteryLabel}
          </text>
          <text x="246" y="16" textAnchor="middle" fontSize={18} fontWeight={700} fill="#102a3c">
            {znSign}
          </text>
          <text x="314" y="16" textAnchor="middle" fontSize={18} fontWeight={700} fill="#102a3c">
            {pennySign}
          </text>

          {/* leads */}
          <path
            d="M246 72 C210 92 178 96 150 98"
            fill="none"
            stroke={znStroke}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={dashed ? '7 6' : undefined}
          />
          {mode === 'disconnected' ? (
            <>
              <path d="M314 72 C340 86 356 94 368 100" fill="none" stroke={idleStroke} strokeWidth="4" strokeLinecap="round" strokeDasharray="7 6" />
              <path d="M376 104 L392 120 M392 104 L376 120" stroke="#b0413e" strokeWidth="4" strokeLinecap="round" />
            </>
          ) : (
            <path
              d="M314 72 C352 90 386 104 410 122"
              fill="none"
              stroke={pennyStroke}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={dashed ? '7 6' : undefined}
            />
          )}
          <path d="M410 122 L412 142" stroke={pennyStroke} strokeWidth="4" strokeLinecap="round" />

          {/* beaker + electrolyte */}
          <path d="M82 118 L478 118 L466 300 Q280 316 94 300 Z" fill="#bcd3e2" opacity="0.55" stroke="#7d8b94" strokeWidth="2" />
          <path d="M76 112 H484" stroke="#7d8b94" strokeWidth="3" strokeLinecap="round" />

          {/* zinc electrode */}
          <rect x="126" y="98" width="36" height="172" fill="#9fb0ba" stroke="#5d6b74" strokeWidth="1.6" />
          <text x="144" y="88" textAnchor="middle" fontSize={14} fontWeight={700} fill="#102a3c">
            {t.silverZincLabel}
          </text>

          {/* copper penny */}
          <circle cx="412" cy="196" r="50" fill="#b87333" stroke="#6e4423" strokeWidth="2.5" />
          {coatingFill && <circle cx="412" cy="196" r="50" fill={coatingFill} opacity="0.96" />}
          <circle cx="412" cy="196" r="34" fill="none" stroke="#00000033" strokeWidth="1.5" />
          <text x="412" y="262" textAnchor="middle" fontSize={14} fontWeight={700} fill="#102a3c">
            {t.silverPennyLabel}
          </text>

          {/* possible hydrogen bubbles near the cathode */}
          {traits.bubblesMayOccur &&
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
        </svg>
        <figcaption className="labframe-silver-status">
          <span>
            <strong>{mode ? MODE_LABELS[mode] : t.silverModeTitle}.</strong> {modeSummary(mode)}
          </span>
          <span>
            {t.silverDurationCurrent(BAND_LABELS[band], formatSimulatedMinutes(state.simulatedMinutes))}.
          </span>
          {code ? (
            <span>
              <strong>{observationValueText(code)}.</strong> {t.silverNotSilverNote}
            </span>
          ) : (
            <span>{t.silverPreviewNote}</span>
          )}
          {(coatingChip || traits.bubblesMayOccur) && (
            <span className="labframe-exp2-chips">
              {coatingChip && (
                <span className="labframe-exp2-chip" data-chip={traits.coating}>
                  {coatingChip}
                </span>
              )}
              {traits.bubblesMayOccur && (
                <span className="labframe-exp2-chip" data-chip="bubbles-may-occur">
                  {t.silverBubblesChip}
                </span>
              )}
            </span>
          )}
        </figcaption>
      </figure>

      {selectable ? (
        <>
          <fieldset className="labframe-var labframe-silver-var">
            <legend>{modeVar?.label ?? t.silverModeTitle}</legend>
            <p className="labframe-var-note">{t.silverModeNote}</p>
            <div className="labframe-silver-modes">
              {SILVER_MODES.map((m) => (
                <label key={m} className="labframe-silver-mode" data-mode-option={m}>
                  <input
                    type="radio"
                    name={`${uid}-circuitMode`}
                    value={m}
                    checked={mode === m}
                    aria-label={MODE_LABELS[m]}
                    onChange={() => dispatch({ type: 'setVariable', id: 'circuitMode', value: m })}
                  />
                  <span className="labframe-silver-mode-name">
                    {MODE_SHORT[m]} {m === 'correct' ? '(Zn + · penny −)' : m === 'reversed' ? '(penny + · Zn −)' : ''}
                  </span>
                  <span className="labframe-silver-mode-desc">{MODE_LABELS[m]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="labframe-var labframe-silver-var">
            <legend>{t.silverDurationTitle}</legend>
            <p className="labframe-var-note">{t.silverDurationNote}</p>
            <div className="labframe-options">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.band}
                  type="button"
                  className="labframe-step"
                  aria-pressed={band === preset.band}
                  onClick={() => dispatch({ type: 'setSimulatedMinutes', minutes: preset.minutes })}
                >
                  {BAND_LABELS[preset.band]} ({formatSimulatedMinutes(preset.minutes)})
                </button>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        <p className="labframe-exp2-note">
          <strong>{mode ? MODE_LABELS[mode] : t.silverModeTitle}.</strong>{' '}
          {t.silverDurationCurrent(BAND_LABELS[band], formatSimulatedMinutes(state.simulatedMinutes))}.
        </p>
      )}

      <PlatingDiagram />

      <h3 className="labframe-exp2-list-title">{t.silverRecordedTitle}</h3>
      <div className="labframe-silver-compare">
        {SILVER_MODES.map((m) => {
          const latest = latestByMode[m]
          return (
            <div key={m} className="labframe-silver-compare-item" data-latest-mode={m}>
              <strong>{MODE_SHORT[m]}</strong>
              <span>{latest ? observationValueText(latest.code) : t.silverNotTested}</span>
              {latest && <span>{t.silverRecordedAt(formatSimulatedMinutes(latest.minutes))}</span>}
            </div>
          )
        })}
      </div>
      {trials.length === 0 ? (
        <p className="labframe-exp2-note">{t.silverRecordedEmpty}</p>
      ) : (
        <ol className="labframe-exp2-list">
          {trials.map((trial) => (
            <li key={trial.seq} data-recorded-mode={trial.mode} data-recorded-code={trial.code}>
              <strong>{MODE_SHORT[trial.mode]}</strong> — {observationValueText(trial.code)} (
              {t.silverRecordedAt(formatSimulatedMinutes(trial.minutes))})
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
