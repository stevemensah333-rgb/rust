// The town's scenery, drawn in code (design §5, §9): market-street houses,
// the water tower on the hill, the pipeline's jetty, the harbour breakwater
// and a few palms.
// Ordinary details only: one-storey concrete houses with tin or flat roofs.
// Nothing here can be touched, so nothing has an outline. The water tower is
// inland and drier, so it is clean galvanized steel with no rust (§5).
// Positions are drawing details (Game values), kept clear of the five
// structure tiles in town.ts.
import type { JSX } from 'react'
import { HILL_TOP_Z } from './Terrain'
import { boxFaces, tilePoints, tileToWorld } from './project'

type Walls = 'sand' | 'pale' | 'harbour' | 'violet'
/** Painted wood and fabric: paint violet (the one paint tone) or harbour blue, always with paper and ink. */
type Paint = 'harbour' | 'violet'
type Roof = 'tin' | 'flat'

interface House {
  tx: number
  ty: number
  w: number
  d: number
  h: number
  walls: Walls
  roof: Roof
  /** Painted wooden shutters either side of the window. */
  shutters?: Paint
}

// Three tones per wall finish: lit top, mid left face, dark right face.
const WALL_TONES: Record<Walls, { top: string; left: string; right: string }> = {
  sand: { top: 'var(--sand-top)', left: 'var(--sand-left)', right: 'var(--sand-right)' },
  // Painted concrete, pale blue-white.
  pale: { top: 'var(--paper)', left: 'var(--spray)', right: 'var(--steel-top)' },
  // Painted walls: paint violet or harbour blue, for painted wood and plaster only (never steel).
  harbour: { top: 'var(--harbour-top)', left: 'var(--harbour-left)', right: 'var(--harbour-right)' },
  violet: { top: 'var(--paint-violet-top)', left: 'var(--paint-violet-left)', right: 'var(--paint-violet-right)' },
}

const PAINT: Record<Paint, { left: string; right: string }> = {
  harbour: { left: 'var(--harbour-left)', right: 'var(--harbour-right)' },
  violet: { left: 'var(--paint-violet-left)', right: 'var(--paint-violet-right)' },
}

const HOUSES: readonly House[] = [
  // North side of the market street (the market itself stands at 5,5).
  { tx: 2.3, ty: 5.2, w: 0.8, d: 0.8, h: 24, walls: 'sand', roof: 'tin', shutters: 'harbour' },
  { tx: 3.3, ty: 5.35, w: 0.7, d: 0.65, h: 20, walls: 'pale', roof: 'flat' },
  // South side.
  { tx: 4.2, ty: 7.2, w: 0.8, d: 0.7, h: 22, walls: 'harbour', roof: 'tin', shutters: 'violet' },
  { tx: 5.3, ty: 7.3, w: 0.7, d: 0.7, h: 24, walls: 'sand', roof: 'flat' },
  // Inland, below the hill and across the river.
  { tx: 4.5, ty: 2.4, w: 0.8, d: 0.7, h: 22, walls: 'sand', roof: 'tin' },
  { tx: 3.1, ty: 3.6, w: 0.8, d: 0.7, h: 20, walls: 'pale', roof: 'tin' },
  { tx: 9.2, ty: 1.4, w: 0.8, d: 0.8, h: 24, walls: 'violet', roof: 'flat' },
  { tx: 10.4, ty: 2.3, w: 0.7, d: 0.7, h: 20, walls: 'pale', roof: 'tin', shutters: 'violet' },
  { tx: 12.8, ty: 1.5, w: 0.7, d: 0.7, h: 20, walls: 'pale', roof: 'tin' },
  // West, on the headland side.
  { tx: -1.2, ty: 6.4, w: 0.8, d: 0.8, h: 22, walls: 'sand', roof: 'tin', shutters: 'violet' },
  { tx: -0.4, ty: 5.2, w: 0.7, d: 0.7, h: 20, walls: 'pale', roof: 'flat' },
]

/** Game value: how far a tin roof rises from front to back, in px. */
const ROOF_RISE = 8

