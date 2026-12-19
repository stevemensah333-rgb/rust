// The signature teaching moment: a drop of electrolyte that, only when the
// student asks, expands (a CSS circular reveal from the drop itself) into a
// labelled diagram of the hidden cell running in the current lab setup.
// Anode/cathode and the carrier directions come from dropletModel (the sim's
// galvanic model): electrons anode → cathode through the metallic pathway;
// positive ions through the electrolyte towards the cathode, negative ions
// towards the anode. Carrier motion is declarative SVG (animateMotion) over
// fixed paths — pausable, skippable, frozen under reduced motion and while
// the page is hidden. The diagram is complete and labelled in its static
// state; there is no molecular-dynamics theatre here.
//
// Two presentations share the one panel: the inline expansion used by the
// reusable LabBench, and the content of the mission's "Inside the drop"
// dive dialog (Dive.tsx).
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react'
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import { METAL_HEX } from '../labbench/benchModel'
import { useReducedMotion } from '../sky/SkyLayer'
import { anodeEquation, dropletDiagram, flowActive, type DropletDiagram } from './dropletModel'
import './dropdetail.css'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const metalName = (m: MetalId) => strings.bench.metals[m]

export function dropletTitle(d: DropletDiagram): string {
  const t = strings.droplet
  if (d.kind === 'empty') return t.emptyTitle
  return d.kind === 'cell' ? t.openTitle(cap(metalName(d.anode)), cap(metalName(d.cathode))) : t.title
}

interface PanelProps {
  slots: readonly [MetalId | null, MetalId | null]
  closed: boolean
  electrolyte?: boolean
  /** Rendered in the heading row after the title (the inline version's Close button). */
  headerExtra?: ReactNode
  /** Receives the heading element (the inline version focuses it on open). */
  titleRef?: Ref<HTMLHeadingElement>
}

