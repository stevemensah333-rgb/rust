// The coastline, drawn in code (design §5, §9).
//
// Design direction (from the frontend-design pass, 16 December 2026):
// - Skyline rhythm: low and level. One-storey tin-roof and concrete houses
//   sit in short, uneven runs along one market street, with gaps of open
//   sand between them. The only tall thing in the scenery is the water tower
//   on the hill at the back, so each of the five structures stands taller
//   than its neighbours and reads as a landmark.
// - Where the eye lands first: the shipyard, bottom-left. The harbour basin
//   is the biggest shape of water cutting into the land, and its long
//   diagonal shore leads the eye from the headland straight to the
//   shipyard's slip. From there the coast runs right: beach and pier, the
//   jetty, the river mouth.
// - The sea edge: the land is a slab of sand standing a little above the
//   water. The cut edge shows the sand's mid tone on faces turned towards the
//   lower left and its dark tone on faces turned towards the lower right, so
//   the coast follows the same sun as every block. A pale band of shallows
//   (--harbour-top) runs along the whole coast. Surf (white spray dots) is
//   drawn only where it matters: the beach by the pier. The river shows its
//   fresher water as a --spray tint that fans out into the sea.
// - Name signs (Task 5): a paper plaque with the chunky ink outline (the
//   plaque belongs to something you can touch), --radius corners, the name
//   in Atkinson Hyperlegible at 16 px or more in ink, sentence case, set on
//   a short steel post above the structure. Locked structures use the same
//   plaque with a dashed outline. Nothing in the scenery has a sign or an
//   outline, so signs always mean "you can open this".
//
// Nothing here is touchable, so nothing has an ink outline. Rust colours are
// never used here: the scenery is clean, and rust only means damage.
import type { JSX } from 'react'
import { boxFaces, tilePoints, tileToWorld } from './project'
import './town.css'

/** Game value: how far the land stands above the water, in px. */
const LAND_DEPTH = 12

/**
 * Game value: the horizon's height in the world, px. Above it is the late-afternoon sky band: spray at the
 * top fading to sand at the horizon, with a low sun in the upper left (the one light direction).
 */
export const HORIZON = 156

/** Game values: the low sun, upper left, in world px. */
const SUN = { x: 236, y: 112, r: 24, halo: 42 } as const

// Far hills on the horizon: a low, uneven line, so the sand sky meets the sand land with an edge.
const FAR_HILLS = (() => {
  const pts: string[] = [`-200,${HORIZON + 2}`]
  let seed = 11
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let x = -200; x <= 1800; x += 60) pts.push(`${x + rand() * 30},${(HORIZON - 4 - rand() * 14).toFixed(1)}`)
  pts.push(`1800,${HORIZON + 2}`)
  return pts.join(' ')
})()

/** Game value: the tiles where surf breaks on the beach by the pier (setting 'salt-spray'). */
export const SPRAY_BAND: { readonly x: readonly [number, number]; readonly y: readonly [number, number] } = {
  x: [6, 9],
  y: [7, 10],
}

type TilePt = readonly [number, number]

// The coast, left to right, in tiles (land above, sea below). Points may lie
// outside 0..12: the land runs off the edges of the world.
const COAST: readonly TilePt[] = [
  [-1, 18], // headland, off the left edge
  [-1, 9.5], // the headland's inner shore rises to the head of the harbour basin
  [6.5, 9.5], // the basin's long north shore, past the shipyard, down to the beach
  [10, 6.5], // the beach in front of the pier
  [12, 6.5], // the shore under the pipeline
  [12, 3.5], // past the jetty and across the river mouth
  [14, 3.5],
  [14, 0],
  [17, 0], // off the right edge
]

