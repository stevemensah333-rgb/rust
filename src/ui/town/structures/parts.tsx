// Drawing parts shared by the five structures (design §9).
//
// Rusting steel is drawn as a SteelFace: the face (or just its bars) filled
// with clean steel, then RustPlate textures (bare, from the build-time masks)
// clipped to it, then a thin ink shade that turns the face into its tone. One
// base steel tone shaded by the face's angle keeps the rust in the same light
// as the metal: steel-top under 25% ink is about steel-left, under 50% about
// steel-right. Every SteelFace carries data-steel, so rust colours only ever
// sit inside steel. Vertical (and down-sloping) faces also weep rust streaks
// that run off their bottom edge onto what is below; the streaks belong to the
// steel, so they sit inside its data-steel group too.
import { memo, useId } from 'react'
import { type RustMask, stageKey } from '../../rust/rustStage'
import { RustPlate } from '../../rust/RustPlate'
import { type Bar, type Box, type Face, type Tones, type V3, facePoints, faceFrame, iso } from './geometry'
import { streakPath, streakSpots, visibleStreaks } from './streaks'

/** Game value: screen px per mask unit, so pits and flakes read at town scale and a face shows many patches. */
const PLATE_SCALE = 0.4

/** Game values: past WASH_FROM, a rust stain spreads under the patches, up to WASH_MAX opacity at level 1. */
const WASH_FROM = 0.5
const WASH_MAX = 0.65

/** How strong the general rust stain is at a level (0 below WASH_FROM). */
export function washOpacity(level: number): number {
  if (!Number.isFinite(level) || level <= WASH_FROM) return 0
  return Math.min(1, (level - WASH_FROM) / (1 - WASH_FROM)) * WASH_MAX
}
/** Game value: the plate starts this far outside the face, so its rounded corners never show. */
const PAD = 10

export type Tone = keyof Tones

interface GridProps {
  mask: RustMask
  level: number
  cols: number
  rows: number
  x0: number
  y0: number
  pw: number
  ph: number
}

/**
 * A grid of rust plates. Memoised on the plate's visible stage (stageKey), so while the level changes every frame
 * (the restore) it re-renders only when a shape appears or goes, or a patch changes shade. Nothing is quantised away.
 */
const PlateGrid = memo(
  function PlateGrid({ mask, level, cols, rows, x0, y0, pw, ph }: GridProps) {
    return (
      <>
        {Array.from({ length: cols * rows }, (_, i) => (
          <g key={i} transform={`translate(${(x0 + (i % cols) * pw).toFixed(1)} ${(y0 + Math.floor(i / cols) * ph).toFixed(1)})`}>
            <RustPlate mask={mask} level={level} title="" width={pw} height={ph} bare />
          </g>
        ))}
      </>
    )
  },
  (a, b) =>
    a.mask === b.mask && a.cols === b.cols && a.rows === b.rows && a.x0 === b.x0 && a.y0 === b.y0 && a.pw === b.pw && a.ph === b.ph &&
    stageKey(a.mask, a.level) === stageKey(b.mask, b.level),
)

/** Game values: ink over steel-top that gives each face its tone. */
const SHADE: Record<Tone, number> = { top: 0, left: 0.25, right: 0.5 }

const barTransform = (matrix: string, b: Bar) =>
  b.rot ? `${matrix} rotate(${b.rot.toFixed(2)} ${b.x.toFixed(2)} ${(b.y + b.h / 2).toFixed(2)})` : matrix

interface SteelFaceProps {
  face: Face
  tone: Tone
  level: number
  mask: RustMask
  /** Draw only these bars of the face (railings, trusses). Without bars, the whole face is steel. */
  bars?: readonly Bar[]
  /** Game value: shifts the texture along the face, so neighbouring faces don't repeat it. */
  offset?: number
}

export function SteelFace({ face, tone, level, mask, bars, offset = 0 }: SteelFaceProps) {
  const clip = useId()
  const { w, h, matrix } = faceFrame(face)
  const shapes: readonly Bar[] = bars ?? [{ x: 0, y: 0, w, h }]
  const pw = mask.width * PLATE_SCALE
  const ph = mask.height * PLATE_SCALE
  const start = -PAD - (offset % pw)
  const cols = Math.ceil((w - start + PAD) / pw)
  const rows = Math.ceil((h + 2 * PAD) / ph)
  // Streaks only run down a face whose height points downhill (sides, roof slopes), never across a top.
  const downhill = face.b[2] < face.o[2]
  const anchors = bars ? postAnchors(bars, h) : undefined
  const streaks = downhill && (!bars || (anchors && anchors.length > 0)) ? visibleStreaks(streakSpots(w, h, offset + w + h, anchors), level) : []
  const rects = (fill: string, opacity?: number) =>
    shapes.map((b, i) => (
      <rect key={i} x={b.x.toFixed(2)} y={b.y.toFixed(2)} width={b.w.toFixed(2)} height={b.h.toFixed(2)} transform={barTransform(matrix, b)} fill={fill} opacity={opacity} />
    ))
  return (
    <g data-steel="">
      {rects('var(--steel-top)')}
      {level > 0 && (
        <>
          <clipPath id={clip}>{rects('#000')}</clipPath>
          <g clipPath={`url(#${clip})`}>
            {washOpacity(level) > 0 && <g>{rects('var(--rust-2)', washOpacity(level))}</g>}
            <g transform={matrix}>
              <PlateGrid mask={mask} level={level} cols={cols} rows={rows} x0={start} y0={-PAD} pw={pw} ph={ph} />
            </g>
          </g>
        </>
      )}
      {SHADE[tone] > 0 && rects('var(--ink)', SHADE[tone])}
      {streaks.length > 0 && (
        <g transform={matrix} data-part="streaks">
          {streaks.map((st, i) => (
            <path key={i} d={streakPath(st)} fill="var(--rust-2)" opacity={0.8} />
          ))}
          {streaks.map((st, i) => (
            <path key={`c${i}`} d={streakPath({ ...st, w: st.w * 0.45 })} fill="var(--rust-3)" opacity={0.85} />
          ))}
        </g>
      )}
    </g>
  )
}

