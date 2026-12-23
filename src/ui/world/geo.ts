// The coast's geography (A04/A05): the one source of truth for where the
// land, water, roads, buildings and plants are. Plain TypeScript with no
// Three.js or DOM, so the 3D world (world.ts) and the illustrated 2D map
// (src/ui/townmap) draw exactly the same town, and the town hub's pins stand
// on the same six places in both.
//
// The shape is an original, fictional stretch of a West African coast: a
// sheltered harbour bay, a lagoon mouth crossed by the coast road, a rocky
// headland with a lighthouse, and low green hills behind the town. Design
// values only; nothing here is a measurement.
import { investigations, type InvestigationLocationId } from '../../content/investigations'
import { COLORS as C } from './palette'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** World extents (x east, z toward the sea). The town lives in roughly 0..300 × 0..190. */
export const BOUNDS = { minX: -140, maxX: 420, minZ: -150, maxZ: 340 } as const
export const SEA_LEVEL = 0

export const gauss = (x: number, mu: number, w: number) => Math.exp(-(((x - mu) / w) ** 2))
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The shoreline: the z where land meets the sea, for a given x. */
export function shoreZ(x: number): number {
  return 168 + 9 * Math.sin((x + 30) / 52) - 20 * gauss(x, 82, 46) + 30 * gauss(x, 300, 34) - 6 * gauss(x, -40, 40)
}

/** The lagoon channel: a gentle curve from inland down to its mouth on the sea. */
export function lagoonX(z: number): number {
  return 150 + 10 * Math.sin(z / 34) - 0.05 * (z - 120)
}
export const LAGOON_TOP = 46
export const lagoonHalfWidth = (z: number) => (9 + 9 * smooth(110, 175, z) + 7 * gauss(z, 74, 16)) * smooth(LAGOON_TOP, LAGOON_TOP + 22, z)

/** Distance (in x) from the lagoon channel, or Infinity above its head. */
export function lagoonDist(x: number, z: number): number {
  if (z < LAGOON_TOP) return Infinity
  return Math.abs(x - lagoonX(z)) - lagoonHalfWidth(z)
}

/** Low, smooth bumps (deterministic): no random seed, the same coast every time. */
function bumps(x: number, z: number): number {
  return 1.6 * Math.sin(x / 37 + 1.3) * Math.sin(z / 29 - 0.4) + 0.9 * Math.sin(x / 13.7) * Math.sin(z / 17.3 + 2)
}

/** Flat building pads: each place sits level, blended into the land around it. */
const PADS: { x: number; z: number; r: number; h: number }[] = []
export function addPad(x: number, z: number, r: number): number {
  const found = PADS.find((p) => p.x === x && p.z === z)
  if (found) return found.h
  const h = landHeight(x, z)
  PADS.push({ x, z, r, h })
  return h
}
export function clearPads(): void {
  PADS.length = 0
}

/** Ground height before building pads. */
function landHeight(x: number, z: number): number {
  const d = shoreZ(x) - z // > 0 inland
  if (d < 0) {
    // Seabed: shelving gently, deeper off the headland.
    return SEA_LEVEL - 0.6 - Math.min(-d * 0.11, 9) - 2 * gauss(x, 300, 40) * smooth(0, 30, -d)
  }
  const beach = 0.35 + 1.5 * smooth(0, 16, d)
  // The town shelf is gentle; hills rise behind it (small z) and on the headland.
  const townCalm = 0.35 + 0.65 * (1 - gauss(z, 105, 70) * gauss(x, 140, 150))
  // Hills behind the town: a main ridge with spurs and saddles, and the headland's knoll.
  const ridge = 30 * smooth(60, -70, z) * (0.75 + 0.25 * Math.sin(x / 47 + 0.8) + 0.12 * Math.sin(x / 19))
  const hills = ridge + 7 * smooth(45, -10, z) * Math.max(0, Math.sin(x / 31 - 1.1)) + 12 * gauss(x, 300, 30) * smooth(40, 150, z) * smooth(0, 30, d)
  let h = beach + (d > 16 ? bumps(x, z) * townCalm * smooth(16, 40, d) : 0) + hills * smooth(8, 50, d)
  // Lagoon: carve a channel and soften its banks.
  const ld = lagoonDist(x, z)
  // The channel fades out toward its head, so it ends as a gentle creek, not a cliff.
  if (ld < 14) h = lerp(SEA_LEVEL - 1.8, h, smooth(-3, 14, ld))
  return h
}

