// Experiment 5 virtual bench: one Quick Silver cell — a tarnished silver
// item, an aluminium contact and a warm virtual electrolyte — drawn from
// recorded domain evidence only (see quickSilverView.ts). During setup the
// arrangement cards set the 'arrangement' apparatus variable (contact / the
// guide's noncontact control / a dry validity pair) and the soak presets set
// simulated minutes; in later phases the scene shows the current trial's
// recorded silver appearance. This component never computes an outcome:
// before a trial the item is simply tarnished (its starting condition), and
// brightening plus aluminium darkening appear only when a contact trial
// records them — as a surface compound reduced back to silver, captioned
// every time as chemistry, not scrubbing or bulk-silver removal. The
// brightening is deliberately limited: the same silver base fill always
// shows; only the small dark tarnish-mask patches fade to faint traces and
// a soft sheen streak appears (reflectance/texture cues, not a new item or
// a measured finish), while the aluminium darkens as a distinct overlay.
// The e− dots pulse only to mark a complete touching path in the chosen
// arrangement — they never advance an outcome; only a recorded trial does.
// No
// electrolyte recipe, quantity, temperature value or smell prompt appears
// anywhere. This flat 2D bench is the renderer-independent equivalent.

import { useId, useMemo, useState } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { formatSimulatedMinutes, observationValueText } from './format'
import {
  currentQuickCode,
  currentQuickTraits,
  quickComparison,
  latestQuickByArrangement,
  quickDurationBand,
  quickFeedback,
  recordedQuickTrials,
  QUICK_ARRANGEMENTS,
  type QuickArrangement,
  type QuickDurationBand,
} from './quickSilverView'

const t = strings.lab

const ARRANGEMENT_LABELS: Record<QuickArrangement, string> = {
  contact: t.quickArrangementContact,
  noncontact: t.quickArrangementNoncontact,
  dry: t.quickArrangementDry,
}

const ARRANGEMENT_SHORT: Record<QuickArrangement, string> = {
  contact: 'Contact',
  noncontact: 'Noncontact control',
  dry: 'Dry pair',
}

const BAND_LABELS: Record<QuickDurationBand, string> = {
  none: t.quickDurationNone,
  short: t.quickDurationShort,
  standard: t.quickDurationStandard,
}

const DURATION_PRESETS: readonly { band: QuickDurationBand; minutes: number }[] = [
  { band: 'none', minutes: 0 },
  { band: 'short', minutes: 10 },
  { band: 'standard', minutes: 30 },
]

function arrangementSummary(arrangement: QuickArrangement | undefined): string {
  switch (arrangement) {
    case 'contact':
      return t.quickPathComplete
    case 'noncontact':
      return t.quickPathBroken
    case 'dry':
      return t.quickNoElectrolyte
    default:
      return t.quickUnsetFeedback
  }
}

interface SceneProps {
  arrangement: QuickArrangement | undefined
  tarnish: 'strong' | 'lifted'
  aluminium: 'bright' | 'darkened'
  /** Text equivalent of the drawn state: chosen arrangement + recorded outcome wording. */
  desc: string
}

