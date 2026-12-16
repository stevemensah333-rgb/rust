// The bridge (design §5): a steel truss bridge across the river mouth. The
// river runs along x between local y -0.5 and 0.5, 12 px below the land; the
// bridge spans it along y. The plate girder under the road and both trusses
// are steel, so they rust. The abutments are concrete. Local origin is the
// bridge's tile. All sizes are Game values.
import { type Bar, type Face, type StructureArtProps, type V3, type StructureShape, PALE, barPoints, box, boxOutline, facePoints, maskFor, strut } from './geometry'
import { PlainBox, SteelFace, WARN_LEVEL, WarningSign } from './parts'

const MASK = maskFor(1)

const X0 = -0.32
const X1 = 0.32
const Y0 = -0.95
const Y1 = 0.95
const DECK_Z = 10
const TRUSS_H = 34

const ABUTMENTS = [box(X0 - 0.05, -0.62, -12, X1 - X0 + 0.1, 0.14, 10), box(X0 - 0.05, 0.48, -12, X1 - X0 + 0.1, 0.14, 10)]
const GIRDER = box(X0, Y0, -2, X1 - X0, Y1 - Y0, DECK_Z + 2)

const trussFace = (x: number): Face => ({ o: [x, Y0, DECK_Z + TRUSS_H], a: [x, Y1, DECK_Z + TRUSS_H], b: [x, Y0, DECK_Z] })

// A Warren truss in face px: a top chord, sloped end posts and diagonals.
const TRUSS_BARS: readonly Bar[] = (() => {
  const w = (Y1 - Y0) * 64
  const h = TRUSS_H
  const end = 18
  const t = 4
  const bars: Bar[] = [{ x: end, y: 0, w: w - 2 * end, h: 5 }, strut(0, h, end, 2.5, t), strut(w - end, 2.5, w, h, t)]
  const panels = 4
  const step = (w - 2 * end) / panels
  for (let i = 0; i < panels; i++) {
    const xa = end + i * step
    // Down from the top chord to the deck, then back up.
    bars.push(strut(xa, 2.5, xa + step / 2, h, 3), strut(xa + step / 2, h, xa + step, 2.5, 3))
  }
  return bars
})()
const FAR = trussFace(X0 + 0.03)
const NEAR = trussFace(X1 - 0.03)

/** A leaning warning sign on the near bank, while the bridge is unfixed. */
const WARN: V3 = [X1 + 0.25, 0.85, 0]

export function Bridge({ level }: StructureArtProps) {
  return (
    <g className="town-structure">
      {ABUTMENTS.map((a, i) => (
        <PlainBox key={i} b={a} tones={PALE} />
      ))}
      <g data-part="truss">
        <SteelFace face={FAR} tone="right" level={level} mask={MASK} bars={TRUSS_BARS} offset={40} />
      </g>
      <g data-part="girder">
        <SteelFace face={GIRDER.left} tone="left" level={level} mask={MASK} />
        <SteelFace face={GIRDER.right} tone="right" level={level} mask={MASK} offset={90} />
        {/* The road: plain concrete on top of the girder. */}
        <polygon points={facePoints(GIRDER.top)} fill={PALE.top} />
      </g>
      {level >= WARN_LEVEL && <WarningSign at={WARN} lean={-10} />}
      <g data-part="truss">
        <SteelFace face={NEAR} tone="right" level={level} mask={MASK} bars={TRUSS_BARS} />
      </g>
    </g>
  )
}

export const bridgeShape: StructureShape = {
  outline: [...boxOutline(GIRDER), ...TRUSS_BARS.map((b) => barPoints(FAR, b)), ...TRUSS_BARS.map((b) => barPoints(NEAR, b))],
  steel: [facePoints(GIRDER.left), facePoints(GIRDER.right), ...TRUSS_BARS.map((b) => barPoints(FAR, b)), ...TRUSS_BARS.map((b) => barPoints(NEAR, b))],
  // The signboard stands on the ground on the far bank at the end of the bridge, nearest its own place and clear of all art (checked in e2e).
  sign: [-0.1, -1.8, 0],
  post: 8,
}
