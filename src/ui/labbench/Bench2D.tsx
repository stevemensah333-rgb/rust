// The flat bench presentation: a static SVG drawing of the same bench, driven by
// the same model and the same HTML controls as the 3D view. It is the fallback when
// WebGL is unavailable and the static equivalent for anyone who prefers it. The SVG
// is decoration (aria-hidden) — every state it shows is also in the controls.
import { circuitClosed } from '../../mission/bench'
import { strings } from '../../content/strings'
import { BENCH_METALS, METAL_HEX, contactFor } from './benchModel'
import type { LabBenchApi } from './useLabBench'

const INK = '#102a3c'
const PAPER = '#f9f6ed'
const BACKDROP = '#ece5d3'
const TABLE = '#d9d0ba'
const PANEL = '#22384a'
const BODY = '#637885'
const ELECTROLYTE = '#e08a3c'
const SCREEN = '#0d2436'
const ZINC = '#3fe0c5'
const LEAD_RED = '#c8632a'
const VIOLET = '#6a4fa3'

const BEAKER_X = [70, 490] as const
const BEAKER_W = 120
const TRAY_Y = 336

function StripShape({ x, metal, y = 118, h = 196, ghost = false }: { x: number; metal: (typeof BENCH_METALS)[number]; y?: number; h?: number; ghost?: boolean }) {
  return (
    <g opacity={ghost ? 0.55 : 1}>
      <rect x={x} y={y} width={22} height={h} rx={3} fill={METAL_HEX[metal].mid} stroke={INK} strokeWidth={2} />
      <rect x={x - 2} y={y - 4} width={26} height={12} rx={3} fill={METAL_HEX[metal].top} stroke={INK} strokeWidth={2} />
      <rect x={x - 1} y={y + h - 34} width={24} height={9} fill={INK} opacity={0.75} />
    </g>
  )
}