/** The height of the ground at (x, z), building pads included. */
export function heightAt(x: number, z: number): number {
  let h = landHeight(x, z)
  for (const pad of PADS) {
    const dist = Math.hypot(x - pad.x, z - pad.z)
    if (dist < pad.r * 1.6) h = lerp(pad.h, h, smooth(pad.r, pad.r * 1.6, dist))
  }
  return h
}

/** True where the surface is water (sea or lagoon). */
export function isWater(x: number, z: number): boolean {
  return heightAt(x, z) < SEA_LEVEL + 0.05
}


/** Where each place stands. Coordinates are design values, coordinated with A05's hotspots. */
export const SITES = {
  shipyard: { x: 22, z: 146, r: 26 },
  harbour: { x: 76, z: 138, r: 16 },
  market: { x: 100, z: 88, r: 26 },
  'materials-workshop': { x: 30, z: 80, r: 22 },
  'restoration-studio': { x: 208, z: 86, r: 18 },
  'plating-facility': { x: 262, z: 72, r: 24 },
} as const satisfies Record<InvestigationLocationId, { x: number; z: number; r: number }>

/** The coast road (east–west) and where it crosses the lagoon. */
export const ROAD_Z = 118
export const BRIDGE = { x: lagoonX(ROAD_Z), z: ROAD_Z, span: 46 } as const
export const PIER = { x: 92, z0: shoreZ(92) - 10, z1: 214 } as const
export const JETTY = { x: 244, z0: 150, z1: 206 } as const
export const LIGHTHOUSE = { x: 306, z: 184 } as const


/**
 * Where each official location's pin stands (x, z), in both the 3D world and
 * the illustrated map. The harbour's pin is on The Rusting Pier itself.
 */
export const LOCATION_ANCHORS: Record<InvestigationLocationId, { x: number; z: number }> = {
  harbour: { x: PIER.x, z: (PIER.z0 + PIER.z1) / 2 + 10 },
  'materials-workshop': { x: SITES['materials-workshop'].x, z: SITES['materials-workshop'].z },
  shipyard: { x: SITES.shipyard.x, z: SITES.shipyard.z + 5 },
  market: { x: SITES.market.x, z: SITES.market.z - 2 },
  'restoration-studio': { x: SITES['restoration-studio'].x, z: SITES['restoration-studio'].z },
  'plating-facility': { x: SITES['plating-facility'].x, z: SITES['plating-facility'].z },
}

/** How a shophouse looks (see places.ts `shophouse`). */
export interface HouseStyle {
  w?: number
  d?: number
  floors?: 1 | 2
  wall?: string
  roof?: string
  shutter?: string
  hip?: boolean
  tank?: boolean
  veranda?: boolean
}

/** Houses along the streets: a varied but coherent mix, all clear of the six places. */
export const HOUSES: { x: number; z: number; ry: number; o: HouseStyle }[] = [
  // Coast road, west of the market
  { x: 52, z: 102, ry: 0, o: { floors: 2, wall: C.whitewash, shutter: C.shutterBlue } },
  { x: 68, z: 103, ry: 0.02, o: { floors: 1, wall: C.paleBlue, roof: C.roofBlue } },
  { x: 124, z: 101, ry: -0.03, o: { floors: 2, wall: C.paleYellow, shutter: C.shutterGreen, hip: true } },
  // Coast road, south side (facing north toward the road)
  { x: 58, z: 132, ry: Math.PI, o: { floors: 1, wall: C.mint, roof: C.roofGreen } },
  { x: 116, z: 133, ry: Math.PI, o: { floors: 2, wall: C.whitewash, shutter: C.shutterGreen } },
  // East of the lagoon along the road
  { x: 180, z: 102, ry: 0, o: { floors: 2, wall: C.mint, shutter: C.shutterBlue, hip: true } },
  { x: 196, z: 103, ry: 0.03, o: { floors: 1, wall: C.whitewash } },
  { x: 180, z: 132, ry: Math.PI, o: { floors: 1, wall: C.paleBlue, roof: C.roofSlate } },
  { x: 198, z: 134, ry: Math.PI - 0.04, o: { floors: 2, wall: C.cream, shutter: C.shutterGreen } },
  { x: 214, z: 132, ry: Math.PI, o: { floors: 1, wall: C.lilac, roof: C.roofBlue, tank: false } },
  // West end
  { x: 2, z: 103, ry: 0.06, o: { floors: 1, wall: C.cream, roof: C.roofGreen } },
  { x: -14, z: 104, ry: 0.1, o: { floors: 2, wall: C.paleBlue, shutter: C.shutterBlue, hip: true } },
  // Up the hill streets
  { x: 72, z: 62, ry: 0.2, o: { floors: 1, wall: C.whitewash, roof: C.zinc } },
  { x: 132, z: 60, ry: -0.15, o: { floors: 2, wall: C.mint, hip: true } },
  { x: 184, z: 62, ry: 0.1, o: { floors: 1, wall: C.paleYellow } },
  { x: 230, z: 110, ry: -0.2, o: { floors: 1, wall: C.whitewash, roof: C.roofSlate } },
]
export const COMPOUNDS: [number, number, number, string][] = [
  [58, 40, 0.3, C.cream], [96, 34, -0.1, C.whitewash], [126, 30, 0.2, C.paleYellow], [196, 40, -0.25, C.mint],
  [8, 56, 0.15, C.whitewash], [226, 40, 0.1, C.cream], [40, 30, -0.3, C.paleBlue],
]


