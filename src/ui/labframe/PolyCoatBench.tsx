// Experiment 4 virtual bench: soda-can aluminium samples (with the polymer
// liner as supplied, or bare with the liner removed) compared across the
// six guide environments, plus an optional labelled cross-section of the
// can wall (polymer liner / oxide film / aluminium metal). Every appearance
// comes only from recorded domain evidence (see polyCoatView.ts): a
// combination never run draws pristine, and its recorded simulated
// checkpoint time is shown. During setup the sample cards and environment
// vessels are the real radio controls; later they are inspection figures.
// This component computes no outcome.
import { explanationShown } from './benchContract'
import { useId, useMemo, useState } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { formatSimulatedMinutes, observationValueText } from './format'
import {
  polyCoatTraits,
  recordedPolyCoatCount,
  recordedPolyCoatLooks,
  POLYCOAT_ENVIRONMENTS,
  POLYCOAT_SAMPLES,
  type PolyCoatEnvironment,
  type PolyCoatSample,
  type PolyCoatTraits,
} from './polyCoatView'

const t = strings.lab

const INK = '#102a3c'
const HEAT = '#9c4a38'
const COPPER = '#b87333'

const BUBBLES: readonly [number, number, number][] = [
  [48, 86, 2.4],
  [60, 74, 3],
  [72, 84, 2.6],
  [54, 96, 2.1],
  [66, 97, 2.3],
]

/** One can sample: aluminium wall, polymer liner film when lined, and the recorded-evidence traits. */
function CanSample({
  traits,
  lined,
  damaged = false,
  inLiquid,
}: {
  traits: PolyCoatTraits
  lined: boolean
  damaged?: boolean
  inLiquid: boolean
}) {
  const showFilm = lined || damaged || traits.linerRemains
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
          <ellipse cx="60" cy="76" rx="12" ry="6" fill={COPPER} opacity="0.9" />
          <ellipse cx="60" cy="96" rx="12" ry="6" fill={COPPER} opacity="0.85" />
          <ellipse cx="60" cy="114" rx="11" ry="5" fill={COPPER} opacity="0.8" />
        </>
      )}
      {showFilm &&
        (damaged || traits.scratch ? (
          <>
            <rect x="51" y="58" width="7" height="64" rx="1" fill="#efe6cf" opacity="0.9" stroke="#8a7a63" strokeWidth="1.2" />
            <rect x="62" y="58" width="7" height="64" rx="1" fill="#efe6cf" opacity="0.9" stroke="#8a7a63" strokeWidth="1.2" />
          </>
        ) : (
          <rect x="51" y="58" width="18" height="64" rx="1" fill="#efe6cf" opacity="0.9" stroke="#8a7a63" strokeWidth="1.2" />
        ))}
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
        <g fill="none" stroke={HEAT} strokeWidth="2" strokeLinecap="round" opacity="0.8" className="labframe-poly-heat">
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

/**
 * Optional cross-section of the can wall for one recorded combination:
 * polymer liner (applied barrier), oxide film (natural passivation) and
 * aluminium metal, with deposited copper shown as its own band. Layer
 * states follow the recorded traits; the HTML legend beside/below carries
 * each layer's function so nothing is picture-only.
 */
