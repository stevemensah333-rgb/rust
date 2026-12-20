// Experiment 4 virtual bench: soda-can aluminium samples (with the polymer
// liner as supplied, or bare with the liner removed) compared across the
// six guide environments. Appearance comes only from recorded domain
// evidence (see polyCoatView.ts): a combination never run draws pristine.
// During setup the sample cards and environment vessels are the real radio
// controls for the 'sample' and 'environment' apparatus variables; later
// they are inspection figures. This component computes no outcome.
import { useId, useMemo } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { observationValueText } from './format'
import {
  polyCoatTraits,
  recordedPolyCoatLooks,
  POLYCOAT_ENVIRONMENTS,
  POLYCOAT_SAMPLES,
  type PolyCoatEnvironment,
  type PolyCoatSample,
  type PolyCoatTraits,
} from './polyCoatView'

const t = strings.lab

const BUBBLES: readonly [number, number, number][] = [
  [48, 86, 2.4],
  [60, 74, 3],
  [72, 84, 2.6],
  [54, 96, 2.1],
  [66, 97, 2.3],
]

/** One can sample: aluminium wall, polymer liner film when lined, and the recorded-evidence traits. */
function CanSample({ traits, lined, inLiquid }: { traits: PolyCoatTraits; lined: boolean; inLiquid: boolean }) {
  const showFilm = lined || traits.linerRemains
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" focusable="false" className="labframe-exp1-svg">
      {inLiquid && <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill="#b7d0dc" opacity="0.5" />}
      {/* can wall (thinned to a remnant when the liner was left behind) */}
      <rect
        x={traits.linerRemains ? 52 : 47}
        y="54"
        width={traits.linerRemains ? 16 : 26}
        height="72"
        rx="2"
        fill="#b8c7d0"
        stroke="#7d8b94"
        strokeWidth="2"
        opacity={traits.linerRemains ? 0.55 : 1}
      />
      {traits.dull && (
        <>
          <ellipse cx="60" cy="82" rx="11" ry="7" fill="#9a8f7a" opacity="0.5" />
          <ellipse cx="60" cy="106" rx="10" ry="6" fill="#9a8f7a" opacity="0.45" />
        </>
      )}
      {traits.copperDeposit && (
        <>
          <ellipse cx="60" cy="76" rx="12" ry="6" fill="#b87333" opacity="0.9" />
          <ellipse cx="60" cy="96" rx="12" ry="6" fill="#b87333" opacity="0.85" />
          <ellipse cx="60" cy="114" rx="11" ry="5" fill="#b87333" opacity="0.8" />
        </>
      )}
      {showFilm && (
        <rect x="51" y="58" width="18" height="64" rx="1" fill="#efe6cf" opacity="0.9" stroke="#8a7a63" strokeWidth="1.2" />
      )}
      {traits.vigorous &&
        BUBBLES.map(([x, y, r], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill="#eaf4f8"
            stroke="#8fb2c4"
            strokeWidth="0.8"
            className="labframe-exp1-bubble"
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}
      {traits.heat && (
        <g fill="none" stroke="var(--rust-2)" strokeWidth="2" strokeLinecap="round" opacity="0.85" className="labframe-poly-heat">
          <path d="M44 46 q4-6 0-12 q-4-6 0-12" />
          <path d="M60 48 q4-6 0-12 q-4-6 0-12" />
          <path d="M76 46 q4-6 0-12 q-4-6 0-12" />
        </g>
      )}
      {inLiquid && (
        <>
          <path d="M23 17 L97 17 L92 127 Q60 135 28 127 Z" fill="none" stroke="#7d8b94" strokeWidth="2" />
          <path d="M18 14 H102" stroke="#7d8b94" strokeWidth="3" strokeLinecap="round" />
          <path d="M34 26 L32 92" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        </>
      )}
    </svg>
  )
}

export function PolyCoatBench({
  def,
  state,
  dispatch,
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
}) {
  const uid = useId().replace(/:/g, '')
  const sampleVar = def.variables.find((v) => v.id === 'sample')
  const environmentVar = def.variables.find((v) => v.id === 'environment')
  const looks = useMemo(() => recordedPolyCoatLooks(state), [state])
  const selectable = state.phase === 'setup'
  const selectedSample = state.apparatus['sample'] as PolyCoatSample | undefined
  const selectedEnv = state.apparatus['environment'] as PolyCoatEnvironment | undefined
  const displaySample: PolyCoatSample = selectedSample === 'bare' ? 'bare' : 'lined'

  const optionLabel = (id: string): string => (t.options as Record<string, string>)[id] ?? id
  const textFor = (sample: PolyCoatSample, env: PolyCoatEnvironment): string => {
    const code = looks[sample][env]
    return code !== undefined ? observationValueText(code) : t.steelNotRecorded
  }
  const statusFor = (env: PolyCoatEnvironment): string => {
    const code = looks[displaySample][env]
    if (code !== undefined) return observationValueText(code)
    return looks.lined[env] === undefined && looks.bare[env] === undefined ? t.steelNotTested : t.steelNotRecorded
  }
  const listLine = (env: PolyCoatEnvironment): string => {
    if (looks.lined[env] === undefined && looks.bare[env] === undefined) return t.steelNotTested
    return `${t.polyLinedShort}: ${textFor('lined', env)} · ${t.polyBareShort}: ${textFor('bare', env)}`
  }

  return (
    <div className="labframe-poly">
      <p role="note" className="labframe-exp1-caption">
        {t.polyCoatCaption}
      </p>
      <fieldset className="labframe-var labframe-poly-var">
        <legend>{sampleVar?.label}</legend>
        <div className="labframe-poly-samples">
          {POLYCOAT_SAMPLES.map((s) => {
            const isChosen = selectedSample === s
            const shared = {
              className: `labframe-exp1-vessel${isChosen ? ' is-selected' : ''}`,
              'data-sample-card': s,
            } as const
            const inner = (
              <>
                <CanSample traits={polyCoatTraits(undefined)} lined={s === 'lined'} inLiquid={false} />
                <span className="labframe-exp1-name">{optionLabel(s)}</span>
                {isChosen && <span className="labframe-exp1-chosen">{t.steelChosen}</span>}
              </>
            )
            return selectable ? (
              <label key={s} {...shared}>
                <input
                  type="radio"
                  className="rc-visually-hidden"
                  name={`${uid}-sample`}
                  value={s}
                  checked={isChosen}
                  aria-label={optionLabel(s)}
                  onChange={() => dispatch({ type: 'setVariable', id: 'sample', value: s })}
                />
                {inner}
              </label>
            ) : (
              <div key={s} {...shared}>
                {inner}
              </div>
            )
          })}
        </div>
      </fieldset>
      <fieldset className="labframe-var labframe-poly-var">
        <legend>{environmentVar?.label}</legend>
        <div className="labframe-poly-grid">
          {POLYCOAT_ENVIRONMENTS.map((env) => {
            const code = looks[displaySample][env]
            const traits = polyCoatTraits(code)
            const isChosen = selectedEnv === env
            const statusId = `${uid}-poly-${env}`
            const inner = (
              <>
                <CanSample traits={traits} lined={displaySample === 'lined'} inLiquid />
                <span className="labframe-exp1-name">{optionLabel(env)}</span>
                <span id={statusId} className="labframe-exp1-status">
                  {statusFor(env)}
                </span>
                {isChosen && <span className="labframe-exp1-chosen">{t.steelChosen}</span>}
              </>
            )
            const shared = {
              className: `labframe-exp1-vessel${isChosen ? ' is-selected' : ''}`,
              'data-env': env,
              'data-sample': displaySample,
              'data-recorded': code ?? 'none',
              'data-vigorous': String(traits.vigorous),
              'data-copper': String(traits.copperDeposit),
              'data-shielded': String(traits.shielded),
              'data-liner-remains': String(traits.linerRemains),
            } as const
            return selectable ? (
              <label key={env} {...shared}>
                <input
                  type="radio"
                  className="rc-visually-hidden"
                  name={`${uid}-environment`}
                  value={env}
                  checked={isChosen}
                  aria-label={optionLabel(env)}
                  aria-describedby={statusId}
                  onChange={() => dispatch({ type: 'setVariable', id: 'environment', value: env })}
                />
                {inner}
              </label>
            ) : (
              <div key={env} {...shared}>
                {inner}
              </div>
            )
          })}
        </div>
      </fieldset>
      <h3 className="labframe-exp1-list-title">{t.polyListTitle}</h3>
      <ul className="labframe-exp1-list">
        {POLYCOAT_ENVIRONMENTS.map((env) => (
          <li key={env}>
            <strong>{optionLabel(env)}</strong> — {listLine(env)}
          </li>
        ))}
      </ul>
    </div>
  )
}