function HouseArt({ tx, ty, w, d, h, walls, roof, shutters }: House) {
  const t = WALL_TONES[walls]
  const x1 = tx + w
  const y1 = ty + d
  const box = boxFaces(tx, ty, w, d, h)
  // A door and a window on the lit left face (the one along the far-y edge).
  const door = tilePoints([[tx + w * 0.2, y1], [tx + w * 0.38, y1]], h * 0.55) + ' ' + tilePoints([[tx + w * 0.38, y1], [tx + w * 0.2, y1]], 0)
  const win = tilePoints([[tx + w * 0.55, y1], [tx + w * 0.8, y1]], h * 0.7) + ' ' + tilePoints([[tx + w * 0.8, y1], [tx + w * 0.55, y1]], h * 0.4)
  const shutter = (a: number, b: number) => tilePoints([[tx + w * a, y1], [tx + w * b, y1]], h * 0.72) + ' ' + tilePoints([[tx + w * b, y1], [tx + w * a, y1]], h * 0.38)
  const panels = shutters ? (
    <g>
      <polygon points={shutter(0.47, 0.55)} fill={PAINT[shutters].left} stroke="var(--ink)" strokeWidth={0.75} />
      <polygon points={shutter(0.8, 0.88)} fill={PAINT[shutters].left} stroke="var(--ink)" strokeWidth={0.75} />
    </g>
  ) : null
  // A painted house wears a paper band low on both walls, so paint always comes with a pattern.
  const painted = walls === 'harbour' || walls === 'violet'
  const band = painted ? (
    <g>
      <polygon points={tilePoints([[tx, y1], [x1, y1]], h * 0.24) + ' ' + tilePoints([[x1, y1], [tx, y1]], h * 0.14)} fill="var(--paper)" />
      <polygon points={tilePoints([[x1, y1], [x1, ty]], h * 0.24) + ' ' + tilePoints([[x1, ty], [x1, y1]], h * 0.14)} fill="var(--spray)" />
    </g>
  ) : null

  if (roof === 'flat') {
    // A flat roof is concrete, even on a painted house.
    const roofTop = painted ? 'var(--paper)' : t.top
    return (
      <g>
        <polygon points={box.left} fill={t.left} />
        <polygon points={box.right} fill={t.right} />
        <polygon points={box.top} fill={roofTop} />
        {band}
        <polygon points={door} fill="var(--harbour-right)" />
        <polygon points={win} fill="var(--ink)" opacity={0.35} />
        {panels}
      </g>
    )
  }

  // A single-slope tin roof, high at the back (low y) and low at the front.
  const right = tilePoints([[x1, ty]], h + ROOF_RISE) + ' ' + tilePoints([[x1, y1]], h) + ' ' + tilePoints([[x1, y1], [x1, ty]], 0)
  const o = 0.06 // eave overhang in tiles
  const slope =
    tilePoints([[tx - o, ty - o], [x1 + o, ty - o]], h + ROOF_RISE) + ' ' + tilePoints([[x1 + o, y1 + o], [tx - o, y1 + o]], h - 1)
  const eave = tilePoints([[tx - o, y1 + o], [x1 + o, y1 + o]], h - 1) + ' ' + tilePoints([[x1 + o, y1 + o], [tx - o, y1 + o]], h - 4)
  const lines = [0.25, 0.5, 0.75].map((f) => {
    const a = tileToWorld(tx + w * f, ty, h + ROOF_RISE)
    const b = tileToWorld(tx + w * f, y1, h - 1)
    return { a, b }
  })
  return (
    <g>
      <polygon points={box.left} fill={t.left} />
      <polygon points={right} fill={t.right} />
      {band}
      <polygon points={door} fill={walls === 'harbour' ? 'var(--ink)' : 'var(--harbour-right)'} />
      <polygon points={win} fill="var(--ink)" opacity={0.35} />
      {panels}
      <polygon points={slope} fill="var(--steel-top)" />
      {lines.map(({ a, b }, i) => (
        <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="town-roof-line" />
      ))}
      <polygon points={eave} fill="var(--steel-left)" />
    </g>
  )
}