/** The diagram, its controls and its explanation — complete without any motion. */
export function DropletDiagramPanel({ slots, closed, electrolyte = true, headerExtra, titleRef }: PanelProps) {
  const t = strings.droplet
  const diagram = dropletDiagram(slots, closed, electrolyte)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const uid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const active = flowActive(diagram)
  const playing = active && !paused && !skipped && !reduced
  const playingRef = useRef(playing)
  playingRef.current = playing

  // The one motion switch: pauseAnimations freezes every carrier in place.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    if (playing) svg.unpauseAnimations()
    else svg.pauseAnimations()
  }, [playing, diagram.kind])

  // Nothing moves while the page is hidden.
  useEffect(() => {
    const onVis = () => {
      const svg = svgRef.current
      if (!svg) return
      if (document.hidden) svg.pauseAnimations()
      else if (playingRef.current) svg.unpauseAnimations()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  return (
    <div className="droplet-panel-body">
      <div className="droplet-panel-head">
        <h3 ref={titleRef} tabIndex={-1} className="droplet-panel-title">
          {dropletTitle(diagram)}
        </h3>
        {headerExtra}
      </div>

      {diagram.kind !== 'empty' && !reduced && (
        <div className="droplet-controls">
          <button
            type="button"
            className="droplet-btn"
            aria-pressed={paused || skipped}
            onClick={() => {
              setSkipped(false)
              setPaused((v) => !v)
            }}
          >
            {paused || skipped ? t.playFlow : t.pauseFlow}
          </button>
          <button
            type="button"
            className="droplet-btn"
            disabled={skipped || undefined}
            onClick={() => {
              setSkipped(true)
              setPaused(true)
            }}
          >
            {t.skipAnimation}
          </button>
          {diagram.kind === 'cell' && (
            <span className="droplet-flow-status" role="status">
              {playing ? t.flowPlaying : t.flowHeld}
            </span>
          )}
        </div>
      )}
      {diagram.kind !== 'empty' && reduced && <p className="droplet-note">{t.reducedNote}</p>}

      {diagram.kind === 'empty' ? (
        <p className="droplet-explain">{t.emptyBody}</p>
      ) : (
        <>
          <DropletDiagramSvg uid={uid} diagram={diagram} flowing={active} svgRef={svgRef} />
          <DropletExplanation diagram={diagram} />
        </>
      )}
    </div>
  )
}

interface MomentProps extends PanelProps {}

/** The inline version: a droplet trigger that expands into the panel. */
export function DropletMoment({ slots, closed, electrolyte = true }: MomentProps) {
  const t = strings.droplet
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const diagram = dropletDiagram(slots, closed, electrolyte)

  useEffect(() => {
    if (open) headingRef.current?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div className="droplet-moment">
      <button
        ref={triggerRef}
        type="button"
        className="droplet-trigger"
        aria-expanded={open}
        aria-controls={`${uid}-panel`}
        onClick={() => setOpen((v) => !v)}
      >
        <DropletVisual uid={uid} />
        <span className="droplet-trigger-text">
          <span className="droplet-trigger-label">{t.trigger}</span>
          <span className="droplet-trigger-hint">{t.triggerHint}</span>
        </span>
      </button>

      {open && (
        <section
          id={`${uid}-panel`}
          className={`droplet-panel${reduced ? ' is-reduced' : ''}`}
          aria-label={dropletTitle(diagram)}
        >
          <DropletDiagramPanel
            slots={slots}
            closed={closed}
            electrolyte={electrolyte}
            titleRef={headingRef}
            headerExtra={
              <button type="button" className="droplet-btn" onClick={close}>
                {t.close}
              </button>
            }
          />
        </section>
      )}
    </div>
  )
}

/** The trigger's drop: a circular mask, two metal bars and a wire, one local highlight. */
function DropletVisual({ uid }: { uid: string }) {
  return (
    <svg className="droplet-visual" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-drop`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--spray)" />
          <stop offset="1" stopColor="var(--harbour)" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <circle cx="32" cy="34" r="23" />
        </clipPath>
      </defs>
      <circle cx="32" cy="34" r="23" fill={`url(#${uid}-drop)`} />
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="17" y="27" width="6" height="24" fill="#8fa3b0" stroke="var(--ink)" strokeWidth="1.2" />
        <rect x="41" y="27" width="6" height="24" fill="#c8838d" stroke="var(--ink)" strokeWidth="1.2" />
        <path d="M20 27 V21 H44 V27" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="9" y="44" width="46" height="14" fill="var(--harbour)" opacity="0.45" />
      </g>
      <circle cx="32" cy="34" r="23" fill="none" stroke="var(--ink-soft)" strokeWidth="2" />
      <path d="M21 24 Q27 15 38 14" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <circle cx="42" cy="15" r="1.8" fill="#ffffff" opacity="0.8" />
    </svg>
  )
}

// Diagram geometry (viewBox 520x330). The anode always stands left, the
// cathode right; the metallic pathway crosses the top, the electrolyte bath
// fills the bottom.
const ANODE_X = 140
const CATHODE_X = 380
const BAR_W = 38
const BAR_TOP = 84
const BAR_BOTTOM = 262
const WIRE_Y = 58
const BATH = { x: 48, y: 176, w: 424, h: 104 }
const WIRE_PATH = `M${ANODE_X} ${BAR_TOP} V${WIRE_Y} H${CATHODE_X} V${BAR_TOP}`
const POS_PATH = `M${ANODE_X + BAR_W / 2 + 12} 222 H${CATHODE_X - BAR_W / 2 - 12}`
const NEG_PATH = `M${CATHODE_X - BAR_W / 2 - 12} 250 H${ANODE_X + BAR_W / 2 + 12}`

function DropletDiagramSvg({
  uid,
  diagram,
  flowing,
  svgRef,
}: {
  uid: string
  diagram: Exclude<DropletDiagram, { kind: 'empty' }>
  flowing: boolean
  svgRef: React.Ref<SVGSVGElement>
}) {
  const t = strings.droplet
  const leftMetal: MetalId =
    diagram.kind === 'cell' ? diagram.anode : diagram.kind === 'same-metal' ? diagram.metal : diagram.pair[0]
  const rightMetal: MetalId =
    diagram.kind === 'cell' ? diagram.cathode : diagram.kind === 'same-metal' ? diagram.metal : diagram.pair[1]
  const dry = diagram.kind === 'dry'
  const isCell = diagram.kind === 'cell'
  const wireOpen = isCell && !diagram.closed

  const ariaLabel =
    diagram.kind === 'cell'
      ? t.diagramLabel(metalName(diagram.anode), metalName(diagram.cathode))
      : diagram.kind === 'same-metal'
        ? t.sameMetal(metalName(diagram.metal))
        : diagram.kind === 'too-close'
          ? t.tooClose(cap(metalName(diagram.pair[0])), metalName(diagram.pair[1]))
          : t.dryBody

  return (
    <svg
      ref={svgRef}
      className="droplet-diagram"
      viewBox="0 0 520 330"
      role="img"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>
      <defs>
        <marker id={`${uid}-arr`} markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="11" refY="7" orient="auto">
          <path d="M1 1 L13 7 L1 13 Z" fill="var(--ink)" />
        </marker>
        <marker id={`${uid}-arr-h`} markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="11" refY="7" orient="auto">
          <path d="M1 1 L13 7 L1 13 Z" fill="var(--harbour)" />
        </marker>
      </defs>

      {/* Electrolyte bath */}
      <path
        d={`M${BATH.x} ${BATH.y} V${BATH.y + BATH.h} H${BATH.x + BATH.w} V${BATH.y}`}
        fill={dry ? 'none' : 'var(--spray)'}
        fillOpacity={dry ? 0 : 0.55}
        stroke="var(--ink-soft)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {!dry && (
        <path
          d={`M${BATH.x} ${BATH.y} Q${BATH.x + 66} ${BATH.y - 10} ${BATH.x + 132} ${BATH.y} T${BATH.x + 264} ${BATH.y} T${BATH.x + BATH.w} ${BATH.y}`}
          fill="none"
          stroke="var(--harbour)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}

      {/* Ion guide paths (arrows show the migration directions) */}
      {!dry && isCell && (
        <>
          <path d={POS_PATH} fill="none" stroke="var(--harbour)" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" markerEnd={`url(#${uid}-arr-h)`} />
          <path d={NEG_PATH} fill="none" stroke="var(--ink-soft)" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" markerEnd={`url(#${uid}-arr)`} />
        </>
      )}

      {/* Electrodes */}
      <Electrode cx={ANODE_X} metal={leftMetal} />
      <Electrode cx={CATHODE_X} metal={rightMetal} />

      {/* Metallic pathway */}
      {wireOpen ? (
        <>
          <path d={`M${ANODE_X} ${BAR_TOP} V${WIRE_Y} H${ANODE_X + 104}`} fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
          <path d={`M${CATHODE_X - 104} ${WIRE_Y} H${CATHODE_X} V${BAR_TOP}`} fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={WIRE_PATH} fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <path d={WIRE_PATH} fill="none" stroke="var(--paper)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {isCell && (
            <path d={`M${CATHODE_X} ${WIRE_Y + 14} V${BAR_TOP}`} fill="none" stroke="var(--ink)" strokeWidth="7" markerEnd={`url(#${uid}-arr)`} />
          )}
        </>
      )}

      {/* Carriers: flowing cells get moving carriers; every other state is a
          still diagram with the carriers resting where they belong. */}
      {flowing && diagram.kind === 'cell' ? (
        <>
          {[0, -1.07, -2.14].map((begin) => (
            <g key={`e${begin}`} className="droplet-carrier">
              <animateMotion dur="3.2s" begin={`${begin}s`} repeatCount="indefinite" path={WIRE_PATH} />
              <circle r="6.5" className="droplet-electron" />
            </g>
          ))}
          {[0, -2.3].map((begin) => (
            <g key={`p${begin}`} className="droplet-carrier">
              <animateMotion dur="4.6s" begin={`${begin}s`} repeatCount="indefinite" path={POS_PATH} />
              <circle r="8" className="droplet-pos" />
              <text className="droplet-ion-sign" textAnchor="middle" dy="0.35em">+</text>
            </g>
          ))}
          {[0, -2.3].map((begin) => (
            <g key={`n${begin}`} className="droplet-carrier">
              <animateMotion dur="4.6s" begin={`${begin}s`} repeatCount="indefinite" path={NEG_PATH} />
              <rect x="-7" y="-7" width="14" height="14" rx="3" className="droplet-neg" />
              <text className="droplet-ion-sign" textAnchor="middle" dy="0.35em">−</text>
            </g>
          ))}
        </>
      ) : (
        <>
          {isCell && (
            <>
              <circle cx={ANODE_X} cy={BAR_TOP - 14} r="6.5" className="droplet-electron" />
              <circle cx="260" cy={WIRE_Y} r="6.5" className="droplet-electron" />
              <circle cx={CATHODE_X} cy={BAR_TOP - 14} r="6.5" className="droplet-electron" />
            </>
          )}
          {!dry && (
            <>
              <circle cx="220" cy="222" r="8" className="droplet-pos" opacity="0.75" />
              <rect x="293" y="243" width="14" height="14" rx="3" className="droplet-neg" opacity="0.75" />
            </>
          )}
        </>
      )}

      {/* Labels */}
      {isCell ? (
        <>
          <text className="droplet-lab-role" x={ANODE_X} y="28" textAnchor="middle">{t.anode}</text>
          <text className="droplet-lab-metal" x={ANODE_X} y="47" textAnchor="middle">{cap(metalName(leftMetal))}</text>
          <text className="droplet-lab-role" x={CATHODE_X} y="28" textAnchor="middle">{t.cathode}</text>
          <text className="droplet-lab-metal" x={CATHODE_X} y="47" textAnchor="middle">{cap(metalName(rightMetal))}</text>
          <text className="droplet-lab-wire" x="260" y="30" textAnchor="middle">
            {wireOpen ? t.circuitOpen : t.metallicPathway}
          </text>
        </>
      ) : (
        <>
          <text className="droplet-lab-metal" x={ANODE_X} y="44" textAnchor="middle">{cap(metalName(leftMetal))}</text>
          <text className="droplet-lab-metal" x={CATHODE_X} y="44" textAnchor="middle">{cap(metalName(rightMetal))}</text>
          <text className="droplet-lab-wire" x="260" y="30" textAnchor="middle">
            {dry ? t.dry : t.noAnodeCathode}
          </text>
        </>
      )}
      {!dry && (
        <text className="droplet-lab-bath" x="260" y={BATH.y + BATH.h + 26} textAnchor="middle">
          {t.electrolyte}
        </text>
      )}
    </svg>
  )
}

function Electrode({ cx, metal }: { cx: number; metal: MetalId }) {
  const hex = METAL_HEX[metal]
  return (
    <g>
      <rect x={cx - 7} y={BAR_TOP - 18} width="14" height="18" fill={hex.mid} stroke="var(--ink)" strokeWidth="2" />
      <rect x={cx - BAR_W / 2} y={BAR_TOP} width={BAR_W} height={BAR_BOTTOM - BAR_TOP} fill={hex.mid} stroke="var(--ink)" strokeWidth="2.5" />
      <rect x={cx - BAR_W / 2} y={BAR_TOP} width={BAR_W} height="10" fill={hex.top} />
    </g>
  )
}

function DropletExplanation({ diagram }: { diagram: Exclude<DropletDiagram, { kind: 'empty' }> }) {
  const t = strings.droplet
  if (diagram.kind === 'same-metal') {
    return <p className="droplet-explain">{t.sameMetal(metalName(diagram.metal))}</p>
  }
  if (diagram.kind === 'too-close') {
    return (
      <div className="droplet-explain">
        <p>{t.tooClose(cap(metalName(diagram.pair[0])), metalName(diagram.pair[1]))}</p>
        {diagram.unconfirmed && <p>{t.unconfirmed}</p>}
      </div>
    )
  }
  if (diagram.kind === 'dry') {
    return <p className="droplet-explain">{t.dryBody}</p>
  }
  const anode = metalName(diagram.anode)
  const cathode = metalName(diagram.cathode)
  return (
    <div className="droplet-explain">
      <p>{t.moreActive(cap(anode), cathode)}</p>
      <ul className="droplet-legend">
        <li>
          <span className="droplet-chip droplet-chip-electron" aria-hidden="true">e−</span> {t.electrons}
        </li>
        <li>
          <span className="droplet-chip droplet-chip-pos" aria-hidden="true">+</span> {t.positiveIons}
        </li>
        <li>
          <span className="droplet-chip droplet-chip-neg" aria-hidden="true">−</span> {t.negativeIons}
        </li>
      </ul>
      <p>{t.anodeLoses(anode)}</p>
      <p className="droplet-equation">
        <strong>{t.atAnode}:</strong> {anodeEquation(diagram.anode)}
      </p>
      <p className="droplet-equation">
        <strong>{t.atCathode}:</strong> {t.cathodeEquation}
      </p>
      <p>{t.electronsTravel}</p>
      <p>{t.cathodeUses(cathode)}</p>
      <p>{t.ionsComplete}</p>
      {!diagram.closed && <p>{t.openCircuit}</p>}
      {diagram.unconfirmed && <p>{t.unconfirmed}</p>}
    </div>
  )
}
