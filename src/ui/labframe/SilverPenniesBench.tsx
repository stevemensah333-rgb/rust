// Experiment 6 close-up plating bench: one externally driven cell — copper
// penny, zinc electrode, virtual electrolyte and virtual external battery —
// drawn from recorded domain evidence only (see silverPenniesView.ts). The
// tactile layer is presentation-only: learners place the labelled positive
// and negative leads (radio targets, a source toggle, or tapping an
// electrode) and that selection maps onto the existing `circuitMode`
// apparatus variable; duration presets set simulated minutes. Outcomes,
// appearance codes and explanations stay domain-owned. Before a trial the
// scene previews wiring/labels only and draws no coating; afterwards the
// penny shows a zinc texture (patchy → bright, broad → bright/duller) OVER a
// visible copper rim — a coating state, never a coin swapping metals. This
// 2D bench is the renderer-independent equivalent: the same recorded outcome
// appears with or without WebGL/3D.
import { explanationShown } from './benchContract'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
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
  silverCoverageTrait,
  silverDurationBand,
  silverLeadFeedback,
  silverLeadsForMode,
  silverModeForLeads,
  SILVER_MODES,
  type SilverDurationBand,
  type SilverLeadFeedback,
  type SilverLeadSelection,
  type SilverLeadTarget,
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

const COVERAGE_LABELS = {
  none: t.silverCoverageNone,
  patchy: t.silverCoveragePatchy,
  broad: t.silverCoverageBroad,
} as const

const DURATION_PRESETS: readonly { band: SilverDurationBand; minutes: number }[] = [
  { band: 'none', minutes: 0 },
  { band: 'brief', minutes: 10 },
  { band: 'standard', minutes: SILVER_PENNY_STANDARD_MINUTES },
  { band: 'prolonged', minutes: SILVER_PENNY_PROLONGED_MINUTES + 60 },
]

type LeadPolarity = 'positive' | 'negative'

const ZINC_NODE_X: Record<LeadPolarity, number> = { positive: 172, negative: 200 }
const PENNY_NODE_X: Record<LeadPolarity, number> = { positive: 590, negative: 634 }
const BATTERY_POSITIVE_X = 492
const BATTERY_NEGATIVE_X = 368
/** Wire endpoint at the top face of each battery terminal. */
const BATTERY_Y = 42
/** Parallel overhead rails so the two leads never share a drawn segment. */
const POSITIVE_RAIL_Y = 14
const NEGATIVE_RAIL_Y = 25

function wirePath(fromX: number, fromY: number, toX: number, toY: number, railY: number): string {
  return `M ${fromX} ${fromY} V ${railY} H ${toX} V ${toY}`
}

function modeSummary(mode: SilverMode | undefined, feedback: SilverLeadFeedback): string {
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
      return feedback === 'unset' ? t.silverLeadUnsetFeedback : t.silverModeNote
  }
}

