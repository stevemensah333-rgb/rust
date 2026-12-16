// The pier (design §5): a plank deck on concrete piles running out from the
// beach into the salt spray, with old iron railings along both sides and
// across the end. The railings are the steel, so they rust (the pier's story
// is "old iron railings rusting in the spray"). The shore crosses local y
// about 1.07. Local origin is the pier's tile. All sizes are Game values.
import { type Bar, type Face, type StructureArtProps, type StructureShape, SAND, PALE, barPoints, box, boxOutline, iso, maskFor } from './geometry'
import { PlainBox, SteelFace } from './parts'

const MASK = maskFor(4)

const X0 = -0.3
const X1 = 0.3
const Y0 = 0.45
const Y1 = 3.05
const DECK_Z = 0
const DECK_H = 5
const TOP = DECK_Z + DECK_H
const RAIL_H = 16

const DECK = box(X0, Y0, DECK_Z, X1 - X0, Y1 - Y0, DECK_H)
// Piles under the deck where it stands over the water (z -12).
const PILES = [1.5, 2.25, 2.95].flatMap((y) => [box(X0 + 0.02, y, -12, 0.06, 0.06, 12), box(X1 - 0.08, y, -12, 0.06, 0.06, 12)])
const PLANKS = Array.from({ length: 12 }, (_, i) => {
  const y = Y0 + ((i + 1) * (Y1 - Y0)) / 13
  return { a: iso([X0, y, TOP]), b: iso([X1, y, TOP]) }
})

const INSET = 0.03
const sideFace = (x: number): Face => ({ o: [x, Y0 + 0.05, TOP + RAIL_H], a: [x, Y1 - INSET, TOP + RAIL_H], b: [x, Y0 + 0.05, TOP] })
const END_FACE: Face = { o: [X0 + INSET, Y1 - INSET, TOP + RAIL_H], a: [X1 - INSET, Y1 - INSET, TOP + RAIL_H], b: [X0 + INSET, Y1 - INSET, TOP] }

/** Iron railing bars in face px: a top rail, a middle rail and posts. */
function railingBars(w: number): Bar[] {
  const bars: Bar[] = [
    { x: 0, y: 0, w, h: 3 },
    { x: 0, y: 8, w, h: 2 },
  ]
  const n = Math.max(2, Math.round(w / 14))
  for (let i = 0; i <= n; i++) bars.push({ x: (i * (w - 2.5)) / n, y: 0, w: 2.5, h: RAIL_H })
  return bars
}
const FAR = sideFace(X0 + INSET)
const NEAR = sideFace(X1 - INSET)
const SIDE_BARS = railingBars((Y1 - INSET - (Y0 + 0.05)) * 64)
const END_BARS = railingBars((X1 - X0 - 2 * INSET) * 64)

export function Pier({ level }: StructureArtProps) {
  return (
    <g className="town-structure">
      {PILES.map((p, i) => (
        <PlainBox key={i} b={p} tones={PALE} />
      ))}
      <PlainBox b={DECK} tones={SAND} />
      {PLANKS.map(({ a, b }, i) => (
        <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--sand-left)" strokeWidth={1} />
      ))}
      <g data-part="railing">
        <SteelFace face={FAR} tone="right" level={level} mask={MASK} bars={SIDE_BARS} offset={50} />
      </g>
      <g data-part="railing">
        <SteelFace face={END_FACE} tone="left" level={level} mask={MASK} bars={END_BARS} offset={120} />
      </g>
      <g data-part="railing">
        <SteelFace face={NEAR} tone="right" level={level} mask={MASK} bars={SIDE_BARS} />
      </g>
    </g>
  )
}

export const pierShape: StructureShape = {
  outline: [
    ...boxOutline(DECK),
    ...SIDE_BARS.map((b) => barPoints(FAR, b)),
    ...SIDE_BARS.map((b) => barPoints(NEAR, b)),
    ...END_BARS.map((b) => barPoints(END_FACE, b)),
  ],
  // The iron railings are the steel.
  steel: [...SIDE_BARS.map((b) => barPoints(FAR, b)), ...SIDE_BARS.map((b) => barPoints(NEAR, b)), ...END_BARS.map((b) => barPoints(END_FACE, b))],
  // The signboard stands on the beach at the pier's shore end, nearest its own place and clear of all art (checked in e2e).
  sign: [-1.2, 1.3, 0],
  post: 8,
}
