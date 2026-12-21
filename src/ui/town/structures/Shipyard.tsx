// The shipyard (design §5): a steel boat hull up on a concrete slipway that
// runs down into the harbour basin, with a harbour-blue gantry crane beside
// it. Only the hull (sides, bow and deck) is bare steel, so only the hull rusts; the crane is
// painted and the slipway is concrete. Local origin is the shipyard's tile;
// the basin shore is at local y 1.5. All sizes are Game values.
import { type StructureArtProps, type StructureShape, type V3, PAINT, PALE, SAND, ZINC, box, boxOutline, facePoints, iso, maskFor, poly } from './geometry'
import { PlainBox, SteelFace, SteelPoly, WARN_LEVEL, WarningSign } from './parts'

const MASK = maskFor(0)

// The slipway: a concrete ramp from the yard (z 4) down into the water (z -8).
const SX0 = -0.35
const SX1 = 0.95
const SY0 = -0.75
const SY1 = 2.2
const SHORE = 1.5
const slipZ = (y: number) => 4 - ((y - SY0) / (SY1 - SY0)) * 12
const SLIP_TOP = poly([SX0, SY0, slipZ(SY0)], [SX1, SY0, slipZ(SY0)], [SX1, SY1, slipZ(SY1)], [SX0, SY1, slipZ(SY1)])
// Its right side: on the land it stands on the yard (z 0); past the shore it goes down to the water (z -12).
const SLIP_RIGHT = poly([SX1, SY0, slipZ(SY0)], [SX1, SY1, slipZ(SY1)], [SX1, SY1, -12], [SX1, SHORE, -12], [SX1, SHORE, 0], [SX1, SY0, 0])
const SLIP_END = poly([SX0, SY1, slipZ(SY1)], [SX1, SY1, slipZ(SY1)], [SX1, SY1, -12], [SX0, SY1, -12])
const RAILS = [0.12, 0.48].map((x) => ({ a: iso([x, SY0 + 0.05, slipZ(SY0 + 0.05)]), b: iso([x, SY1, slipZ(SY1)]) }))

// The hull: level, on two cradles, with a pointed bow towards the yard.
const HX0 = 0.05
const HX1 = 0.55
const HY0 = -0.35
const HY1 = 1.35
const HZ = 12
const HH = 32
const HULL = box(HX0, HY0, HZ, HX1 - HX0, HY1 - HY0, HH)
const BOW: V3 = [(HX0 + HX1) / 2, HY0 - 0.4, HZ + HH]
const DECK = poly([HX0, HY0, HZ + HH], BOW, [HX1, HY0, HZ + HH], [HX1, HY1, HZ + HH], [HX0, HY1, HZ + HH])
const BOW_SIDE = poly(BOW, [HX1, HY0, HZ + HH], [HX1, HY0, HZ + 6], [BOW[0], BOW[1], HZ + 14])
const CRADLES = [-0.15, 1.05].map((y) => {
  const z = slipZ(y + 0.18)
  return box(HX0 + 0.05, y, z, HX1 - HX0 - 0.1, 0.18, HZ - z)
})
const WHEELHOUSE = box(HX0 + 0.08, HY1 - 0.5, HZ + HH, 0.34, 0.3, 16)
// The town challenge's zinc block: bolted low on the hull's right face, near
// the waterline. Drawn only when the challenge is recorded complete; the
// hull's rust (level) is untouched, so the warning sign still shows.
const ANODE = box(HX1 - 0.01, 0.45, HZ + 1, 0.06, 0.5, 12)
const ANODE_BOLT_YZ: readonly (readonly [number, number])[] = [
  [0.55, HZ + 3.5],
  [0.85, HZ + 3.5],
  [0.55, HZ + 10.5],
  [0.85, HZ + 10.5],
]
const ANODE_BOLTS = ANODE_BOLT_YZ.map(([y, z]) => iso([HX1 + 0.055, y, z]))
const WINDOW = poly([HX0 + 0.13, HY1 - 0.2, HZ + HH + 12], [HX0 + 0.37, HY1 - 0.2, HZ + HH + 12], [HX0 + 0.37, HY1 - 0.2, HZ + HH + 6], [HX0 + 0.13, HY1 - 0.2, HZ + HH + 6])

