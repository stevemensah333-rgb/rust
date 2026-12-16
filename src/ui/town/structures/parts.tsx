// Drawing parts shared by the five structures (design §9).
//
// Rusting steel is drawn as a SteelFace: the face (or just its bars) filled
// with clean steel, then RustPlate textures (bare, from the build-time masks)
// clipped to it, then a thin ink shade that turns the face into its tone. One
// base steel tone shaded by the face's angle keeps the rust in the same light
// as the metal: steel-top under 25% ink is about steel-left, under 50% about
// steel-right. Every SteelFace carries data-steel, so rust colours only ever
// sit inside steel.
import { useId } from 'react'
import type { RustMask } from '../../rust/rustStage'
import { RustPlate } from '../../rust/RustPlate'
import { type Bar, type Box, type Face, type Tones, facePoints, faceFrame } from './geometry'

/** Game value: screen px per mask unit, so pits and flakes read at town scale. */
const PLATE_SCALE = 0.5
/** Game value: the plate starts this far outside the face, so its rounded corners never show. */
const PAD = 10

export type Tone = keyof Tones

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
            <g transform={matrix}>
              {Array.from({ length: cols * rows }, (_, i) => {
                const c = i % cols
                const r = Math.floor(i / cols)
                return (
                  <g key={i} transform={`translate(${(start + c * pw).toFixed(1)} ${(-PAD + r * ph).toFixed(1)})`}>
                    <RustPlate mask={mask} level={level} title="" width={pw} height={ph} bare />
                  </g>
                )
              })}
            </g>
          </g>
        </>
      )}
      {SHADE[tone] > 0 && rects('var(--ink)', SHADE[tone])}
    </g>
  )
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