/** Registers every flat building pad before any height is read (so the terrain and buildings agree). */
export function registerPads(): void {
  for (const [id, s] of Object.entries(SITES)) if (id !== 'shipyard') addPad(s.x, s.z, s.r)
  addPad(SITES.shipyard.x, SITES.shipyard.z - 6, SITES.shipyard.r)
  addPad(LIGHTHOUSE.x, LIGHTHOUSE.z, 8)
}


/** Rounds a path's corners (two passes of Chaikin's corner cutting), keeping its ends. */
export function smoothPath(points: readonly [number, number][]): [number, number][] {
  let p = points.map(([x, z]) => [x, z] as [number, number])
  for (let pass = 0; pass < 2 && p.length > 2; pass++) {
    const out: [number, number][] = [p[0]!]
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i]!
      const [bx, bz] = p[i + 1]!
      out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75])
    }
    out.push(p[p.length - 1]!)
    p = out
  }
  return p
}


export type Path = { points: [number, number][]; width: number; color: string; edge?: string }

export function roadPaths(): Path[] {
  const west = BRIDGE.x - BRIDGE.span / 2
  const east = BRIDGE.x + BRIDGE.span / 2
  const asphalt = { width: 9, color: C.asphalt, edge: C.kerb }
  const lane = { width: 6, color: C.asphalt, edge: C.kerb }
  const dirt = { width: 5, color: C.dirt }
  return [
    // The coast road, in two halves either side of the lagoon bridge.
    { points: [[BOUNDS.minX, ROAD_Z + 4], [-60, ROAD_Z + 2], [0, ROAD_Z], [west + 2, ROAD_Z]], ...asphalt },
    { points: [[east - 2, ROAD_Z], [230, ROAD_Z], [290, ROAD_Z - 6], [350, ROAD_Z - 18], [BOUNDS.maxX, ROAD_Z - 26]], ...asphalt },
    // Side streets to each place.
    { points: [[SITES.shipyard.x + 10, ROAD_Z], [SITES.shipyard.x + 10, 132]], ...lane },
    { points: [[86, ROAD_Z], [88, 136], [PIER.x, PIER.z0 + 1]], ...lane },
    { points: [[SITES.market.x, ROAD_Z], [SITES.market.x, 106]], ...lane },
    { points: [[SITES['materials-workshop'].x + 4, ROAD_Z], [SITES['materials-workshop'].x + 4, 94]], ...lane },
    { points: [[SITES['restoration-studio'].x, ROAD_Z], [SITES['restoration-studio'].x - 2, 100]], ...lane },
    { points: [[SITES['plating-facility'].x - 4, ROAD_Z - 5], [SITES['plating-facility'].x - 6, 92]], ...lane },
    // Dirt tracks up into the hills and out to the lighthouse.
    { points: [[60, ROAD_Z], [62, 84], [74, 62], [96, 44], [114, 54]], ...dirt },
    { points: [[186, ROAD_Z], [188, 82], [184, 62], [198, 42]], ...dirt },
    { points: [[290, ROAD_Z - 6], [300, 140], [306, 172]], ...dirt },
    { points: [[22, ROAD_Z], [14, 84], [8, 60]], ...dirt },
  ]
}


// ---- The expedition route (V3.2) ---------------------------------------------