// The gantry crane, on the yard to the left: two legs and a jib over the hull.
const CRANE_H = 112
const LEG_BACK = box(-0.85, -0.5, 0, 0.09, 0.09, CRANE_H)
const LEG_FRONT = box(-0.85, 0.95, 0, 0.09, 0.09, CRANE_H)
const BEAM = box(-0.85, -0.5, CRANE_H - 8, 0.09, 1.54, 8)
const JIB = box(-0.85, 0.25, CRANE_H, 1.55, 0.09, 8)
const HOOK_TOP = iso([0.45, 0.3, CRANE_H])
const HOOK_BOTTOM = iso([0.45, 0.3, HZ + HH + 26])

/** A leaning warning sign on the yard beside the slip, while the hull is unfixed. */
const WARN: V3 = [1.25, 0.55, 0]

export function Shipyard({ level, protected: isProtected }: StructureArtProps) {
  return (
    <g className="town-structure">
      <PlainBox b={LEG_BACK} tones={PAINT} />
      <g data-part="slipway">
        <polygon points={SLIP_END} fill={PALE.left} />
        <polygon points={SLIP_RIGHT} fill={PALE.right} />
        <polygon points={SLIP_TOP} fill={PALE.top} />
        {RAILS.map(({ a, b }, i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--steel-right)" strokeWidth={2} strokeLinecap="round" />
        ))}
      </g>
      {CRADLES.map((c, i) => (
        <PlainBox key={i} b={c} tones={SAND} />
      ))}
      <g data-part="hull">
        <SteelFace face={HULL.left} tone="left" level={level} mask={MASK} />
        <SteelFace face={HULL.right} tone="right" level={level} mask={MASK} offset={60} />
        <SteelPoly points={BOW_SIDE} tone="right" level={level} mask={MASK} offset={30} />
        <SteelPoly points={DECK} tone="top" level={level} mask={MASK} offset={120} />
        {isProtected && (
          <g data-part="anode">
            <PlainBox b={ANODE} tones={ZINC} />
            {ANODE_BOLTS.map(([cx, cy], i) => (
              <circle key={i} cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={2.2} fill="var(--ink)" />
            ))}
          </g>
        )}
        <PlainBox b={WHEELHOUSE} tones={PALE} />
        <polygon points={WINDOW} fill="var(--ink)" opacity={0.6} />
      </g>
      {level >= WARN_LEVEL && <WarningSign at={WARN} lean={10} />}
      <g data-part="crane">
        <PlainBox b={BEAM} tones={PAINT} />
        <PlainBox b={LEG_FRONT} tones={PAINT} />
        <PlainBox b={JIB} tones={PAINT} />
        <line x1={HOOK_TOP[0]} y1={HOOK_TOP[1]} x2={HOOK_BOTTOM[0]} y2={HOOK_BOTTOM[1]} stroke="var(--ink)" strokeWidth={1.5} />
        <rect x={HOOK_BOTTOM[0] - 4} y={HOOK_BOTTOM[1]} width={8} height={6} rx={2} fill="var(--harbour-right)" />
      </g>
    </g>
  )
}

export const shipyardShape: StructureShape = {
  outline: [
    SLIP_TOP,
    SLIP_RIGHT,
    SLIP_END,
    DECK,
    facePoints(HULL.left),
    facePoints(HULL.right),
    ...boxOutline(LEG_BACK),
    ...boxOutline(LEG_FRONT),
    ...boxOutline(BEAM),
    ...boxOutline(JIB),
  ],
  // Only the hull is steel; the wheelhouse and the crane in front of it are not.
  steel: [facePoints(HULL.left), facePoints(HULL.right), BOW_SIDE, DECK],
  front: [...boxOutline(WHEELHOUSE), ...boxOutline(BEAM), ...boxOutline(LEG_FRONT), ...boxOutline(JIB)],
  // The signboard stands on the ground on the yard at the head of the slipway, nearest its own place and clear of all art (checked in e2e).
  sign: [-0.2, -1.8, 0],
  post: 8,
}