function CanCrossSection({
  traits,
  sampleKind,
  envName,
  stateLine,
  reveal,
}: {
  traits: PolyCoatTraits
  sampleKind: PolyCoatSample
  envName: string
  stateLine: string
  /** The layer notes explain outcomes, so they wait for the Explain stage (A10). */
  reveal: boolean
}) {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  const showFilm = sampleKind !== 'bare' || traits.linerRemains
  const damagedFilm = sampleKind === 'damaged'
  const oxideBroken = traits.vigorous
  const oxideDull = traits.dull && !oxideBroken
  const layerX = 150
  const layerW = 250
  const linerY = 92
  const oxideY = showFilm ? linerY + 32 : linerY
  const metalY = oxideY + 16
  const metalH = traits.linerRemains ? 34 : 56
  return (
    <figure className="labframe-diagram labframe-poly-cross">
      <figcaption>
        <strong>{t.polyCrossTitle}.</strong> {t.polyCrossAlt}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.polyCrossHide : t.polyCrossShow}
      </button>
      {reveal && (
        <ul className="labframe-diagram-points">
          <li>{t.polyLayerLiner}</li>
          <li>{t.polyLayerOxide}</li>
          <li>{t.polyLayerMetal}</li>
          <li>{t.polyLayerCopper}</li>
        </ul>
      )}
      <p className="labframe-poly-cross-state">
        <strong>{envName}:</strong> {stateLine}
      </p>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid="polycoat-cross-section-svg"
          viewBox="0 0 560 300"
          role="img"
          aria-label={t.polyCrossAlt}
          className="labframe-diagram-svg"
        >
          {/* virtual environment band */}
          <rect x="40" y="16" width="480" height="44" rx="6" fill="#b7d0dc" opacity="0.5" stroke={INK} strokeWidth="1.5" />
          <text x="58" y="44" fontSize={16} fontWeight={700} fill={INK}>
            {envName} (virtual)
          </text>
          {traits.heat && (
            <g fill="none" stroke={HEAT} strokeWidth="2" strokeLinecap="round" opacity="0.85" className="labframe-poly-heat">
              <path d="M468 52 q5-7 0-13 q-5-6 0-12" />
              <path d="M488 52 q5-7 0-13 q-5-6 0-12" />
              <path d="M508 52 q5-7 0-13 q-5-6 0-12" />
            </g>
          )}

          {/* polymer liner layer */}
          {showFilm && (
            <>
              {damagedFilm ? (
                <>
                  <rect x={layerX} y={linerY} width={layerW / 2 - 14} height="24" rx="3" fill="#efe6cf" stroke="#8a7a63" strokeWidth="1.5" />
                  <rect x={layerX + layerW / 2 + 14} y={linerY} width={layerW / 2 - 14} height="24" rx="3" fill="#efe6cf" stroke="#8a7a63" strokeWidth="1.5" />
                </>
              ) : (
                <rect
                  x={layerX}
                  y={linerY}
                  width={layerW}
                  height="24"
                  rx="3"
                  fill="#efe6cf"
                  stroke="#8a7a63"
                  strokeWidth="1.5"
                  strokeDasharray={traits.linerRemains ? '6 4' : undefined}
                />
              )}
              <text x={layerX + layerW + 16} y={linerY + 17} fontSize={14} fontWeight={700} fill={INK}>
                Polymer liner
              </text>
              {traits.linerRemains && (
                <text x={layerX + layerW + 16} y={linerY + 34} fontSize={12} fill={INK}>
                  (left behind)
                </text>
              )}
            </>
          )}

          {/* oxide layer: intact, thinned, or broken into segments */}
          {oxideBroken ? (
            <g fill="#7d8b94">
              <rect x={layerX} y={oxideY} width="70" height="10" rx="2" />
              <rect x={layerX + 92} y={oxideY} width="58" height="10" rx="2" />
              <rect x={layerX + layerW - 78} y={oxideY} width="78" height="10" rx="2" />
            </g>
          ) : (
            <rect
              x={layerX}
              y={oxideY + (oxideDull ? 2 : 0)}
              width={layerW}
              height={oxideDull ? 6 : 10}
              rx="2"
              fill="#7d8b94"
              opacity={oxideDullOp(oxideDull)}
            />
          )}
          <text x={layerX + layerW + 16} y={oxideY + 10} fontSize={14} fontWeight={700} fill={INK}>
            Oxide film{oxideBroken ? ' (broken)' : oxideDull ? ' (disturbed)' : ''}
          </text>

          {/* aluminium metal, with deposited-copper band where recorded */}
          <rect x={layerX} y={metalY} width={layerW} height={metalH} rx="3" fill="#b8c7d0" stroke={INK} strokeWidth="1.5" />
          {traits.copperDeposit && (
            <>
              <rect x={layerX} y={metalY} width={layerW} height="14" fill={COPPER} opacity="0.9" />
              <text x={layerX + layerW + 16} y={metalY + 12} fontSize={14} fontWeight={700} fill={INK}>
                Deposited copper
              </text>
            </>
          )}
          <text x={layerX + layerW + 16} y={metalY + (traits.copperDeposit ? 32 : 20)} fontSize={14} fontWeight={700} fill={INK}>
            Aluminium
          </text>
          {traits.linerRemains && (
            <g stroke="#8a7a63" strokeWidth="1.5" strokeDasharray="4 4">
              <line x1={layerX + 30} y1={linerY + 24} x2={layerX + 30} y2={oxideY} />
              <line x1={layerX + layerW - 30} y1={linerY + 24} x2={layerX + layerW - 30} y2={oxideY} />
            </g>
          )}

          {traits.vigorous &&
            BUBBLES.map(([x, y, r], i) => (
              <circle
                key={i}
                cx={layerX + 30 + x * 1.6}
                cy={70 - (y - 74) * 0.4}
                r={r + 0.6}
                fill="#eaf4f8"
                stroke="#8fb2c4"
                strokeWidth="0.8"
                className="labframe-exp1-bubble"
                style={{ animationDelay: `${i * 0.3}s` }}
              />
            ))}
        </svg>
      )}
    </figure>
  )
}

