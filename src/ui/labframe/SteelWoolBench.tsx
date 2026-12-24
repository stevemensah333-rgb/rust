// Experiment 1 virtual bench: four identical steel-wool vessels drawn from
// recorded domain evidence only (see steelWoolView.ts for the code → trait
// mapping). During setup each vessel is the real radio control for the
// 'medium' apparatus variable; in later phases the vessels are inspection
// figures showing the latest recorded look per liquid. This component never
// computes an outcome: an unrecorded look draws pristine wool.
import { useId, useMemo, useState } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { strings } from '../../content/strings'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import { observationValueText } from './format'
import { hiddenGuideChannels, lookAt } from '../../sim/completion'
import {
  recordedSteelWoolLooks,
  steelWoolEarlyTextOpen,
  steelWoolTraits,
  STEEL_WOOL_MEDIA,
  type SteelWoolMedium,
  type SteelWoolTraits,
} from './steelWoolView'

type Look = 'early' | 'late'

const t = strings.lab

/** Curly steel-wool strands — the same sample design in every vessel. */
const STRANDS: readonly string[] = [
  'M30 124c-5-9 3-13 1-21c-2-7 4-10 2-16',
  'M45 126c-5-11 3-15 1-24c-2-8 5-11 3-18',
  'M60 127c-4-12 3-16 1-25c-2-9 4-12 2-18',
  'M75 126c-4-11 3-15 1-23c-2-8 4-11 2-16',
  'M90 124c-5-9 2-13 0-20c-2-6 4-9 1-14',
  'M37 127c-3-7 2-11 0-17',
  'M83 127c-3-7 2-11 0-17',
]

const PARTICLES: readonly [number, number][] = [
  [36, 121],
  [50, 125],
  [63, 122],
  [77, 125],
  [89, 120],
]

const RUST_FLECKS: readonly [number, number][] = [
  [40, 118],
  [58, 124],
  [74, 119],
  [86, 123],
]

/** Small spots along the strands, inside the wool mass. */
const RUST_SPOTS: readonly [number, number][] = [
  [31, 110],
  [46, 104],
  [61, 112],
  [76, 106],
  [89, 112],
  [53, 118],
]

const BUBBLES: readonly [number, number, number][] = [
  [42, 90, 2.4],
  [56, 78, 3.2],
  [70, 86, 2.6],
  [82, 74, 2.2],
  [48, 98, 2],
  [64, 94, 2.8],
  [78, 98, 2.1],
]

