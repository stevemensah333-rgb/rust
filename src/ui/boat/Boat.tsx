// The boat's stern, drawn in code (design §5, §9): an isometric hull lit from the upper left, three tones.
// The stern plating is steel, so it is the only place rust is drawn. The propeller is copper (rose, not rust).
// Anodes are small galvanized blocks; paint is a harbour-blue coat. None of these is something you can touch,
// so none has the chunky outline (§9).
import { useId } from 'react'
import masks from '../../assets/rust/masks.json'
import type { AnodeMetal, MetalId } from '../../content/types'
import { RustPlate } from '../rust/RustPlate'
import type { RustMask } from '../rust/rustStage'
import type { IsoTones } from '../iso/IsoBlock'
import { SCRATCH, bandPolygon, scratchBleed, toPoints } from './scratch'

const MASK = (masks.masks as RustMask[])[2 % masks.masks.length]!

const COS = Math.cos(Math.PI / 6)
const SIN = Math.sin(Math.PI / 6)
/** Hull size in px before projection: beam (x), length (y), height (z). */
const W = 150
const D = 200
const H = 60
/** The stern plating has room for this many anodes along its foot. */
const ANODE_SLOTS = 4

const p = (x: number, y: number, z: number) => [(x - y) * COS, (x + y) * SIN - z] as const
const pts = (...ps: (readonly [number, number])[]) => ps.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

const STEEL: IsoTones = { top: 'var(--steel-top)', left: 'var(--steel-left)', right: 'var(--steel-right)' }
const PAINT: IsoTones = { top: 'var(--harbour-top)', left: 'var(--harbour-left)', right: 'var(--harbour-right)' }
const SAND: IsoTones = { top: 'var(--sand-top)', left: 'var(--sand-left)', right: 'var(--sand-right)' }
const COPPER: IsoTones = { top: 'var(--copper-top)', left: 'var(--copper-left)', right: 'var(--copper-right)' }

/** Anodes are galvanized metal: never a rust colour. Each metal has its own set of tones. */
const ANODE_TONES: Record<AnodeMetal, IsoTones> = {
  // Not the hull's own tones: without an outline, the block must still stand out from the plating behind it.
  Zn: { top: 'var(--paper)', left: 'var(--steel-top)', right: 'var(--steel-right)' },
  Al: { top: 'var(--paper)', left: 'var(--spray)', right: 'var(--galvanized)' },
  Mg: { top: 'var(--galvanized)', left: 'var(--steel-right)', right: 'var(--ink)' },
}

/** One block in the boat's own isometric space. */
function Box({ x, y, z, w, d, h, tones, edge = 'var(--ink)' }: { x: number; y: number; z: number; w: number; d: number; h: number; tones: IsoTones; edge?: string }) {
  return (
    <g strokeLinejoin="round">
      <polygon points={pts(p(x, y + d, z + h), p(x + w, y + d, z + h), p(x + w, y + d, z), p(x, y + d, z))} fill={tones.left} stroke={edge} strokeWidth="1.5" />
      <polygon points={pts(p(x + w, y, z + h), p(x + w, y + d, z + h), p(x + w, y + d, z), p(x + w, y, z))} fill={tones.right} stroke={edge} strokeWidth="1.5" />
      <polygon points={pts(p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h))} fill={tones.top} stroke={tones.top} strokeWidth="3" />
    </g>
  )
}

export interface BoatProps {
  /** Corrosion of the stern plating, 0 to 1. */
  level: number
  propellerMetal: MetalId
  anodes?: { metal: AnodeMetal; count: number } | null
  paint?: boolean
  title: string
  width?: number
}