/**
 * A rusting steel polygon of any shape (a pointed deck, a bow side), textured in screen px rather than along a
 * face. Same layers as SteelFace: clean steel, rust clipped to it, then the tone's ink shade.
 */
export function SteelPoly({ points, tone, level, mask, offset = 0 }: { points: string; tone: Tone; level: number; mask: RustMask; offset?: number }) {
  const clip = useId()
  const xy = points.trim().split(/\s+/).map((p) => p.split(',').map(Number) as [number, number])
  const x0 = Math.min(...xy.map((p) => p[0])) - PAD
  const y0 = Math.min(...xy.map((p) => p[1])) - PAD
  const x1 = Math.max(...xy.map((p) => p[0])) + PAD
  const y1 = Math.max(...xy.map((p) => p[1])) + PAD
  const pw = mask.width * PLATE_SCALE
  const ph = mask.height * PLATE_SCALE
  const sx = x0 - (offset % pw)
  const cols = Math.ceil((x1 - sx) / pw)
  const rows = Math.ceil((y1 - y0) / ph)
  return (
    <g data-steel="">
      <polygon points={points} fill="var(--steel-top)" />
      {level > 0 && (
        <>
          <clipPath id={clip}>
            <polygon points={points} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {washOpacity(level) > 0 && <polygon points={points} fill="var(--rust-2)" opacity={washOpacity(level)} />}
            <PlateGrid mask={mask} level={level} cols={cols} rows={rows} x0={sx} y0={y0} pw={pw} ph={ph} />
          </g>
        </>
      )}
      {SHADE[tone] > 0 && <polygon points={points} fill="var(--ink)" opacity={SHADE[tone]} />}
    </g>
  )
}

/** The streak anchors of a face drawn as bars: the bottoms of its upright posts (railings). None for struts. */
function postAnchors(bars: readonly Bar[], h: number): number[] {
  return bars.filter((b) => !b.rot && b.w <= 6 && b.y + b.h >= h - 0.5 && b.h >= h * 0.6).map((b) => b.x + b.w / 2)
}

/** A rusting steel box: its left and right faces and its top. */
export function SteelBox({ b, level, mask, top = true, offset = 0 }: { b: Box; level: number; mask: RustMask; top?: boolean; offset?: number }) {
  return (
    <g>
      <SteelFace face={b.left} tone="left" level={level} mask={mask} offset={offset} />
      <SteelFace face={b.right} tone="right" level={level} mask={mask} offset={offset + 70} />
      {top ? <SteelFace face={b.top} tone="top" level={level} mask={mask} offset={offset + 140} /> : null}
    </g>
  )
}

/** A box that never rusts (concrete, timber, paint), in three tones. */
export function PlainBox({ b, tones }: { b: Box; tones: Tones }) {
  return (
    <g>
      <polygon points={facePoints(b.left)} fill={tones.left} />
      <polygon points={facePoints(b.right)} fill={tones.right} />
      <polygon points={facePoints(b.top)} fill={tones.top} />
    </g>
  )
}

/**
 * A small warning sign on a post, leaning as old signs do: paper and ink with a "!" mark, never yellow
 * (rust colours mean corrosion only). Shown only while the place is unfixed.
 */
export function WarningSign({ at, lean = -8 }: { at: V3; lean?: number }) {
  const [x, y] = iso(at)
  const top = y - 34
  return (
    <g data-part="warning-sign" transform={`rotate(${lean} ${x.toFixed(1)} ${y.toFixed(1)})`}>
      <line x1={x} y1={y} x2={x} y2={top + 10} stroke="var(--steel-right)" strokeWidth={2.5} strokeLinecap="round" />
      <path d={`M${x} ${top - 9} L${x + 11} ${top + 10} L${x - 11} ${top + 10} Z`} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} strokeLinejoin="round" />
      <rect x={x - 1.3} y={top - 2} width={2.6} height={7} rx={1.2} fill="var(--ink)" />
      <circle cx={x} cy={top + 7.2} r={1.5} fill="var(--ink)" />
    </g>
  )
}

/** Game value: below this corrosion level a place counts as fixed, and its warning signs come down. */
export const WARN_LEVEL = 0.3