/** The six stops in official order (stop 1 → 6), from the investigation registry. */
export const ROUTE_STOPS: readonly InvestigationLocationId[] = [...investigations].sort((a, b) => a.number - b.number).map((i) => i.locationId)

/** How far (world units) the route keeps to the right of a street's centre, so a way out and back never overlap. */
const ROUTE_LANE = 1.8

/**
 * The street points between one stop and the next, along the existing roads
 * and side streets (roadPaths), before the lane offset. Design values only.
 */
function legStreets(): [number, number][][] {
  const mw = SITES['materials-workshop']
  const rs = SITES['restoration-studio']
  const pf = SITES['plating-facility']
  const yard = SITES.shipyard.x + 10
  return [
    // 1 → 2: off the Rusting Pier, up the harbour lane, west along the coast road, up to the workshop.
    [[PIER.x, PIER.z0 + 1], [88, 136], [86, ROAD_Z], [mw.x + 4, ROAD_Z], [mw.x + 4, 94]],
    // 2 → 3: down to the coast road and into the shipyard.
    [[mw.x + 4, 94], [mw.x + 4, ROAD_Z], [yard, ROAD_Z], [yard, 132]],
    // 3 → 4: out of the shipyard, east along the road, up the market street.
    [[yard, 132], [yard, ROAD_Z], [SITES.market.x, ROAD_Z], [SITES.market.x, 106]],
    // 4 → 5: back to the road, over the lagoon bridge, up to the studio.
    [[SITES.market.x, 106], [SITES.market.x, ROAD_Z], [rs.x, ROAD_Z], [rs.x - 2, 100]],
    // 5 → 6: down to the road, east, and up the plating facility's street.
    [[rs.x - 2, 100], [rs.x, ROAD_Z], [230, ROAD_Z], [pf.x - 4, ROAD_Z - 5], [pf.x - 6, 92]],
  ]
}

/** Moves a polyline's inner points `d` to the right of the direction of travel (x east, z toward the sea). */
function keepRight(points: readonly [number, number][], d: number): [number, number][] {
  return points.map(([x, z], i) => {
    if (i === 0 || i === points.length - 1) return [x, z]
    const [ax, az] = points[i - 1]!
    const [bx, bz] = points[i + 1]!
    const n = (dx: number, dz: number) => {
      const l = Math.hypot(dx, dz) || 1
      // Right of travel in this frame (z grows toward the viewer's bottom): (-dz, dx).
      return [-dz / l, dx / l] as const
    }
    const [n1x, n1z] = n(x - ax, z - az)
    const [n2x, n2z] = n(bx - x, bz - z)
    let mx = n1x + n2x
    let mz = n1z + n2z
    const ml = Math.hypot(mx, mz)
    if (ml < 1e-6) return [x + n1x * d, z + n1z * d]
    mx /= ml
    mz /= ml
    // Mitre: keep the offset distance from both streets at a corner (capped for sharp turns).
    const k = Math.min(2, 1 / Math.max(0.5, mx * n1x + mz * n1z))
    return [x + mx * d * k, z + mz * d * k]
  })
}

/** One leg of the route: from one stop's anchor to the next, along the streets. */
export interface RouteLeg {
  from: InvestigationLocationId
  to: InvestigationLocationId
  /** [x, z] points; the first is `from`'s anchor and the last is `to`'s. */
  points: [number, number][]
}

/** The five legs between the six stops, in official order. */
export function routeLegs(): RouteLeg[] {
  const streets = legStreets()
  return ROUTE_STOPS.slice(1).map((to, i) => {
    const from = ROUTE_STOPS[i]!
    const a = LOCATION_ANCHORS[from]
    const b = LOCATION_ANCHORS[to]
    return { from, to, points: keepRight([[a.x, a.z], ...streets[i]!, [b.x, b.z]], ROUTE_LANE) }
  })
}

/**
 * The expedition route: one ordered polyline through the six stops' anchors
 * in official order, following the town's roads. Both the 3D town and the
 * illustrated map draw it from here, one leg per pair of stops.
 */
export const EXPEDITION_ROUTE: readonly [number, number][] = routeLegs().flatMap((leg, i) => (i === 0 ? leg.points : leg.points.slice(1)))


/** Deterministic hash in [0, 1): the same coast every time, no random seed. */
export function hash(i: number, j: number, k = 0): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
  return s - Math.floor(s)
}