function oxideDullOp(dull: boolean): number {
  return dull ? 0.6 : 1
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
  const displaySample: PolyCoatSample = selectedSample === 'bare' || selectedSample === 'damaged' ? selectedSample : 'lined'
  const recordedCount = recordedPolyCoatCount(looks)
  const anyWater = POLYCOAT_SAMPLES.some((s) => looks[s].water !== undefined)

  const optionLabel = (id: string): string => (t.options as Record<string, string>)[id] ?? id
  const withWhen = (sample: PolyCoatSample, env: PolyCoatEnvironment): string | undefined => {
    const look = looks[sample][env]
    if (!look) return undefined
    return `${observationValueText(look.code)} (${t.polyRecordedAt(formatSimulatedMinutes(look.minutes))})`
  }
  const statusFor = (env: PolyCoatEnvironment): string => {
    const recorded = withWhen(displaySample, env)
    if (recorded !== undefined) return recorded
    return looks.lined[env] === undefined && looks.bare[env] === undefined && looks.damaged[env] === undefined
      ? t.steelNotTested
      : t.steelNotRecorded
  }
  const listLine = (env: PolyCoatEnvironment): string => {
    if (looks.lined[env] === undefined && looks.bare[env] === undefined && looks.damaged[env] === undefined) return t.steelNotTested
    return `${t.polyLinedShort}: ${withWhen('lined', env) ?? t.steelNotRecorded} · ${t.polyBareShort}: ${withWhen('bare', env) ?? t.steelNotRecorded} · ${t.polyDamagedShort}: ${withWhen('damaged', env) ?? t.steelNotRecorded}`
  }

  const inspectSpots: readonly { key: string; sample: PolyCoatSample; label: string }[] = [
    { key: 'intact', sample: 'lined', label: t.polySpotIntact },
    { key: 'scratched', sample: 'damaged', label: t.polySpotScratched },
    { key: 'bare-edge', sample: 'bare', label: t.polySpotBare },
  ]
  const crossEnv: PolyCoatEnvironment =
    selectedEnv ?? POLYCOAT_ENVIRONMENTS.find((e) => looks[displaySample][e] !== undefined) ?? 'water'

  return (
    <div className="labframe-poly">
      <p role="note" className="labframe-exp1-caption">
        {t.polyCoatCaption}
      </p>
      <p className="labframe-poly-progress">{t.polyProgress(recordedCount, POLYCOAT_SAMPLES.length * POLYCOAT_ENVIRONMENTS.length)}</p>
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
                <CanSample traits={polyCoatTraits(undefined)} lined={s === 'lined'} damaged={s === 'damaged'} inLiquid={false} />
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
        <p className="labframe-exp1-note">{t.polyExtensionNote}</p>
      </fieldset>
      <fieldset className="labframe-var labframe-poly-var">
        <legend>{environmentVar?.label}</legend>
        <div className="labframe-poly-grid">
          {POLYCOAT_ENVIRONMENTS.map((env) => {
            const code = looks[displaySample][env]?.code
            const traits = polyCoatTraits(code)
            const isChosen = selectedEnv === env
            const statusId = `${uid}-poly-${env}`
            const inner = (
              <>
                <CanSample traits={traits} lined={displaySample === 'lined'} damaged={displaySample === 'damaged'} inLiquid />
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
      {/* The optional market application reads recorded water evidence, so it
          appears once there is some; it never sets the sample (the sample
          cards above do), so no choice is offered twice (A10). */}
      {anyWater && (
      <div className="labframe-poly-inspect">
        <h3 className="labframe-exp1-list-title">{t.polyInspectTitle}</h3>
        <div className="labframe-poly-inspect-grid" role="group" aria-label={t.polyInspectTitle}>
          {inspectSpots.map((spot) => {
            const spotTraits = polyCoatTraits(looks[spot.sample]['water']?.code)
            const spotText = withWhen(spot.sample, 'water') ?? t.steelNotTested
            const spotInner = (
              <>
                <CanSample traits={spotTraits} lined={spot.sample === 'lined'} damaged={spot.sample === 'damaged'} inLiquid={false} />
                <span className="labframe-exp1-name">{spot.label}</span>
                <span className="labframe-exp1-status">{spotText}</span>
              </>
            )
            const spotShared = {
              className: 'labframe-exp1-vessel',
              'data-inspect': spot.key,
              'data-inspect-sample': spot.sample,
            } as const
            return (
              <div key={spot.key} {...spotShared}>
                {spotInner}
              </div>
            )
          })}
        </div>
        <p className="labframe-exp1-note">{t.polyInspectNote}</p>
      </div>
      )}
      {recordedCount > 0 && (
      <CanCrossSection
        traits={polyCoatTraits(looks[displaySample][crossEnv]?.code)}
        sampleKind={displaySample}
        envName={optionLabel(crossEnv)}
        stateLine={statusFor(crossEnv)}
        reveal={explanationShown(state)}
      />
      )}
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