/** The water tower on the hill: four legs and a galvanized tank, unrusted. */
function WaterTower() {
  // Forward on the upper terrace, so the tank stands against the sky band in the first view.
  const base = tileToWorld(2.7, 1.8, HILL_TOP_Z)
  const legH = 44 // Game value: px
  const r = 24 // tank radius on screen, px
  const tankH = 30
  const ry = r * 0.5 // iso ellipse
  const legX = [-16, -6, 6, 16]
  const bottom = base.y - legH
  const top = bottom - tankH
  return (
    <g>
      {legX.map((dx, i) => (
        <line key={i} x1={base.x + dx * 1.2} y1={base.y + (i === 1 || i === 2 ? 6 : 0)} x2={base.x + dx * 0.8} y2={bottom} stroke="var(--steel-right)" strokeWidth={3} strokeLinecap="round" />
      ))}
      <path d={`M${base.x - 17} ${base.y - 18} L${base.x + 15} ${base.y - 36} M${base.x + 17} ${base.y - 18} L${base.x - 15} ${base.y - 36}`} stroke="var(--steel-right)" strokeWidth={2} />
      {/* Tank body: the left half catches the sun (mid), the right half is in shade (dark). */}
      <path d={`M${base.x - r} ${top} V${bottom} A${r} ${ry} 0 0 0 ${base.x} ${bottom + ry} V${top + ry} Z`} fill="var(--steel-left)" />
      <path d={`M${base.x} ${top + ry} V${bottom + ry} A${r} ${ry} 0 0 0 ${base.x + r} ${bottom} V${top} Z`} fill="var(--steel-right)" />
      <ellipse cx={base.x} cy={top} rx={r} ry={ry} fill="var(--steel-top)" />
      {/* A low conical lid. */}
      <path d={`M${base.x - r + 3} ${top} Q${base.x - 4} ${top - 14} ${base.x} ${top - 15} Q${base.x + 4} ${top - 14} ${base.x + r - 3} ${top} A${r - 3} ${ry - 2} 0 0 1 ${base.x - r + 3} ${top} Z`} fill="var(--galvanized)" />
      <path d={`M${base.x - r + 3} ${top} Q${base.x - 4} ${top - 14} ${base.x} ${top - 15} L${base.x} ${top + ry - 2} A${r - 3} ${ry - 2} 0 0 1 ${base.x - r + 3} ${top} Z`} fill="var(--steel-top)" />
    </g>
  )
}

/** The jetty at the end of the pipeline's shore: a concrete deck on posts, reaching out to sea. */
function Jetty() {
  const z = -2
  const deck = boxFaces(12, 5.1, 2.6, 0.5, 5, z)
  const posts = [12.6, 13.3, 14.0, 14.55].map((tx) => {
    const p = tileToWorld(tx, 5.6, z)
    return { x: p.x, y: p.y }
  })
  return (
    <g>
      {posts.map((p, i) => (
        <rect key={i} x={p.x - 3} y={p.y} width={6} height={14} fill="var(--steel-right)" />
      ))}
      <polygon points={deck.left} fill="var(--steel-left)" />
      <polygon points={deck.right} fill="var(--steel-right)" />
      <polygon points={deck.top} fill="var(--steel-top)" />
    </g>
  )
}

/** A low concrete breakwater closing the harbour basin from the headland. */
function Breakwater() {
  const b = boxFaces(-1, 13.6, 4.2, 0.45, 8, -10)
  return (
    <g>
      <polygon points={b.left} fill="var(--steel-left)" />
      <polygon points={b.right} fill="var(--steel-right)" />
      <polygon points={b.top} fill="var(--steel-top)" />
    </g>
  )
}

interface Palm {
  tx: number
  ty: number
  lean: number // px the crown leans right (negative: left)
  h: number
}

const PALMS: readonly Palm[] = [
  { tx: 4.2, ty: 9.1, lean: -10, h: 46 },
  { tx: 9.4, ty: 6.3, lean: 12, h: 44 },
  { tx: 0.3, ty: 8.6, lean: -8, h: 42 },
  { tx: 13.4, ty: 3.3, lean: 12, h: 40 },
  { tx: -2.2, ty: 8.6, lean: 6, h: 44 },
]

