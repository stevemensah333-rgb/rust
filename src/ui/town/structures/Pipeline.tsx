// The pipeline (design §5): a steel fuel line on concrete saddles along the
// shore, turning out along the jetty to a riser with a valve. The shore is at
// local y 0.5; the jetty deck (Decor) runs from local (1, -0.9) to (3.6,
// -0.4), its top 3 px up. Warning signs are paper and ink with a "!" mark:
// rust colours mean corrosion only, so no yellow-orange here. Local origin is
// the pipeline's tile. All sizes are Game values.
import { type StructureArtProps, type StructureShape, type V3, PALE, box, boxOutline, iso, maskFor } from './geometry'
import { PlainBox, SteelBox, WARN_LEVEL, WarningSign } from './parts'

const MASK = maskFor(3)

const PIPE = 0.15 // tiles across
const PIPE_H = 9 // px
const LAND_Z = 5 // px, on saddles above the shore
const JETTY_Z = 6 // px, on saddles above the jetty deck

// Along the shore, back towards the jetty, then out along it.
const SHORE_RUN = box(-1.4, -0.05, LAND_Z, 2.7, PIPE, PIPE_H)
const TURN = box(1.15, -0.72, LAND_Z, PIPE, 0.67, PIPE_H)
const JETTY_RUN = box(1.3, -0.72, JETTY_Z, 1.3, PIPE, PIPE_H)
const RISER = box(2.6, -0.72, JETTY_Z, PIPE, PIPE, 30)
const VALVE = iso([2.6 + PIPE / 2, -0.72 + PIPE, JETTY_Z + 24])

const SADDLES = [-1.2, -0.6, 0, 0.6].map((x) => box(x, -0.08, 0, 0.1, 0.21, LAND_Z))

/** Two warning signs on posts in front of the pipe. */
const SIGNS: readonly V3[] = [
  [-0.95, 0.32, 0],
  [0.45, 0.32, 0],
]

export function Pipeline({ level }: StructureArtProps) {
  return (
    <g className="town-structure">
      {SADDLES.map((s, i) => (
        <PlainBox key={i} b={s} tones={PALE} />
      ))}
      <g data-part="pipe">
        <SteelBox b={TURN} level={level} mask={MASK} offset={30} />
        <SteelBox b={JETTY_RUN} level={level} mask={MASK} offset={110} />
        <SteelBox b={RISER} level={level} mask={MASK} offset={200} />
        <SteelBox b={SHORE_RUN} level={level} mask={MASK} />
      </g>
      <g data-part="valve">
        <circle cx={VALVE[0]} cy={VALVE[1]} r={7} fill="none" stroke="var(--steel-right)" strokeWidth={2.5} />
        <path d={`M${VALVE[0] - 7} ${VALVE[1]} H${VALVE[0] + 7} M${VALVE[0]} ${VALVE[1] - 7} V${VALVE[1] + 7}`} stroke="var(--steel-right)" strokeWidth={1.5} />
      </g>
      {level >= WARN_LEVEL && SIGNS.map((s, i) => <WarningSign key={i} at={s} lean={i ? 7 : -9} />)}
    </g>
  )
}

export const pipelineShape: StructureShape = {
  outline: [...boxOutline(SHORE_RUN), ...boxOutline(TURN), ...boxOutline(JETTY_RUN), ...boxOutline(RISER)],
  // The whole pipe is steel.
  steel: [...boxOutline(SHORE_RUN), ...boxOutline(TURN), ...boxOutline(JETTY_RUN), ...boxOutline(RISER)],
  // The signboard stands on the land just behind the pipe, away from the bridge, nearest its own place and clear of all art (checked in e2e).
  sign: [0.5, -0.8, 0],
  post: 8,
}