/** One vessel. Traits come only from a recorded observation code. */
export function WoolVessel({ traits, filled = true }: { traits: SteelWoolTraits; filled?: boolean }) {
  const strands = traits.disintegrated ? STRANDS.filter((_, i) => i !== 2 && i !== 5 && i !== 6) : STRANDS
  const strandStroke = traits.darkened ? '#4d4239' : traits.bubbles ? '#77858e' : '#93a3ad'
  const blobFill = traits.darkened ? '#6b5d52' : '#aebbc2'
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true" focusable="false" className="labframe-exp1-svg">
      {/* liquid */}
      {filled && <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill="#b7d0dc" opacity="0.5" />}
      {traits.murk && <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill="#ddd3bf" opacity="0.45" />}
      {/* rust-coloured liquid (cKit Exp. 1 p. 4, cup 4 at 15–20 minutes) */}
      {traits.rustLiquid && <path d="M27 50 L93 50 L90 126 Q60 133 30 126 Z" fill="var(--rust-2)" opacity="0.4" />}
      {/* wool mass */}
      <ellipse cx="60" cy="112" rx="33" ry="17" fill={blobFill} opacity="0.55" />
      <g
        transform={traits.disintegrated ? 'translate(0 3) rotate(-2 60 120)' : undefined}
        fill="none"
        strokeLinecap="round"
      >
        {strands.map((d, i) => (
          <path key={i} d={d} stroke={strandStroke} strokeWidth="2.4" />
        ))}
        {traits.rust &&
          STRANDS.map((d, i) => (
            <path key={`rust-${i}`} d={d} stroke="var(--rust-2)" strokeWidth="4" opacity="0.45" />
          ))}
      </g>
      {traits.rust &&
        RUST_FLECKS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="var(--rust-3)" />)}
      {/* minute rust spots on the strands (cKit Exp. 1 p. 4, cup 2 at 15–20 minutes) */}
      {traits.rustSpots &&
        RUST_SPOTS.map(([x, y], i) => <circle key={`spot-${i}`} cx={x} cy={y} r="1.2" fill="var(--rust-3)" />)}
      {traits.murk &&
        PARTICLES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.7" fill="#8a7a63" />)}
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
            className="labframe-exp1-bubble"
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

export function SteelWoolBench({
  def,
  state,
  dispatch,
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
}) {
  const uid = useId().replace(/:/g, '')
  const mediumVar = def.variables.find((v) => v.id === 'medium')
  const looks = useMemo(() => recordedSteelWoolLooks(state), [state])
  const [lookChoice, setLookChoice] = useState<Look | null>(null)
  const anyLate = STEEL_WOOL_MEDIA.some((m) => looks[m].late !== undefined)
  const look: Look = lookChoice ?? (anyLate ? 'late' : 'early')
  const selectable = state.phase === 'setup'
  const selected = state.apparatus['medium']
  // At the guide's initial and 5-minute looks there is no reference picture:
  // the liquid on test says so instead of drawing an outcome.
  const onTest = state.phase === 'run' || state.phase === 'observe' ? selected : undefined
  const noReference = lookAt(def, state.simulatedMinutes)?.noReference === true
  // Rules version 2: a liquid's 15–20-minute guide text waits for that trial's own note (the drawing stays).
  const earlyOpen = useMemo(
    () => steelWoolEarlyTextOpen(state, (attempt) => !hiddenGuideChannels(def, state, attempt).has('early-observation')),
    [def, state],
  )
  const earlyText = (m: SteelWoolMedium, code: string) => (earlyOpen[m] ? observationValueText(code) : t.steelNoteFirst)

  const liquidName = (m: SteelWoolMedium): string =>
    (t.options as Record<string, string>)[m] ?? m
  const statusFor = (m: SteelWoolMedium): string => {
    if (noReference && onTest === m) return t.steelNoReference
    const l = looks[m]
    if (l.early === undefined && l.late === undefined) return t.steelNotTested
    const code = look === 'early' ? l.early : l.late
    if (code === undefined) return t.steelNotRecorded
    return look === 'early' ? earlyText(m, code) : observationValueText(code)
  }
  const listText = (m: SteelWoolMedium): string => {
    const l = looks[m]
    if (l.early === undefined && l.late === undefined) return t.steelNotTested
    const early = l.early !== undefined ? earlyText(m, l.early) : t.steelNotRecorded
    const late = l.late !== undefined ? observationValueText(l.late) : t.steelNotRecorded
    return `${t.steelLookEarly}: ${early} · ${t.steelLookLate}: ${late}`
  }

  return (
    <div className="labframe-exp1">
      <p role="note" className="labframe-exp1-caption">
        {t.steelWoolCaption}
      </p>
      {/* Only one look can be on the vessels until a later look is recorded,
          so the switch appears once there is something to compare (A09). */}
      {anyLate && (
      <div className="labframe-exp1-looks" role="group" aria-label={t.steelLooksLabel}>
        <button
          type="button"
          aria-pressed={look === 'early'}
          className="labframe-exp1-look"
          onClick={() => setLookChoice('early')}
        >
          {t.steelLookEarly}
        </button>
        <button
          type="button"
          aria-pressed={look === 'late'}
          className="labframe-exp1-look"
          onClick={() => setLookChoice('late')}
        >
          {t.steelLookLate}
        </button>
      </div>
      )}
      <p className="labframe-exp1-note">{t.steelRecordedNote}</p>
      <fieldset className="labframe-var labframe-exp1-var">
        <legend>{mediumVar?.label}</legend>
        <div className="labframe-exp1-grid">
          {STEEL_WOOL_MEDIA.map((m) => {
            const code = look === 'early' ? looks[m].early : looks[m].late
            const traits = steelWoolTraits(code)
            const isChosen = selected === m
            const statusId = `${uid}-steel-${m}`
            const inner = (
              <>
                <WoolVessel traits={traits} />
                <span className="labframe-exp1-name">{liquidName(m)}</span>
                <span id={statusId} className="labframe-exp1-status">
                  {statusFor(m)}
                </span>
                {isChosen && <span className="labframe-exp1-chosen">{t.steelChosen}</span>}
              </>
            )
            const shared = {
              className: `labframe-exp1-vessel${isChosen ? ' is-selected' : ''}`,
              'data-medium': m,
              'data-look': look,
              'data-recorded': noReference && onTest === m ? 'no-reference' : code ?? 'none',
              'data-rust': String(traits.rust),
              'data-darkened': String(traits.darkened),
              'data-bubbles': String(traits.bubbles),
            } as const
            return selectable ? (
              <label key={m} {...shared}>
                <input
                  type="radio"
                  className="rc-visually-hidden"
                  name={`${uid}-medium`}
                  value={m}
                  checked={isChosen}
                  aria-label={liquidName(m)}
                  aria-describedby={statusId}
                  onChange={() => dispatch({ type: 'setVariable', id: 'medium', value: m })}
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
      <h3 className="labframe-exp1-list-title">{t.steelListTitle}</h3>
      <ul className="labframe-exp1-list">
        {STEEL_WOOL_MEDIA.map((m) => (
          <li key={m}>
            <strong>{liquidName(m)}</strong> — {listText(m)}
          </li>
        ))}
      </ul>
    </div>
  )
}