export function Bench2D({ bench }: { bench: LabBenchApi }) {
  const { state, inspectId, reading } = bench
  const closed = circuitClosed(state)
  const held = state.held

  return (
    <div className="labbench-2d" data-testid="labbench-2d">
      <svg viewBox="0 0 680 420" role="img" aria-label={strings.labbench.title} preserveAspectRatio="xMidYMid meet">
        <rect x={0} y={0} width={680} height={420} fill={BACKDROP} />
        <rect x={0} y={322} width={680} height={98} fill={TABLE} />
        <rect x={0} y={322} width={680} height={6} fill={BODY} />

        {/* Voltmeter */}
        <g>
          <rect x={252} y={150} width={22} height={18} fill={INK} />
          <rect x={406} y={150} width={22} height={18} fill={INK} />
          <rect x={240} y={62} width={200} height={92} rx={10} fill={BODY} stroke={INK} strokeWidth={2.5} />
          <rect x={254} y={76} width={172} height={62} rx={6} fill={PANEL} />
          <rect x={272} y={86} width={136} height={42} fill={SCREEN} />
          <text x={332} y={118} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={30} fontWeight={700} fill={ZINC}>
            {reading === null ? '—' : reading.toFixed(2)}
          </text>
          <text x={416} y={118} fontFamily="ui-monospace, monospace" fontSize={16} fontWeight={700} fill={ZINC}>
            V
          </text>
          <circle cx={288} cy={146} r={8} fill={INK} stroke={PAPER} strokeWidth={2} />
          <circle cx={392} cy={146} r={8} fill={LEAD_RED} stroke={PAPER} strokeWidth={2} />
          <rect x={308} y={132} width={64} height={10} fill={PAPER} opacity={0.9} />
        </g>

        {/* Beakers, electrolytes, strips */}
        {BEAKER_X.map((bx, i) => {
          const slot = (i === 0 ? 0 : 1) as 0 | 1
          const metal = state.slots[slot]
          const contact = contactFor(state, slot)
          const cx = bx + BEAKER_W / 2
          return (
            <g key={slot}>
              <rect x={bx + 8} y={252} width={BEAKER_W - 16} height={64} fill={ELECTROLYTE} opacity={0.92} />
              <rect x={bx} y={176} width={BEAKER_W} height={140} rx={10} fill="#ffffff" fillOpacity={0.35} stroke={INK} strokeWidth={2.5} />
              {[205, 232, 259].map((y) => (
                <line key={y} x1={bx + BEAKER_W - 26} y1={y} x2={bx + BEAKER_W - 8} y2={y} stroke={PAPER} strokeWidth={3} />
              ))}
              {metal !== null && <StripShape x={cx - 11} metal={metal} />}
              {contact !== 'none' && (
                <g>
                  <rect x={cx - 8} y={108} width={6} height={26} rx={2} fill={INK} transform={`rotate(-8 ${cx - 5} 121)`} />
                  <rect x={cx + 2} y={108} width={6} height={26} rx={2} fill={INK} transform={`rotate(8 ${cx + 5} 121)`} />
                  <rect x={cx - 8} y={130} width={16} height={7} rx={2} fill={contact === 'valid' ? ZINC : slot === 1 ? LEAD_RED : INK} />
                </g>
              )}
            </g>
          )
        })}

        {/* Clip leads */}
        {state.clips[0] && state.slots[0] !== null && (
          <path d="M288 146 C 240 190, 170 170, 140 132" fill="none" stroke={closed ? ZINC : INK} strokeWidth={closed ? 6 : 4} strokeLinecap="round" />
        )}
        {state.clips[1] && state.slots[1] !== null && (
          <path d="M392 146 C 440 190, 510 170, 540 132" fill="none" stroke={closed ? ZINC : LEAD_RED} strokeWidth={closed ? 6 : 4} strokeLinecap="round" />
        )}

        {/* Held strip floats centre-front; inspected items rest on the mat */}
        {held !== null && (
          <g>
            <ellipse cx={340} cy={322} rx={54} ry={11} fill="none" stroke={ZINC} strokeWidth={3} />
            <g transform="rotate(-7 340 210)">
              <StripShape x={329} metal={held} y={128} h={150} ghost />
            </g>
          </g>
        )}
        {inspectId === 'battery' && (
          <g>
            <ellipse cx={340} cy={322} rx={44} ry={10} fill="none" stroke={ZINC} strokeWidth={3} />
            <rect x={322} y={208} width={36} height={104} rx={8} fill={PAPER} stroke={INK} strokeWidth={2.5} />
            <rect x={322} y={244} width={36} height={34} fill={VIOLET} />
            <rect x={332} y={196} width={16} height={12} fill="#b8c7d0" stroke={INK} strokeWidth={2} />
          </g>
        )}
        {inspectId === 'coated' && (
          <g>
            <ellipse cx={340} cy={322} rx={64} ry={11} fill="none" stroke={ZINC} strokeWidth={3} />
            <g transform="rotate(-3 340 290)">
              <rect x={272} y={288} width={136} height={20} fill={METAL_HEX.Fe.mid} stroke={INK} strokeWidth={2.5} />
              <rect x={272} y={274} width={136} height={14} fill="#c3d3dc" stroke={INK} strokeWidth={2.5} />
              <rect x={278} y={260} width={118} height={14} fill={VIOLET} stroke={INK} strokeWidth={2.5} />
              <rect x={382} y={254} width={22} height={8} fill="#8a3a1c" transform="rotate(8 393 258)" />
            </g>
          </g>
        )}

        {/* Tray rack with resting items */}
        <rect x={24} y={TRAY_Y} width={632} height={52} rx={8} fill={BODY} opacity={0.45} />
        {BENCH_METALS.map((m, i) => {
          const placed = state.slots[0] === m || state.slots[1] === m
          const isHeld = held === m
          if (placed || isHeld) return null
          const x = 44 + i * 66
          return (
            <g key={m}>
              <rect x={x} y={TRAY_Y + 34} width={26} height={10} fill={INK} />
              <rect x={x + 2} y={TRAY_Y + 4} width={22} height={36} rx={3} fill={METAL_HEX[m].mid} stroke={INK} strokeWidth={2} />
              <rect x={x} y={TRAY_Y + 2} width={26} height={9} rx={3} fill={METAL_HEX[m].top} stroke={INK} strokeWidth={2} />
              <text x={x + 13} y={TRAY_Y + 27} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
                {m}
              </text>
            </g>
          )
        })}
        {inspectId !== 'battery' && (
          <g>
            <rect x={512} y={TRAY_Y + 8} width={24} height={36} rx={5} fill={PAPER} stroke={INK} strokeWidth={2} />
            <rect x={512} y={TRAY_Y + 20} width={24} height={12} fill={VIOLET} />
            <rect x={519} y={TRAY_Y + 2} width={10} height={7} fill="#b8c7d0" stroke={INK} strokeWidth={1.6} />
          </g>
        )}
        {inspectId !== 'coated' && (
          <g>
            <rect x={548} y={TRAY_Y + 30} width={84} height={12} fill={METAL_HEX.Fe.mid} stroke={INK} strokeWidth={2} />
            <rect x={548} y={TRAY_Y + 22} width={84} height={8} fill="#c3d3dc" stroke={INK} strokeWidth={2} />
            <rect x={552} y={TRAY_Y + 14} width={74} height={8} fill={VIOLET} stroke={INK} strokeWidth={2} />
          </g>
        )}
      </svg>
    </div>
  )
}