function QuickScene({ arrangement, tarnish, aluminium, desc }: SceneProps) {
  const uid = useId().replace(/:/g, '')
  const dry = arrangement === 'dry'
  const touching = arrangement === 'contact' || arrangement === 'dry'
  const foilDarkened = aluminium === 'darkened'
  // Foil polygon: touching the spoon bowl, or parked apart in the same bath.
  const foilPath = touching
    ? 'M 196 202 L 300 192 L 342 202 L 352 232 L 340 258 L 352 286 L 344 314 L 288 322 L 198 312 Z'
    : 'M 152 212 L 212 202 L 230 240 L 206 266 L 232 294 L 208 326 L 154 316 Z'
  const foilLabelX = touching ? 262 : 192

  return (
    <svg
      className="labframe-silver-svg labframe-silver-scene-svg"
      viewBox="0 0 860 430"
      role="img"
      aria-label={t.quickCaption}
      data-testid="quick-silver-scene-svg"
    >
      <desc>{desc}</desc>
      <defs>
        <pattern id={`${uid}-tarnish`} width="13" height="13" patternUnits="userSpaceOnUse">
          <rect width="13" height="13" fill="#454b50" opacity="0.5" />
          <circle cx="3" cy="4" r="2.4" fill="#22262a" />
          <circle cx="9" cy="10" r="2" fill="#5d6468" />
          <circle cx="11" cy="3" r="1.5" fill="#2b2f33" />
        </pattern>
        <pattern id={`${uid}-foilBright`} width="10" height="12" patternUnits="userSpaceOnUse">
          <rect width="10" height="12" fill="#aeb9c2" />
          <line x1="2" y1="0" x2="2" y2="12" stroke="#d7dee3" strokeWidth="2" />
          <line x1="7" y1="0" x2="7" y2="12" stroke="#84929d" strokeWidth="1.6" />
        </pattern>
        <pattern id={`${uid}-foilDark`} width="10" height="12" patternUnits="userSpaceOnUse">
          <rect width="10" height="12" fill="#6e7880" />
          <line x1="2" y1="0" x2="2" y2="12" stroke="#9aa5ad" strokeWidth="2" />
          <line x1="7" y1="0" x2="7" y2="12" stroke="#4c565f" strokeWidth="1.6" />
        </pattern>
        <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${uid}-spoon-clip`}>
          <ellipse cx="445" cy="256" rx="115" ry="70" />
        </clipPath>
        <clipPath id={`${uid}-handle-clip`}>
          <path d="M 540 238 L 722 266 L 728 298 L 548 274 Z" />
        </clipPath>
      </defs>

      {/* Bench surface */}
      <rect x="52" y="338" width="756" height="46" rx="10" fill="#d8c6a8" stroke="#8a7554" strokeWidth="2" />

      {dry ? (
        <>
          {/* Empty dashed frame where the bath would be: the electrolyte is absent. */}
          <rect x="110" y="120" width="640" height="218" rx="16" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="10 8" />
          <text x="430" y="148" textAnchor="middle" fontSize="15" fontWeight="700" fill="#64748b">
            no electrolyte
          </text>
        </>
      ) : (
        <>
          <rect x="110" y="120" width="640" height="218" rx="16" fill="#f4f8fc" stroke="#7d8b98" strokeWidth="3" />
          <rect x="110" y="120" width="640" height="16" rx="8" fill="#dbe4ec" stroke="#7d8b98" strokeWidth="2" />
          <rect x="124" y="168" width="612" height="156" rx="12" fill="#bfdbfe" opacity="0.5" />
          <line x1="124" y1="168" x2="736" y2="168" stroke="#7dd3fc" strokeWidth="3" opacity="0.8" />
          <text x="430" y="150" textAnchor="middle" fontSize="15" fill="#334155">
            {t.quickElectrolyteLabel}
          </text>
        </>
      )}

      {/* Aluminium foil contact */}
      <g data-foil={arrangement ?? 'unset'}>
        <path d={foilPath} fill={`url(#${uid}-foilBright)`} stroke="#4b5563" strokeWidth="3" strokeLinejoin="round" />
        <path
          d={foilPath}
          fill={`url(#${uid}-foilDark)`}
          className={`labframe-quick-foil-dark${foilDarkened ? ' is-darkened' : ''}`}
          data-foil-darkened={foilDarkened ? 'true' : 'false'}
          pointerEvents="none"
        />
        <text x={foilLabelX} y="352" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1f2937">
          {t.quickAluminiumLabel}
        </text>
      </g>

      {/* Silver item (spoon): the same base silver in every state. Tarnish is a
          small dark mask of patches on the bowl (plus faint speckle on the
          handle); brightening fades only that mask and adds one soft sheen
          streak — limited reflectance/texture cues for the recorded outcome. */}
      <g data-silver-item="spoon">
        <path d="M 540 238 L 722 266 L 728 298 L 548 274 Z" fill="#c3ccd2" stroke="#5b6a74" strokeWidth="3" strokeLinejoin="round" />
        <g clipPath={`url(#${uid}-handle-clip)`}>
          <rect x="536" y="234" width="196" height="68" fill={`url(#${uid}-tarnish)`} className={`labframe-quick-handle-tarnish is-${tarnish}`} />
        </g>
        <ellipse cx="445" cy="256" rx="115" ry="70" fill="#ccd4da" stroke="#5b6a74" strokeWidth="3" />
        <g clipPath={`url(#${uid}-spoon-clip)`} data-tarnish-region="spoon">
          <g className={`labframe-quick-tarnish-mask is-${tarnish}`} data-tarnish-mask={tarnish}>
            <path d="M 365 225 Q 410 198 455 208 Q 490 216 478 238 Q 462 258 420 254 Q 378 250 365 225 Z" fill={`url(#${uid}-tarnish)`} />
            <path d="M 455 278 Q 500 262 535 278 Q 552 296 528 312 Q 488 324 460 306 Q 440 292 455 278 Z" fill={`url(#${uid}-tarnish)`} />
            <path d="M 385 285 Q 415 272 438 286 Q 448 304 425 316 Q 395 322 382 306 Q 376 294 385 285 Z" fill={`url(#${uid}-tarnish)`} />
          </g>
          <path
            d="M 376 306 L 476 206 L 504 224 L 408 318 Z"
            fill={`url(#${uid}-sheen)`}
            className={`labframe-quick-silver-sheen is-${tarnish}`}
            data-sheen={tarnish}
            pointerEvents="none"
          />
        </g>
        <text x="445" y="262" textAnchor="middle" fontSize="17" fontWeight="700" fill="#334155">
          Ag
        </text>
        <text x="445" y="352" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f2937">
          {t.quickSilverLabel}
        </text>
      </g>

      {/* Path indicator at the foil–silver seam, drawn last so the contact
          point stays visible. The dots pulse (CSS, reduced-motion safe)
          only to mark a complete touching path for the chosen arrangement;
          the outcome itself changes only from recorded trial evidence. */}
      {arrangement === 'contact' && (
        <g data-testid="quick-electron-path">
          {([
            [337, 232, 0],
            [344, 252, 0.35],
            [337, 272, 0.7],
          ] as const).map(([cx, cy, delay]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="7.5" fill="#b91c1c" stroke="#ffffff" strokeWidth="2" className="labframe-quick-electron-dot" style={{ animationDelay: `${delay}s` }} />
          ))}
          <text x="262" y="178" textAnchor="middle" fontSize="14" fontWeight="700" fill="#991b1b">{t.quickElectronPath}</text>
        </g>
      )}
      {arrangement === 'noncontact' && (
        <g>
          <path d="M 238 262 L 326 262" stroke="#64748b" strokeWidth="4" strokeDasharray="7 7" />
          <text x="282" y="256" textAnchor="middle" fontSize="28" fontWeight="700" fill="#64748b">×</text>
        </g>
      )}
      {arrangement === 'dry' && (
        <text x="336" y="220" textAnchor="middle" fontSize="20" fontWeight="700" fill="#64748b">×</text>
      )}
    </svg>
  )
}

function QuickDiagram() {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  return (
    <figure className="labframe-diagram">
      <figcaption>
        <strong>{t.quickDiagramTitle}.</strong> {t.quickDiagramAlt}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.quickDiagramHide : t.quickDiagramShow}
      </button>
      <ul className="labframe-diagram-points">
        {t.quickDiagramPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid="quick-silver-diagram-svg"
          viewBox="0 0 820 380"
          role="img"
          aria-label={t.quickDiagramAlt}
          className="labframe-diagram-svg"
        >
          <defs>
            <marker id={`${uid}-arrow-e`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#b91c1c" />
            </marker>
            <marker id={`${uid}-arrow-ion`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#0f766e" />
            </marker>
            <pattern id={`${uid}-diag-tarnish`} width="14" height="14" patternUnits="userSpaceOnUse">
              <rect width="14" height="14" fill="#454b50" opacity="0.75" />
              <circle cx="4" cy="5" r="2.4" fill="#22262a" />
              <circle cx="10" cy="11" r="2" fill="#5d6468" />
            </pattern>
          </defs>
          <rect x="36" y="36" width="748" height="300" rx="18" fill="#f4f8fc" stroke="#7d8b98" strokeWidth="3" />
          <rect x="52" y="120" width="716" height="200" rx="12" fill="#bfdbfe" opacity="0.5" />
          <text x="410" y="106" textAnchor="middle" fontSize="14" fill="#334155">
            warm electrolyte (virtual) — no battery needed
          </text>

          {/* Aluminium foil: atoms give up electrons */}
          <path d="M 150 120 L 210 112 L 224 170 L 200 220 L 226 272 L 204 316 L 152 306 Z" fill="#aeb9c2" stroke="#4b5563" strokeWidth="3" strokeLinejoin="round" />
          {([
            [176, 176],
            [192, 220],
            [178, 268],
          ] as const).map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="14" fill="#dbe3e8" stroke="#5b6a74" strokeWidth="2" />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">Al</text>
            </g>
          ))}
          <text x="188" y="94" textAnchor="middle" fontSize="14" fontWeight="700" fill="#991b1b">oxidation: Al loses e−</text>
          <text x="188" y="330" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1f2937">aluminium (can darken)</text>

          {/* Electron handover through the touching metals */}
          <path d="M 230 238 C 330 220, 430 232, 520 240" fill="none" stroke="#b91c1c" strokeWidth="4" strokeLinecap="round" markerEnd={`url(#${uid}-arrow-e)`} />
          <text x="370" y="212" textAnchor="middle" fontSize="15" fontWeight="700" fill="#991b1b">e− through touching metals</text>

          {/* Ion shuttle in the electrolyte */}
          <path d="M 240 292 C 360 306, 480 282, 560 258" fill="none" stroke="#0f766e" strokeWidth="3" strokeDasharray="8 7" markerEnd={`url(#${uid}-arrow-ion)`} />
          {([
            [330, 296],
            [460, 284],
          ] as const).map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="13" fill="#ccfbf1" stroke="#0f766e" strokeWidth="2" />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="15" fontWeight="700" fill="#134e4a">±</text>
            </g>
          ))}
          <text x="400" y="322" textAnchor="middle" fontSize="13" fill="#115e59">ions carry charge in the electrolyte</text>

          {/* Silver surface: tarnish compound reduced back to silver metal */}
          <ellipse cx="648" cy="240" rx="104" ry="66" fill="#ccd4da" stroke="#5b6a74" strokeWidth="3" />
          <path d="M 570 196 L 640 182 L 700 204 L 690 232 L 600 240 L 566 220 Z" fill={`url(#${uid}-diag-tarnish)`} opacity="0.9" />
          <text x="636" y="214" textAnchor="middle" fontSize="13" fontWeight="700" fill="#e5e7eb">tarnish</text>
          {([
            [596, 266],
            [636, 278],
            [678, 264],
          ] as const).map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="10" fill="#f8fafc" stroke="#64748b" strokeWidth="1.6" />
          ))}
          <text x="640" y="282" textAnchor="middle" fontSize="12" fontWeight="700" fill="#334155">Ag</text>
          <text x="648" y="160" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1e40af">reduction: tarnish + e− → silver</text>
          <text x="648" y="330" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1f2937">silver item (bulk silver stays)</text>
        </svg>
      )}
    </figure>
  )
}