const toWorld = ([tx, ty]: TilePt) => tileToWorld(tx, ty)
const fmt = (p: { x: number; y: number }) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`

const coastWorld = COAST.map(toWorld)
const west = toWorld(COAST[0] ?? [0, 0])
const east = toWorld(COAST[COAST.length - 1] ?? [0, 0])

/** Each coast segment as [from, to], left to right. */
const coastSegments: (readonly [{ x: number; y: number }, { x: number; y: number }])[] = []
coastWorld.reduce((p, q) => {
  coastSegments.push([p, q])
  return q
})

// The land's top face: the coast, then round the top of the world.
const LAND_TOP = [
  ...coastWorld.map(fmt),
  `${(east.x + 200).toFixed(1)},${HORIZON}`,
  `${(west.x - 200).toFixed(1)},${HORIZON}`,
  `${(west.x - 200).toFixed(1)},${west.y.toFixed(1)}`,
].join(' ')

// The cut edge of the land, one face per coast segment. A face rising to the
// right faces the lower right (dark); any other faces the lower left (mid).
const COAST_FACES = coastSegments.map(([p, q]) => {
  return {
    points: [fmt(p), fmt(q), fmt({ x: q.x, y: q.y + LAND_DEPTH }), fmt({ x: p.x, y: p.y + LAND_DEPTH })].join(' '),
    tone: q.y < p.y ? 'var(--sand-right)' : 'var(--sand-left)',
  }
})

/** The height of the coast's top edge at world x (for placing surf). */
function coastY(x: number): number {
  for (const [p, q] of coastSegments) {
    if (x >= Math.min(p.x, q.x) && x <= Math.max(p.x, q.x) && q.x !== p.x) {
      return p.y + ((x - p.x) / (q.x - p.x)) * (q.y - p.y)
    }
  }
  return west.y
}

// The river: down from the top right, then a bend and west to east to the
// sea. Its channel is a hole in the land; the water sits LAND_DEPTH lower.
const RIVER: readonly TilePt[] = [
  [6, -9],
  [6, 4.5],
  [12.6, 4.5],
  [12.6, 3.5],
  [7, 3.5],
  [7, -9],
]
const RIVER_HOLE: readonly TilePt[] = [[6, -9], [6, 4.5], [12, 4.5], [12, 3.5], [7, 3.5], [7, -9]]
// The face of the coast under the river mouth is water, not sand.
const MOUTH_FACE = (() => {
  const a = tileToWorld(12, 3.5)
  const b = tileToWorld(12, 4.5)
  return [fmt(a), fmt(b), fmt({ x: b.x, y: b.y + LAND_DEPTH + 1 }), fmt({ x: a.x, y: a.y + LAND_DEPTH + 1 })].join(' ')
})()
// The west bank of the upper river faces the lower right (dark). The north
// bank of the lower river (mid) is the hole's own fill showing above the water.
const WEST_BANK = tilePoints([[6, -9], [6, 4.5]], 0) + ' ' + tilePoints([[6, 4.5], [6, -9]], -LAND_DEPTH)

// Fresh water fanning out into the sea at the river mouth.
const MOUTH = tileToWorld(12, 4)
const PLUME = tilePoints([[12, 3.5], [14.6, 3.1], [15.4, 4.4], [14.4, 5.6], [12, 4.5]], -LAND_DEPTH)
const PLUME_END = tileToWorld(15, 4.4, -LAND_DEPTH)

// The market street: packed earth from the shipyard's side to the beach.
const STREET = tilePoints([[2.2, 6.25], [8.3, 6.25], [8.3, 6.95], [2.2, 6.95]])

// The hill at the back: two terraces of sand. The water tower (Decor) stands on top.
export const HILL_TOP_Z = 42 // Game value: px
const HILL = [boxFaces(0, -0.5, 4, 3.2, 22), boxFaces(0.6, 0, 2.6, 2.2, 20, 22)]

// Surf on the beach by the pier: a static pattern of paper-coloured dots
// across the band's width, in the water just off the sand.
const SURF = (() => {
  // The band's left and right extremes on screen.
  const xs = [tileToWorld(SPRAY_BAND.x[0], SPRAY_BAND.y[1]).x, tileToWorld(SPRAY_BAND.x[1], SPRAY_BAND.y[0]).x]
  const [x0, x1] = [Math.min(...xs) + 16, Math.max(...xs) + 10]
  let seed = 7 // fixed, so the pattern never changes between renders
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const dots: { x: number; y: number; r: number }[] = []
  for (let i = 0; i < 90; i++) {
    const x = x0 + rand() * (x1 - x0)
    // Denser near the sand, thinning out to sea.
    const off = LAND_DEPTH + 3 + rand() ** 1.8 * 38
    dots.push({ x, y: coastY(x) + off, r: 1.4 + rand() * 1.8 })
  }
  const foam: string[] = []
  for (let x = x0 - 6; x <= x1 + 6; x += 12) foam.push(fmt({ x, y: coastY(x) + LAND_DEPTH + 3 }))
  return { dots, foam: foam.join(' ') }
})()

export function Terrain(): JSX.Element {
  return (
    <g className="town-terrain" aria-hidden="true">
      <defs>
        <clipPath id="town-river-clip">
          <polygon points={tilePoints(RIVER)} />
          <polygon points={MOUTH_FACE} />
        </clipPath>
        <linearGradient id="town-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={HORIZON}>
          <stop offset="0" style={{ stopColor: 'var(--spray)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--spray)' }} />
          <stop offset="1" style={{ stopColor: 'var(--sand)' }} />
        </linearGradient>
        <linearGradient id="town-haze" gradientUnits="userSpaceOnUse" x1="0" y1={HORIZON} x2="0" y2={HORIZON + 140}>
          <stop offset="0" style={{ stopColor: 'var(--paper)', stopOpacity: 0.45 }} />
          <stop offset="1" style={{ stopColor: 'var(--paper)', stopOpacity: 0 }} />
        </linearGradient>
        <clipPath id="town-below-horizon">
          <rect x={-200} y={HORIZON} width={2000} height={1300} />
        </clipPath>
        <linearGradient id="town-plume" gradientUnits="userSpaceOnUse" x1={MOUTH.x} y1={MOUTH.y} x2={PLUME_END.x} y2={PLUME_END.y}>
          <stop offset="0" style={{ stopColor: 'var(--spray)', stopOpacity: 0.85 }} />
          <stop offset="1" style={{ stopColor: 'var(--spray)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>

      {/* The sky band: spray high up, warming to sand at the horizon, a low sun and the far hills. */}
      <rect x={-200} y={-200} width={2000} height={HORIZON + 200} fill="url(#town-sky)" data-part="sky" />
      <circle cx={SUN.x} cy={SUN.y} r={SUN.halo} fill="var(--paper)" opacity={0.35} />
      <circle cx={SUN.x} cy={SUN.y} r={SUN.r} fill="var(--paper)" stroke="var(--sand)" strokeWidth={4} data-part="sun" />
      <polygon points={FAR_HILLS} fill="var(--sand-left)" opacity={0.6} />

      {/* The sea, under the land: the bottom edge across the full width. */}
      <rect x={-200} y={HORIZON} width={2000} height={1300 - HORIZON} fill="var(--harbour)" />
      {/* Shallows: a pale band along the whole coast. */}
      <polygon points={LAND_TOP} fill="var(--harbour-top)" transform={`translate(0 ${LAND_DEPTH + 16})`} />
      <polygon points={PLUME} fill="url(#town-plume)" />

      {/* The land: cut faces first, then the sunlit top. */}
      {COAST_FACES.map((f, i) => (
        <polygon key={i} points={f.points} fill={f.tone} />
      ))}
      <polygon points={LAND_TOP} fill="var(--sand-top)" />
      <polygon points={STREET} className="town-street" />

      {/* The river channel, with fresher (spray-tinted) water, coming from beyond the horizon. */}
      <g clipPath="url(#town-below-horizon)">
        <polygon points={tilePoints(RIVER_HOLE)} fill="var(--sand-left)" />
        <polygon points={WEST_BANK} fill="var(--sand-right)" />
        <g clipPath="url(#town-river-clip)">
          <g transform={`translate(0 ${LAND_DEPTH})`}>
            <polygon points={tilePoints(RIVER)} fill="var(--harbour-top)" />
            <polygon points={tilePoints(RIVER)} className="town-fresh" />
          </g>
        </g>
      </g>
      {/* Warm haze where the land meets the sky. */}
      <rect x={-200} y={HORIZON} width={2000} height={140} fill="url(#town-haze)" />

      {/* The hill, terraced. */}
      {HILL.map((b, i) => (
        <g key={i}>
          <polygon points={b.left} fill="var(--sand-left)" />
          <polygon points={b.right} fill="var(--sand-right)" />
          <polygon points={b.top} fill="var(--sand-top)" />
        </g>
      ))}

      {/* Surf where spray breaks on the beach by the pier. */}
      <g className="town-surf">
        <polyline points={SURF.foam} className="town-foam" />
        {SURF.dots.map((d, i) => (
          <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={d.r.toFixed(1)} />
        ))}
      </g>
    </g>
  )
}