/** Areas kept clear of vegetation: building pads, roads and the town's houses. */
export function busyZones(): (x: number, z: number) => boolean {
  const discs: [number, number, number][] = Object.values(SITES).map((s) => [s.x, s.z, s.r * 1.25])
  discs.push([SITES.shipyard.x, SITES.shipyard.z + 24, 16], [306, 184, 14])
  // Houses and compounds sit along the road and up the hill (see places.ts).
  for (let x = -24; x <= 236; x += 8) {
    discs.push([x, 102, 9], [x, 133, 9])
  }
  for (const [x, z] of [[58, 40], [96, 34], [126, 30], [196, 40], [8, 56], [226, 40], [40, 30], [72, 62], [132, 60], [184, 62], [230, 110], [116, 50]] as const) discs.push([x, z, 12])
  const lines = roadPaths()
  return (x, z) => {
    for (const [cx, cz, r] of discs) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true
    for (const p of lines) {
      for (let i = 0; i < p.points.length - 1; i++) {
        const [ax, az] = p.points[i]!
        const [bx, bz] = p.points[i + 1]!
        const dx = bx - ax
        const dz = bz - az
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        if (Math.hypot(x - (ax + t * dx), z - (az + t * dz)) < p.width / 2 + 4) return true
      }
    }
    return false
  }
}

/** A plant in the world: the 3D view instances it, the illustrated map draws it. */
export interface PlantSpot {
  kind: 'palm' | 'tree' | 'shrub'
  x: number
  z: number
  s: number
  ry: number
  lean: number
}

/**
 * Where plants grow: deterministic, scattered by simple rules on land and kept
 * off roads, pads and buildings. Palms line the beach, groves dot the hills.
 */
export function vegetationSpots(clip?: { x: number; z: number; r: number }, lite = false): PlantSpot[] {
  const out: PlantSpot[] = []
  const busy = busyZones()
  const step = lite ? 11 : 8
  const place = (kind: PlantSpot['kind'], x: number, z: number, s: number, ry: number, lean = 0) => out.push({ kind, x, z, s, ry, lean })
  const x0 = clip ? clip.x - clip.r : BOUNDS.minX + 4
  const x1 = clip ? clip.x + clip.r : BOUNDS.maxX - 4
  const z0 = clip ? clip.z - clip.r : BOUNDS.minZ + 4
  const z1 = clip ? clip.z + clip.r : BOUNDS.maxZ - 4
  for (let gx = x0; gx <= x1; gx += step) {
    for (let gz = z0; gz <= z1; gz += step) {
      const i = Math.round(gx)
      const j = Math.round(gz)
      const x = gx + (hash(i, j, 1) - 0.5) * step * 0.9
      const z = gz + (hash(i, j, 2) - 0.5) * step * 0.9
      if (clip && Math.hypot(x - clip.x, z - clip.z) > clip.r - 6) continue
      const h = heightAt(x, z)
      if (h < SEA_LEVEL + 0.5) continue
      if (busy(x, z)) continue
      const d = shoreZ(x) - z
      const ld = Math.abs(x - lagoonX(z))
      const r = hash(i, j, 3)
      const ry = hash(i, j, 4) * Math.PI * 2
      // Groves, not carpets: a slow 'grove' field clusters trees and leaves open grass between.
      const grove = 0.5 + 0.5 * Math.sin(x / 23 + Math.sin(z / 17) * 1.7) * Math.cos(z / 29 - x / 61)
      if (d > 3 && d < 30 && r < 0.42) place('palm', x, z, 0.85 + hash(i, j, 5) * 0.45, ry, (hash(i, j, 6) - 0.5) * 0.35)
      else if (ld < 26 && z > 20 && r < 0.5) place(r < 0.3 ? 'shrub' : 'tree', x, z, 0.75 + hash(i, j, 5) * 0.5, ry)
      else if (z < 60 && r < 0.05 + 0.4 * grove) place(r < 0.03 + 0.24 * grove ? 'tree' : r < 0.5 ? 'shrub' : 'palm', x, z, 0.85 + hash(i, j, 5) * 0.65, ry, (hash(i, j, 6) - 0.5) * 0.15)
      else if (d >= 30 && r < 0.18) place(r < 0.09 ? 'palm' : r < 0.13 ? 'tree' : 'shrub', x, z, 0.8 + hash(i, j, 5) * 0.4, ry, (hash(i, j, 6) - 0.5) * 0.2)
    }
  }
  return out
}

/** Ground height, never below the sea surface (for pinning things to what you see). */
export const groundAt = (x: number, z: number) => Math.max(heightAt(x, z), SEA_LEVEL)
