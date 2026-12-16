// The market (design §5): an open market hall on the market street, a
// corrugated steel roof on four posts over a concrete floor and timber
// stalls. The roof is the steel that rusts (it is inland, so its story level
// is the lowest). Local origin is the market's tile; the street runs along
// local y 1.25. All sizes are Game values.
import { type Face, type StructureArtProps, type StructureShape, PALE, SAND, STEEL, box, boxOutline, facePoints, iso, maskFor, poly } from './geometry'
import { PlainBox, SteelFace } from './parts'

const MASK = maskFor(5)

const X0 = -0.6
const X1 = 0.6
const Y0 = -0.5
const Y1 = 0.5
const FLOOR_H = 4
const EAVE = 38
const RIDGE = 52
const O = 0.08 // roof overhang, tiles

const FLOOR = box(X0, Y0, 0, X1 - X0, Y1 - Y0, FLOOR_H)
const POSTS = [
  [X0 + 0.04, Y0 + 0.04],
  [X1 - 0.1, Y0 + 0.04],
  [X0 + 0.04, Y1 - 0.1],
  [X1 - 0.1, Y1 - 0.1],
].map(([x, y]) => box(x!, y!, FLOOR_H, 0.06, 0.06, EAVE - FLOOR_H))
const STALLS = [box(X0 + 0.15, -0.3, FLOOR_H, 0.35, 0.5, 10), box(0.1, -0.3, FLOOR_H, 0.35, 0.5, 10)]
const CRATES = [box(X0 + 0.2, 0.28, FLOOR_H, 0.14, 0.12, 8), box(0.3, 0.3, FLOOR_H, 0.14, 0.12, 8)]

// A gabled roof, the ridge along x. The front slope faces the sun (lit); the back slope faces away (mid).
const BACK: Face = { o: [X0 - O, Y0 - O, EAVE], a: [X1 + O, Y0 - O, EAVE], b: [X0 - O, 0, RIDGE] }
const FRONT: Face = { o: [X0 - O, 0, RIDGE], a: [X1 + O, 0, RIDGE], b: [X0 - O, Y1 + O, EAVE] }
const GABLE = poly([X1, Y0, EAVE], [X1, 0, RIDGE - 2], [X1, Y1, EAVE])
const CORRUGATION = Array.from({ length: 9 }, (_, i) => {
  const x = X0 - O + ((i + 1) * (X1 - X0 + 2 * O)) / 10
  return { a: iso([x, 0, RIDGE]), b: iso([x, Y1 + O, EAVE]) }
})

export function Market({ level }: StructureArtProps) {
  return (
    <g className="town-structure">
      <PlainBox b={FLOOR} tones={PALE} />
      {STALLS.map((s, i) => (
        <PlainBox key={i} b={s} tones={SAND} />
      ))}
      {CRATES.map((s, i) => (
        <PlainBox key={i} b={s} tones={SAND} />
      ))}
      {POSTS.map((p, i) => (
        <PlainBox key={i} b={p} tones={STEEL} />
      ))}
      <polygon points={GABLE} fill={PALE.right} />
      <g data-part="roof">
        <SteelFace face={BACK} tone="left" level={level} mask={MASK} offset={80} />
        <SteelFace face={FRONT} tone="top" level={level} mask={MASK} />
        {CORRUGATION.map(({ a, b }, i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--steel-right)" strokeWidth={1} opacity={0.5} />
        ))}
      </g>
    </g>
  )
}

export const marketShape: StructureShape = {
  outline: [...boxOutline(FLOOR), facePoints(BACK), facePoints(FRONT), ...POSTS.flatMap(boxOutline)],
  // The tin roof is the steel.
  steel: [facePoints(BACK), facePoints(FRONT)],
  // The signboard stands on the market street tight to its front, nearest its own place and clear of all art (checked in e2e).
  sign: [1.6, 1.6, 0],
  post: 8,
}