function PalmArt({ tx, ty, lean, h }: Palm) {
  const b = tileToWorld(tx, ty)
  const c = { x: b.x + lean, y: b.y - h }
  // Fronds: the ones towards the sun (upper left) are lighter than the shaded ones.
  const frond = (dx: number, dy: number) =>
    `M${c.x} ${c.y} Q${c.x + dx * 0.5} ${c.y + dy * 0.5 - 9} ${c.x + dx} ${c.y + dy} Q${c.x + dx * 0.45} ${c.y + dy * 0.5 - 1} ${c.x} ${c.y} Z`
  return (
    <g>
      <ellipse cx={b.x + 6} cy={b.y + 2} rx={14} ry={5} fill="var(--sand-left)" opacity={0.6} />
      <path d={`M${b.x} ${b.y} Q${b.x + lean * 0.1} ${b.y - h * 0.6} ${c.x} ${c.y}`} stroke="var(--sand-right)" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d={frond(24, 12)} fill="var(--steel-right)" />
      <path d={frond(6, 20)} fill="var(--steel-right)" />
      <path d={frond(-22, 14)} fill="var(--steel-left)" />
      <path d={frond(-20, -4)} fill="var(--steel-top)" />
      <path d={frond(20, -6)} fill="var(--steel-left)" />
    </g>
  )
}

interface Umbrella {
  tx: number
  ty: number
  paint: Paint
  /** A second paint for every other coloured wedge. */
  alt?: Paint
}

/** Market umbrellas over little stalls along the market street (Game values: clear of the five places). */
const UMBRELLAS: readonly Umbrella[] = [
  { tx: 3.75, ty: 6.45, paint: 'harbour', alt: 'violet' },
  { tx: 6.25, ty: 6.5, paint: 'violet' },
  { tx: 7.6, ty: 6.75, paint: 'violet', alt: 'harbour' },
]

/** Game value: how many wedges a canopy has (alternating paint and paper). */
const WEDGES = 8

function UmbrellaArt({ tx, ty, paint, alt = paint }: Umbrella) {
  const b = tileToWorld(tx, ty)
  const stall = boxFaces(tx - 0.12, ty - 0.08, 0.24, 0.16, 9)
  const apex = { x: b.x, y: b.y - 36 }
  const c = { x: b.x, y: b.y - 25 }
  const rim = (k: number) => {
    const a = (k / WEDGES) * Math.PI * 2
    return `${(c.x + 21 * Math.cos(a)).toFixed(1)},${(c.y + 8 * Math.sin(a)).toFixed(1)}`
  }
  // Back wedges (the far half of the rim) first and in shade, then the near half in the light.
  const wedges = Array.from({ length: WEDGES }, (_, k) => ({ k, far: Math.sin(((k + 0.5) / WEDGES) * Math.PI * 2) < 0 }))
  const fill = (k: number, far: boolean) => {
    if (k % 2) return far ? 'var(--spray)' : 'var(--paper)'
    const tone = PAINT[k % 4 ? alt : paint]
    return far ? tone.right : tone.left
  }
  return (
    <g>
      <ellipse cx={b.x + 4} cy={b.y + 1} rx={20} ry={7} fill="var(--sand-left)" opacity={0.5} />
      <polygon points={stall.left} fill="var(--sand-left)" />
      <polygon points={stall.right} fill="var(--sand-right)" />
      <polygon points={stall.top} fill="var(--sand-top)" />
      <line x1={b.x} y1={b.y - 6} x2={apex.x} y2={apex.y} stroke="var(--ink)" strokeWidth={1.5} />
      {[...wedges.filter((w) => w.far), ...wedges.filter((w) => !w.far)].map(({ k, far }) => (
        <polygon key={k} points={`${apex.x},${apex.y} ${rim(k)} ${rim(k + 1)}`} fill={fill(k, far)} stroke="var(--ink)" strokeWidth={0.6} strokeLinejoin="round" />
      ))}
    </g>
  )
}

// Painter's order: things further back (smaller tx + ty) are drawn first.
type Item = { depth: number; el: JSX.Element }

export function Decor(): JSX.Element {
  const items: Item[] = [
    ...HOUSES.map((h, i) => ({ depth: h.tx + h.w + h.ty + h.d, el: <HouseArt key={`h${i}`} {...h} /> })),
    ...PALMS.map((p, i) => ({ depth: p.tx + p.ty, el: <PalmArt key={`p${i}`} {...p} /> })),
    ...UMBRELLAS.map((u, i) => ({ depth: u.tx + u.ty, el: <UmbrellaArt key={`u${i}`} {...u} /> })),
  ].sort((a, b) => a.depth - b.depth)
  return (
    <g className="town-decor" aria-hidden="true">
      <WaterTower />
      <Jetty />
      <Breakwater />
      {items.map((it) => it.el)}
    </g>
  )
}