export function Boat({ level, propellerMetal, anodes = null, paint = false, title, width = 400 }: BoatProps) {
  const clip = useId()
  const scratchClip = useId()
  const hull = paint ? PAINT : STEEL
  const propTones = propellerMetal === 'Cu' ? COPPER : STEEL
  // The stern face is the plane y = D. Plate coordinates (u along the beam, v down from the deck) map onto it.
  const sternMatrix = `matrix(${COS.toFixed(4)} ${SIN.toFixed(4)} 0 1 ${(-D * COS).toFixed(2)} ${(D * SIN - H).toFixed(2)})`
  const water = pts(p(-26, -26, 0), p(W + 26, -26, 0), p(W + 26, D + 26, 0), p(-26, D + 26, 0))
  const count = anodes ? Math.max(0, Math.min(ANODE_SLOTS, anodes.count)) : 0

  return (
    <svg viewBox="-218 -68 396 276" width={width} role="img" aria-label={title} className="boat" data-level={level.toFixed(2)}>
      <defs>
        <clipPath id={clip}>
          <polygon points={pts(p(0, D, H), p(W, D, H), p(W, D, 0), p(0, D, 0))} />
        </clipPath>
        {/* Under intact paint, rust only gathers at the scratch: a thin band along it. */}
        <clipPath id={scratchClip}>
          <polygon points={toPoints(bandPolygon())} />
        </clipPath>
      </defs>
      <polygon points={water} fill="var(--spray)" stroke="var(--harbour)" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />

      {/* Long side (dark), then the stern plating (mid), then the deck (lit). */}
      <polygon points={pts(p(W, 0, H), p(W, D, H), p(W, D, 0), p(W, 0, 0))} fill={hull.right} />
      <polygon points={pts(p(0, D, H), p(W, D, H), p(W, D, 0), p(0, D, 0))} fill={hull.left} />
      <g clipPath={`url(#${clip})`}>
        <g transform={sternMatrix}>
          {/* Rust is drawn on the steel plating only; the plate texture is stretched over the whole stern face. */}
          <g clipPath={paint ? `url(#${scratchClip})` : undefined}>
            <RustPlate mask={MASK} level={level} title="" width={W} height={H} bare />
            {/* Under paint the plate's own patches are sparse, so rust also bleeds out of the scratch itself. */}
            {paint && level > 0 && (
              <g data-testid="scratch-rust">
                <path
                  d={`M ${SCRATCH.from[0]} ${SCRATCH.from[1]} L ${SCRATCH.to[0]} ${SCRATCH.to[1]}`}
                  stroke="var(--rust-3)"
                  strokeWidth={4 + 12 * level}
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                {scratchBleed(level).map((b, i) => (
                  <ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill={i % 2 ? 'var(--rust-2)' : 'var(--rust-4)'} />
                ))}
              </g>
            )}
          </g>
          {paint && (
            <path
              d={`M ${SCRATCH.from[0]} ${SCRATCH.from[1]} L ${SCRATCH.to[0]} ${SCRATCH.to[1]}`}
              stroke="var(--steel-top)"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </g>
      </g>
      <polygon
        points={pts(p(0, 0, H), p(W, 0, H), p(W, D, H), p(0, D, H))}
        fill={STEEL.top}
        stroke={STEEL.top}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Wheelhouse, with a window on the stern side. */}
      <Box x={34} y={96} z={H} w={70} d={64} h={34} tones={SAND} edge="none" />
      <polygon points={pts(p(46, 160, H + 14), p(92, 160, H + 14), p(92, 160, H + 26), p(46, 160, H + 26))} fill="var(--ink)" />

      {/* Anodes: small blocks bolted along the foot of the stern plating. */}
      {anodes &&
        Array.from({ length: count }, (_, i) => (
          <Box key={i} x={10 + i * 35} y={D} z={12} w={24} d={8} h={14} tones={ANODE_TONES[anodes.metal]} edge="none" />
        ))}

      {/* Propeller: three blades and a hub in the stern plane. It is the cathode (the hull is what the anodes protect), and it is not interactive, so no outline. */}
      <g transform={sternMatrix}>
        <g transform={`translate(${W / 2} ${H + 8})`}>
          {[0, 120, 240].map((a) => (
            <ellipse key={a} cx="0" cy="-19" rx="9" ry="17" transform={`rotate(${a})`} fill={propTones.left} />
          ))}
          <circle r="7" fill={propTones.top} />
        </g>
      </g>
    </svg>
  )
}