function LeadWire({
  polarity,
  target,
  sourceOn,
}: {
  polarity: LeadPolarity
  target: SilverLeadTarget
  sourceOn: boolean
}) {
  const isPositive = polarity === 'positive'
  const terminalX = isPositive ? BATTERY_POSITIVE_X : BATTERY_NEGATIVE_X
  const color = !sourceOn ? '#64748b' : isPositive ? '#b91c1c' : '#1d4ed8'
  const marker = isPositive ? 'url(#silver-arrow-positive)' : 'url(#silver-arrow-negative)'

  const railY = isPositive ? POSITIVE_RAIL_Y : NEGATIVE_RAIL_Y
  if (target === 'unconnected') {
    const stubX = terminalX + (isPositive ? 58 : -58)
    return (
      <g data-lead={polarity} data-target="unconnected">
        <path
          d={`M ${terminalX} ${BATTERY_Y} V ${railY} H ${stubX} V ${railY + 16}`}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="1 10"
        />
        <circle cx={stubX} cy={railY + 26} r="10" fill="#fff7ed" stroke={color} strokeWidth="3" />
        <text x={stubX} y={railY + 32} textAnchor="middle" fontSize="15" fontWeight="700" fill={color}>
          {isPositive ? '+' : '−'}
        </text>
      </g>
    )
  }

  const nodeX = target === 'zinc' ? ZINC_NODE_X[polarity] : PENNY_NODE_X[polarity]
  const nodeY = target === 'zinc' ? 150 : 124
  // Electron direction in the external wires: anode → positive terminal, and
  // negative terminal → cathode. Paths are drawn in that direction so the
  // arrowheads match the atomic schematic below.
  const d = isPositive
    ? wirePath(nodeX, nodeY, terminalX, BATTERY_Y, railY)
    : wirePath(terminalX, BATTERY_Y, nodeX, nodeY, railY)
  return (
    <g data-lead={polarity} data-target={target}>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        markerEnd={sourceOn ? marker : undefined}
        strokeDasharray={sourceOn ? undefined : '10 8'}
      />
      <circle cx={nodeX} cy={nodeY} r="11" fill={color} stroke="#ffffff" strokeWidth="2.5" />
      <text x={nodeX} y={nodeY + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">
        {isPositive ? '+' : '−'}
      </text>
    </g>
  )
}

function RoleBadge({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g>
      <rect x={x - 78} y={y} width="156" height="26" rx="13" fill="#111827" opacity="0.88" />
      <text x={x} y={y + 18} textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">
        {text}
      </text>
    </g>
  )
}

interface SceneProps {
  leads: SilverLeadSelection
  feedback: SilverLeadFeedback
  code: string | undefined
  coating: 'none' | 'bright' | 'duller'
  coverage: 'none' | 'patchy' | 'broad'
  bubblesMayOccur: boolean
  interactive: boolean
  onElectrode: (target: Exclude<SilverLeadTarget, 'unconnected'>) => void
}

function SilverScene({
  leads,
  feedback,
  code,
  coating,
  coverage,
  bubblesMayOccur,
  interactive,
  onElectrode,
}: SceneProps) {
  const recorded = code !== undefined
  const zincRole =
    feedback === 'correct'
      ? t.silverAnode
      : feedback === 'reversed'
        ? t.silverCathode
        : feedback === 'no-power'
          ? t.silverNoDrive
          : feedback === 'unset'
            ? t.silverLeadsUnsetBadge
            : t.silverIncomplete
  const pennyRole =
    feedback === 'correct'
      ? t.silverCathode
      : feedback === 'reversed'
        ? t.silverAnode
        : feedback === 'no-power'
          ? t.silverNoDrive
          : feedback === 'unset'
            ? t.silverLeadsUnsetBadge
            : t.silverIncomplete

  const electrodeProps = (target: 'zinc' | 'penny') =>
    interactive
      ? {
          'data-electrode': target,
          className: 'labframe-silver-electrode',
          tabIndex: 0,
          role: 'button' as const,
          'aria-label': target === 'zinc' ? t.silverTapZinc : t.silverTapPenny,
          onClick: () => onElectrode(target),
          onKeyDown: (event: React.KeyboardEvent) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              onElectrode(target)
            }
          },
        }
      : { 'data-electrode': target, className: 'labframe-silver-electrode' }

  return (
    <svg
      className="labframe-silver-svg labframe-silver-scene-svg"
      viewBox="0 0 860 430"
      role="group"
      aria-label={t.silverCaption}
      data-testid="silver-pennies-scene-svg"
    >
      <defs>
        <pattern id="silver-bright-hatch" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="13" height="13" fill="#ccd4da" />
          <line x1="0" y1="0" x2="0" y2="13" stroke="#f8fafc" strokeWidth="4" />
        </pattern>
        <pattern id="silver-duller-speckle" width="17" height="17" patternUnits="userSpaceOnUse">
          <rect width="17" height="17" fill="#aeb8bf" />
          <circle cx="4" cy="5" r="2.1" fill="#6b7780" />
          <circle cx="12" cy="12" r="1.7" fill="#8a959e" />
          <line x1="0" y1="15" x2="17" y2="3" stroke="#d7dee3" strokeWidth="2.4" />
        </pattern>
        <pattern id="silver-zinc-brushed" width="9" height="12" patternUnits="userSpaceOnUse">
          <rect width="9" height="12" fill="#8d9aa5" />
          <line x1="2" y1="0" x2="2" y2="12" stroke="#c3ccd2" strokeWidth="2" />
          <line x1="7" y1="0" x2="7" y2="12" stroke="#71808b" strokeWidth="1.6" />
        </pattern>
        <marker id="silver-arrow-positive" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#b91c1c" />
        </marker>
        <marker id="silver-arrow-negative" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#1d4ed8" />
        </marker>
        <clipPath id="silver-penny-clip">
          <circle cx="612" cy="208" r="84" />
        </clipPath>
      </defs>

      {/* Vessel and electrolyte */}
      <rect x="72" y="70" width="716" height="326" rx="20" fill="#f4f8fc" stroke="#7d8b98" strokeWidth="3" />
      <rect x="88" y="132" width="684" height="248" rx="12" fill="#bfdbfe" opacity="0.55" />
      <text x="430" y="120" textAnchor="middle" fontSize="15" fill="#334155">
        {t.silverElectrolyteLabel}
      </text>

      {/* External battery */}
      <g data-source={leads.sourceOn ? 'on' : 'off'}>
        <rect x="360" y="28" width="140" height="50" rx="10" fill={leads.sourceOn ? '#1f2937' : '#6b7280'} stroke="#111827" strokeWidth="2" />
        <rect x="488" y="40" width="14" height="26" fill="#374151" />
        <rect x="358" y="40" width="14" height="26" fill="#374151" />
        <text x="490" y="60" fontSize="19" fontWeight="700" fill="#ffffff">+</text>
        <text x="366" y="60" fontSize="19" fontWeight="700" fill="#ffffff">−</text>
        <text x="430" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffffff">
          {t.silverBatteryLabel.replace(' (virtual)', '')}
        </text>
        <text x="430" y="68" textAnchor="middle" fontSize="12" fill="#e5e7eb">
          {leads.sourceOn ? 'source on' : 'source off'}
        </text>
      </g>

      <LeadWire polarity="positive" target={leads.positive} sourceOn={leads.sourceOn} />
      <LeadWire polarity="negative" target={leads.negative} sourceOn={leads.sourceOn} />

      {/* Zinc electrode sample (left): stays zinc; only its role badge changes. */}
      <g {...electrodeProps('zinc')}>
        <rect className="labframe-silver-electrode-focus" x="140" y="140" width="88" height="222" rx="12" fill="none" strokeWidth="4" />
        <rect x="176" y="132" width="20" height="26" rx="4" fill="#475569" />
        <rect x="150" y="152" width="68" height="202" rx="10" fill="url(#silver-zinc-brushed)" stroke="#334155" strokeWidth="3" />
        <circle cx="184" cy="240" r="25" fill="#dbe3e8" stroke="#475569" strokeWidth="2.5" />
        <text x="184" y="247" textAnchor="middle" fontSize="20" fontWeight="700" fill="#334155">Zn</text>
        <text x="184" y="388" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f2937">
          {t.silverZincLabel}
        </text>
      </g>
      <RoleBadge x={184} y={334} text={zincRole} />

      {/* Copper penny (right): zinc texture drawn OVER the copper rim/face. */}
      <g {...electrodeProps('penny')}>
        <circle className="labframe-silver-electrode-focus" cx="612" cy="208" r="100" fill="none" strokeWidth="4" />
        <circle cx="612" cy="208" r="94" fill="#9a4a22" stroke="#6b2d12" strokeWidth="4" />
        <circle cx="612" cy="208" r="84" fill="#b87333" stroke="#7c3f16" strokeWidth="2" />
        <circle cx="612" cy="208" r="76" fill="none" stroke="#7c3f16" strokeWidth="2" strokeDasharray="5 7" opacity="0.75" />
        <g clipPath="url(#silver-penny-clip)" data-coating-region="penny">
          {coverage === 'patchy' && coating === 'bright' && (
            <>
              <path d="M 532 150 L 612 124 L 664 164 L 624 214 L 540 204 Z" fill="url(#silver-bright-hatch)" stroke="#f1f5f9" strokeWidth="3" />
              <path d="M 552 238 L 622 226 L 650 262 L 596 292 L 548 272 Z" fill="url(#silver-bright-hatch)" stroke="#f1f5f9" strokeWidth="3" opacity="0.92" />
            </>
          )}
          {coverage === 'broad' && coating === 'bright' && (
            <circle cx="612" cy="208" r="72" fill="url(#silver-bright-hatch)" stroke="#f8fafc" strokeWidth="4" />
          )}
          {coverage === 'broad' && coating === 'duller' && (
            <circle cx="612" cy="208" r="72" fill="url(#silver-duller-speckle)" stroke="#e2e8f0" strokeWidth="4" />
          )}
        </g>
        {coverage !== 'broad' && (
          <>
            <circle cx="612" cy="208" r="52" fill="none" stroke="#7c3f16" strokeWidth="2.5" opacity="0.55" />
            <text x="612" y="216" textAnchor="middle" fontSize="24" fontWeight="700" fill="#6b2d12" opacity="0.72">Cu</text>
          </>
        )}
        {bubblesMayOccur && recorded && (
          <g fill="#ffffff" opacity="0.75" stroke="#94a3b8" strokeWidth="1.5">
            <circle cx="700" cy="176" r="7" />
            <circle cx="714" cy="205" r="5" />
            <circle cx="696" cy="230" r="6" />
            <circle cx="718" cy="258" r="4" />
          </g>
        )}
        <text x="612" y="332" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f2937">
          {t.silverPennyLabel}
        </text>
      </g>
      <RoleBadge x={612} y={366} text={pennyRole} />
    </svg>
  )
}