export function QuickSilverBench({
  def,
  state,
  dispatch,
  presentation = 'interactive',
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
  /** Renderer equivalence label: 'static' is the flat 2D tier — same bench, same outcome. */
  presentation?: 'interactive' | 'static'
}) {
  const uid = useId().replace(/:/g, '')
  const arrangementVar = def.variables.find((v) => v.id === 'arrangement')
  const rawArrangement = state.apparatus['arrangement']
  const arrangement = (QUICK_ARRANGEMENTS as readonly string[]).includes(rawArrangement as string)
    ? (rawArrangement as QuickArrangement)
    : undefined
  const selectable = state.phase === 'setup'
  const band = quickDurationBand(state.simulatedMinutes)
  const code = currentQuickCode(state)
  const traits = currentQuickTraits(state)
  const trials = useMemo(() => recordedQuickTrials(state), [state])
  const latestByArrangement = useMemo(() => latestQuickByArrangement(trials), [trials])
  const comparison = quickComparison(latestByArrangement)
  const sceneDesc = arrangement
    ? `${ARRANGEMENT_LABELS[arrangement]}. ${code ? observationValueText(code) : t.quickPreviewNote}`
    : t.quickPreviewNote
  const feedback = quickFeedback(arrangement)

  return (
    <div
      className="labframe-silver"
      data-testid="quick-silver-bench"
      data-presentation={presentation}
      data-arrangement={arrangement ?? 'unset'}
      data-appearance={code ?? 'none'}
      data-tarnish={traits.tarnish}
      data-aluminium={traits.aluminium}
      data-duration-band={band}
      data-feedback={feedback}
    >
      <p className="labframe-exp2-caption">{t.quickCaption}</p>
      <p role="note" className="labframe-exp2-note">
        {t.quickSafetyNote}
      </p>

      <figure className="labframe-silver-scene">
        <QuickScene arrangement={arrangement} tarnish={traits.tarnish} aluminium={traits.aluminium} desc={sceneDesc} />
        <figcaption className="labframe-silver-status">
          {arrangement && (
            <span>
              <strong>{ARRANGEMENT_LABELS[arrangement]}.</strong> {arrangementSummary(arrangement)}
            </span>
          )}
          <span>{t.quickDurationCurrent(BAND_LABELS[band], formatSimulatedMinutes(state.simulatedMinutes))}.</span>
          <span>{t.quickRendererNote}</span>
          {code ? (
            <span>
              <strong>{observationValueText(code)}.</strong>
              {/* A13: the reduction/oxidation reading is an explanation, so it waits for Explain and only describes a lifted result. */}
              {(state.phase === 'explain' || state.phase === 'complete') && traits.tarnish === 'lifted' && (
                <> {t.quickNotAbrasionNote}</>
              )}
            </span>
          ) : (
            <span>{t.quickPreviewNote}</span>
          )}
          {code && traits.tarnish === 'lifted' && (
            <span className="labframe-exp2-chips">
              <span className="labframe-exp2-chip" data-chip="tarnish-lifted">
                {t.quickTarnishLifted}
              </span>
              <span className="labframe-exp2-chip" data-chip="aluminium-darkened">
                {t.quickAluminiumDarkened}
              </span>
            </span>
          )}
        </figcaption>
      </figure>

      <div className="labframe-silver-closeups" aria-label={`${t.quickCloseSilverTitle} · ${t.quickCloseAluminiumTitle}`}>
        <figure className="labframe-silver-closeup">
          <div
            className={`labframe-quick-silver-swatch is-${traits.tarnish}`}
            data-testid="quick-silver-closeup"
            data-tarnish={traits.tarnish}
            aria-hidden="true"
          >
            <span>Ag</span>
          </div>
          <figcaption>
            <strong>{t.quickCloseSilverTitle}</strong>
            <span>{traits.tarnish === 'lifted' ? t.quickTarnishLifted : t.quickTarnishStrong}</span>
          </figcaption>
        </figure>
        <figure className="labframe-silver-closeup">
          <div
            className={`labframe-quick-aluminium-swatch is-${traits.aluminium}`}
            data-testid="quick-aluminium-closeup"
            data-aluminium={traits.aluminium}
            aria-hidden="true"
          >
            <span>Al</span>
          </div>
          <figcaption>
            <strong>{t.quickCloseAluminiumTitle}</strong>
            <span>{traits.aluminium === 'darkened' ? t.quickAluminiumDarkened : t.quickAluminiumBright}</span>
            <span>{t.quickCloseAluminiumNote}</span>
          </figcaption>
        </figure>
      </div>
      <p className="labframe-silver-coverage-note">{t.quickCoverageNote}</p>

      {selectable ? (
        <>
          <p className="labframe-silver-feedback" role="status" aria-live="polite" data-feedback={feedback}>
            {arrangementSummary(arrangement)}
          </p>
          <fieldset className="labframe-var labframe-silver-var">
            <legend>{arrangementVar?.label ?? t.quickArrangementTitle}</legend>
            <p className="labframe-var-note">{t.quickArrangementNote}</p>
            <div className="labframe-silver-modes">
              {QUICK_ARRANGEMENTS.map((a) => (
                <label key={a} className="labframe-silver-mode" data-arrangement-option={a}>
                  <input
                    type="radio"
                    name={`${uid}-arrangement`}
                    value={a}
                    checked={arrangement === a}
                    aria-label={ARRANGEMENT_LABELS[a]}
                    onChange={() => dispatch({ type: 'setVariable', id: 'arrangement', value: a })}
                  />
                  <span className="labframe-silver-mode-name">{ARRANGEMENT_SHORT[a]}</span>
                  <span className="labframe-silver-mode-desc">{ARRANGEMENT_LABELS[a]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="labframe-var labframe-silver-var">
            <legend>{t.quickDurationTitle}</legend>
            <p className="labframe-var-note">{t.quickDurationNote}</p>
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
      ) : null}

      {/* A13: the mechanism diagram waits for Explain, after the learner has observed. */}
      {(state.phase === 'explain' || state.phase === 'complete') && <QuickDiagram />}

      <h3 className="labframe-exp2-list-title">{t.quickRecordedTitle}</h3>
      <div className="labframe-silver-compare">
        {QUICK_ARRANGEMENTS.map((a) => {
          const latest = latestByArrangement[a]
          return (
            <div key={a} className="labframe-silver-compare-item" data-latest-arrangement={a}>
              <strong>{ARRANGEMENT_SHORT[a]}</strong>
              <span>{latest ? observationValueText(latest.code) : t.quickNotTested}</span>
              {latest && <span>{t.quickRecordedAt(formatSimulatedMinutes(latest.minutes))}</span>}
            </div>
          )
        })}
      </div>
      {comparison && (
        <p className="labframe-exp2-note" role="status" data-quick-comparison={comparison}>
          {comparison === 'lift-vs-stay' ? t.quickCompareLiftVsStay : t.quickCompareBothStay}
        </p>
      )}
      {trials.length === 0 ? (
        <p className="labframe-exp2-note">{t.quickRecordedEmpty}</p>
      ) : (
        <ol className="labframe-exp2-list">
          {trials.map((trial) => (
            <li key={trial.seq} data-recorded-arrangement={trial.arrangement} data-recorded-code={trial.code}>
              <strong>{ARRANGEMENT_SHORT[trial.arrangement]}</strong> — {observationValueText(trial.code)} (
              {t.quickRecordedAt(formatSimulatedMinutes(trial.minutes))})
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