function PlatingDiagram() {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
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
          viewBox="0 0 820 400"
          role="img"
          aria-label={t.silverDiagramAlt}
          className="labframe-diagram-svg"
        >
          <defs>
            <marker id={`${uid}-arrow-positive`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#b91c1c" />
            </marker>
            <marker id={`${uid}-arrow-negative`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#1d4ed8" />
            </marker>
            <marker id={`${uid}-arrow-ion`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#0f766e" />
            </marker>
            <pattern id={`${uid}-zinc-lattice`} width="22" height="22" patternUnits="userSpaceOnUse">
              <rect width="22" height="22" fill="#8d9aa5" />
              <circle cx="11" cy="11" r="7" fill="#c7d0d6" stroke="#5b6a74" strokeWidth="1.5" />
            </pattern>
          </defs>
          <rect x="36" y="42" width="748" height="320" rx="18" fill="#f4f8fc" stroke="#7d8b98" strokeWidth="3" />
          <rect x="52" y="128" width="716" height="216" rx="12" fill="#bfdbfe" opacity="0.5" />

          {/* Wires with electron directions: anode → +, − → cathode */}
          <path d="M 176 128 C 176 76, 330 74, 470 82" fill="none" stroke="#b91c1c" strokeWidth="5" strokeLinecap="round" markerEnd={`url(#${uid}-arrow-positive)`} />
          <path d="M 350 82 C 490 74, 638 80, 638 126" fill="none" stroke="#1d4ed8" strokeWidth="5" strokeLinecap="round" markerEnd={`url(#${uid}-arrow-negative)`} />
          <text x="288" y="66" fontSize="16" fontWeight="700" fill="#b91c1c">e− →</text>
          <text x="498" y="66" fontSize="16" fontWeight="700" fill="#1d4ed8">e− →</text>

          {/* Battery */}
          <rect x="344" y="58" width="132" height="48" rx="10" fill="#1f2937" />
          <text x="462" y="90" fontSize="20" fontWeight="700" fill="#ffffff">+</text>
          <text x="350" y="90" fontSize="20" fontWeight="700" fill="#ffffff">−</text>
          <text x="410" y="80" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffffff">external battery</text>
          <text x="410" y="98" textAnchor="middle" fontSize="11" fill="#e5e7eb">energy source</text>

          {/* Zinc anode */}
          <rect x="142" y="128" width="68" height="188" rx="9" fill={`url(#${uid}-zinc-lattice)`} stroke="#334155" strokeWidth="3" />
          <text x="176" y="338" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1f2937">zinc anode (+)</text>
          <text x="176" y="112" textAnchor="middle" fontSize="13" fill="#991b1b">oxidation</text>

          {/* Zinc ions in the electrolyte */}
          <path d="M 224 190 C 330 170, 470 230, 596 196" fill="none" stroke="#0f766e" strokeWidth="3" strokeDasharray="8 7" markerEnd={`url(#${uid}-arrow-ion)`} />
          {([
            [286, 190],
            [410, 204],
            [530, 202],
          ] as const).map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="17" fill="#ccfbf1" stroke="#0f766e" strokeWidth="2.5" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#134e4a">Zn²⁺</text>
            </g>
          ))}

          {/* Penny cathode: deposited zinc-grey atoms over a copper coin */}
          <circle cx="648" cy="226" r="82" fill="#b87333" stroke="#7c3f16" strokeWidth="4" />
          <circle cx="648" cy="226" r="66" fill="none" stroke="#7c3f16" strokeWidth="2" strokeDasharray="5 7" />
          {([
            [596, 176], [632, 162], [668, 170], [578, 206], [606, 194], [682, 204], [590, 248], [626, 238], [664, 250],
          ] as const).map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="12" fill="#aeb8bf" stroke="#5b6a74" strokeWidth="2" />
          ))}
          <text x="648" y="232" textAnchor="middle" fontSize="15" fontWeight="700" fill="#5b2408">Cu penny</text>
          <text x="648" y="330" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1f2937">penny cathode (−)</text>
          <text x="648" y="106" textAnchor="middle" fontSize="13" fill="#1e40af">reduction + deposition</text>
          <text x="410" y="376" textAnchor="middle" fontSize="14" fill="#334155">
            Grey surface atoms are deposited zinc — the coin underneath stays copper.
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
  presentation = 'interactive',
}: {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
  /** Renderer equivalence label: 'static' is the flat 2D tier — same bench, same outcome. */
  presentation?: 'interactive' | 'static'
}) {
  const uid = useId().replace(/:/g, '')
  const modeVar = def.variables.find((v) => v.id === 'circuitMode')
  const rawMode = state.apparatus['circuitMode']
  const mode = (SILVER_MODES as readonly string[]).includes(rawMode as string) ? (rawMode as SilverMode) : undefined
  const selectable = state.phase === 'setup'
  const band = silverDurationBand(state.simulatedMinutes)
  const code = currentSilverCode(state)
  const traits = currentSilverTraits(state)
  const coverage = silverCoverageTrait(code)
  const trials = useMemo(() => recordedSilverTrials(state), [state])
  const latestByMode = useMemo(() => latestSilverByMode(trials), [trials])

  const [leads, setLeads] = useState<SilverLeadSelection>(() => silverLeadsForMode(mode))
  const [activeLead, setActiveLead] = useState<LeadPolarity>('positive')
  const lastModeRef = useRef(mode)
  useEffect(() => {
    if (lastModeRef.current === mode) return
    lastModeRef.current = mode
    setLeads((prev) => (silverModeForLeads(prev) === mode ? prev : silverLeadsForMode(mode)))
  }, [mode])

  const applyLeads = (next: SilverLeadSelection) => {
    setLeads(next)
    const nextMode = silverModeForLeads(next)
    if (nextMode !== mode) dispatch({ type: 'setVariable', id: 'circuitMode', value: nextMode })
  }

  const connectElectrode = (target: Exclude<SilverLeadTarget, 'unconnected'>) => {
    if (!selectable) return
    applyLeads({ ...leads, [activeLead]: target })
  }

  const applyModePreset = (preset: SilverMode) => {
    setLeads(silverLeadsForMode(preset))
    setActiveLead(preset === 'disconnected' ? 'negative' : 'positive')
    if (preset !== mode) dispatch({ type: 'setVariable', id: 'circuitMode', value: preset })
  }

  const feedback = silverLeadFeedback(leads)
  const feedbackText =
    feedback === 'correct'
      ? t.silverLeadCorrectFeedback
      : feedback === 'reversed'
        ? t.silverLeadReversedFeedback
        : feedback === 'no-power'
          ? t.silverLeadNoPowerFeedback
          : feedback === 'incomplete-same-electrode'
            ? t.silverLeadSameFeedback
            : feedback === 'incomplete-missing'
              ? t.silverLeadMissingFeedback
              : t.silverLeadUnsetFeedback

  const coatingChip =
    traits.coating === 'bright' ? t.silverCoatingBright : traits.coating === 'duller' ? t.silverCoatingDuller : undefined

  const leadGroup = (
    polarity: LeadPolarity,
    title: string,
    labels: Record<SilverLeadTarget, string>,
  ) => (
    <fieldset className="labframe-silver-leads">
      <legend>{title}</legend>
      <div className="labframe-silver-lead-options">
        {(Object.keys(labels) as SilverLeadTarget[]).map((target) => (
          <label key={target} className="labframe-silver-lead-option">
            <input
              type="radio"
              name={`${uid}-${polarity}-lead`}
              value={target}
              checked={leads[polarity] === target}
              onChange={() => {
                setActiveLead(polarity)
                applyLeads({ ...leads, [polarity]: target })
              }}
            />
            <span>{labels[target]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )

  return (
    <div
      className="labframe-silver"
      data-testid="silver-pennies-bench"
      data-presentation={presentation}
      data-mode={mode ?? 'unset'}
      data-appearance={code ?? 'none'}
      data-coating={traits.coating}
      data-coverage={coverage}
      data-bubbles={traits.bubblesMayOccur ? 'may-occur' : 'none'}
      data-duration-band={band}
      data-lead-positive={leads.positive}
      data-lead-negative={leads.negative}
      data-source-on={leads.sourceOn ? 'true' : 'false'}
      data-feedback={feedback}
    >
      <p className="labframe-exp2-caption">{t.silverCaption}</p>
      <p role="note" className="labframe-exp2-note">
        {t.silverSafetyNote}
      </p>

      <figure className="labframe-silver-scene">
        <SilverScene
          leads={leads}
          feedback={feedback}
          code={code}
          coating={traits.coating}
          coverage={coverage}
          bubblesMayOccur={traits.bubblesMayOccur}
          interactive={selectable}
          onElectrode={connectElectrode}
        />
        <figcaption className="labframe-silver-status">
          {mode && (
            <span>
              <strong>{MODE_LABELS[mode]}.</strong> {modeSummary(mode, feedback)}
            </span>
          )}
          <span>{t.silverDurationCurrent(BAND_LABELS[band], formatSimulatedMinutes(state.simulatedMinutes))}.</span>
          <span>{t.silverSourceEnergy}</span>
          <span>{t.silverRendererNote}</span>
          {code ? (
            <span>
              <strong>{observationValueText(code)}.</strong> {t.silverNotSilverNote}
            </span>
          ) : (
            // No trial yet: say nothing about what the coating will be (A12).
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

      <div className="labframe-silver-closeups" aria-label={`${t.silverClosePennyTitle} · ${t.silverCloseZincTitle}`}>
        <figure className="labframe-silver-closeup">
          <div
            className={`labframe-silver-penny-swatch is-${coverage} is-${traits.coating}`}
            data-testid="silver-penny-closeup"
            data-coverage={coverage}
            data-coating={traits.coating}
            aria-hidden="true"
          >
            <span className="labframe-silver-penny-patch patch-a" />
            <span className="labframe-silver-penny-patch patch-b" />
            <span className="labframe-silver-penny-core">Cu</span>
          </div>
          <figcaption>
            <strong>{t.silverClosePennyTitle}</strong>
            <span>{COVERAGE_LABELS[coverage]}</span>
          </figcaption>
        </figure>
        <figure className="labframe-silver-closeup">
          <div className="labframe-silver-zinc-swatch" data-testid="silver-zinc-closeup" aria-hidden="true">
            <span>Zn</span>
          </div>
          <figcaption>
            <strong>{t.silverCloseZincTitle}</strong>
            <span>{t.silverCloseZincNote}</span>
          </figcaption>
        </figure>
      </div>
      <p className="labframe-silver-coverage-note">{t.silverCoverageNote}</p>

      {selectable ? (
        <>
          <div className="labframe-silver-lead-panel">
            {leadGroup('positive', t.silverLeadPositiveTitle, {
              zinc: t.silverPosToZinc,
              penny: t.silverPosToPenny,
              unconnected: t.silverPosUnconnected,
            })}
            {leadGroup('negative', t.silverLeadNegativeTitle, {
              zinc: t.silverNegToZinc,
              penny: t.silverNegToPenny,
              unconnected: t.silverNegUnconnected,
            })}
            <label className="labframe-silver-source-toggle">
              <input
                type="checkbox"
                checked={leads.sourceOn}
                onChange={(event) => applyLeads({ ...leads, sourceOn: event.target.checked })}
              />
              <span>{t.silverSourceOn}</span>
            </label>
            <p className="labframe-silver-feedback" role="status" aria-live="polite" data-feedback={feedback}>
              {feedbackText}
            </p>
            <p className="labframe-silver-tap-hint">{t.silverTapHint}</p>
            <p className="labframe-silver-mode-note">{t.silverModeNote}</p>
          </div>

          <fieldset className="labframe-var labframe-silver-var">
            <legend>{modeVar?.label ?? t.silverModeTitle}</legend>
            <div className="labframe-silver-modes">
              {SILVER_MODES.map((m) => (
                <label key={m} className="labframe-silver-mode" data-mode-option={m}>
                  <input
                    type="radio"
                    name={`${uid}-circuitMode`}
                    value={m}
                    checked={mode === m}
                    aria-label={MODE_LABELS[m]}
                    onChange={() => applyModePreset(m)}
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
      ) : null}

      {/* The plating mechanism is the explanation: it waits for the Explain stage (A12). */}
      {explanationShown(state) && <PlatingDiagram />}

      <h3 className="labframe-exp2-list-title">{t.silverRecordedTitle}</h3>
      <div className="labframe-silver-compare">
        {SILVER_MODES.map((m) => {
          const latest = latestByMode[m]
          return (
            <div key={m} className="labframe-silver-compare-item" data-latest-mode={m}>
              <strong>{MODE_SHORT[m]}</strong>
              <span>{latest ? observationValueText(latest.code) : t.silverNotTested}</span>
              {latest && <span>{COVERAGE_LABELS[silverCoverageTrait(latest.code)]}</span>}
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
