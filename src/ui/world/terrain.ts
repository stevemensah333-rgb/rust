// The coast's land and sea (A04): one height function drives the faceted
// terrain, the seabed colours that make shallow water read turquoise, the
// shoreline foam and the height every building and road sits on.
//
// The shape is an original, fictional stretch of a West African coast: a
// sheltered harbour bay, a lagoon mouth crossed by the coast road, a rocky
// headland with a lighthouse, and low green hills behind the town. Design
// values only; nothing here is a measurement.
import * as THREE from 'three'
import { COLORS } from './palette'

/** World extents (x east, z toward the sea). The town lives in roughly 0..300 × 0..190. */
export const BOUNDS = { minX: -140, maxX: 420, minZ: -150, maxZ: 340 } as const
export const SEA_LEVEL = 0

const gauss = (x: number, mu: number, w: number) => Math.exp(-(((x - mu) / w) ** 2))
const smooth = (a: number, b: number, x: number) => {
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
const LAGOON_TOP = 46
const lagoonHalfWidth = (z: number) => (9 + 9 * smooth(110, 175, z) + 7 * gauss(z, 74, 16)) * smooth(LAGOON_TOP, LAGOON_TOP + 22, z)

/** Distance (in x) from the lagoon channel, or Infinity above its head. */
function lagoonDist(x: number, z: number): number {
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
  if (ld < 14) h = THREE.MathUtils.lerp(SEA_LEVEL - 1.8, h, smooth(-3, 14, ld))
  return h
}

/** The height of the ground at (x, z), building pads included. */
export function heightAt(x: number, z: number): number {
  let h = landHeight(x, z)
  for (const pad of PADS) {
    const dist = Math.hypot(x - pad.x, z - pad.z)
    if (dist < pad.r * 1.6) h = THREE.MathUtils.lerp(pad.h, h, smooth(pad.r, pad.r * 1.6, dist))
  }
  return h
}

/** True where the surface is water (sea or lagoon). */
export function isWater(x: number, z: number): boolean {
  return heightAt(x, z) < SEA_LEVEL + 0.05
}

const cA = new THREE.Color()
const cB = new THREE.Color()

/** Ground colour: seabed shading, wet and dry sand, dry coastal grass, greener hills, bare earth. */
function groundColor(x: number, z: number, h: number, out: THREE.Color): THREE.Color {
  if (h < SEA_LEVEL - 0.2) {
    // Under water: pale sand in the shallows, sinking to deep blue-green.
    const depth = SEA_LEVEL - h
    return out.copy(cA.set(COLORS.seabedShallow)).lerp(cB.set(COLORS.seabedDeep), smooth(0.5, 7, depth))
  }
  const d = shoreZ(x) - z
  const ld = lagoonDist(x, z)
  if (d < 2.5 || ld < 1.5) return out.set(COLORS.sandWet)
  if (d < 15 && ld > 3) return out.copy(cA.set(COLORS.sand)).lerp(cB.set(COLORS.sandDry), smooth(4, 15, d))
  // Inland: a mosaic of dry grass, scrub and bare earth, greener up the hills.
  const n = 0.5 + 0.5 * Math.sin(x / 9.3 + Math.sin(z / 7.1)) * Math.cos(z / 11.7 - x / 23)
  out.set(COLORS.grassDry).lerp(cB.set(COLORS.grass), smooth(0.35, 0.8, n))
  out.lerp(cB.set(COLORS.grassLush), smooth(4, 16, h - 2))
  if (n < 0.18) out.lerp(cB.set(COLORS.earth), 0.55)
  // A sandy fringe along the lagoon banks.
  if (ld < 5) out.lerp(cB.set(COLORS.sand), 0.7)
  return out
}

/** Colours each face of a non-indexed geometry from its centroid (a clean faceted look). */
function colorFaces(geo: THREE.BufferGeometry): void {
  const p = geo.getAttribute('position') as THREE.BufferAttribute
  const colors = new Float32Array(p.count * 3)
  const c = new THREE.Color()
  for (let f = 0; f < p.count; f += 3) {
    const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3
    const cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3
    const cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3
    groundColor(cx, cz, cy, c)
    for (let k = 0; k < 3; k++) {
      colors[(f + k) * 3] = c.r
      colors[(f + k) * 3 + 1] = c.g
      colors[(f + k) * 3 + 2] = c.b
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

/** The terrain mesh geometry (non-indexed, vertex-coloured). */
export function terrainGeometry(segX = 140, segZ = 124): THREE.BufferGeometry {
  const w = BOUNDS.maxX - BOUNDS.minX
  const d = BOUNDS.maxZ - BOUNDS.minZ
  const plane = new THREE.PlaneGeometry(w, d, segX, segZ)
  plane.rotateX(-Math.PI / 2)
  plane.translate(BOUNDS.minX + w / 2, 0, BOUNDS.minZ + d / 2)
  const pos = plane.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)))
  const geo = plane.toNonIndexed()
  plane.dispose()
  geo.deleteAttribute('uv')
  geo.computeVertexNormals()
  colorFaces(geo)
  return geo
}

/** A circular cut of the coast, for the landing's diorama. */
export interface Clip {
  x: number
  z: number
  r: number
}

/** The depth the diorama's cut sides reach down to. */
export const DISC_BASE = -16

/**
 * The terrain cut to a disc, with a sided skirt: soil layers under land and a
 * cross-section of water over the seabed, like a museum model of the coast.
 */
export function discTerrainGeometry(clip: Clip, rings = 56, segs = 168): { top: THREE.BufferGeometry; skirt: THREE.BufferGeometry } {
  const positions: number[] = []
  const pt = (ring: number, seg: number): [number, number, number] => {
    const r = (clip.r * ring) / rings
    const a = (seg / segs) * Math.PI * 2
    const x = clip.x + Math.cos(a) * r
    const z = clip.z + Math.sin(a) * r
    return [x, heightAt(x, z), z]
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let seg = 0; seg < segs; seg++) {
      const a = pt(ring, seg)
      const b = pt(ring + 1, seg)
      const c = pt(ring + 1, seg + 1)
      const d = pt(ring, seg + 1)
      if (ring > 0) positions.push(...a, ...d, ...b)
      positions.push(...d, ...c, ...b)
    }
  }
  const top = new THREE.BufferGeometry()
  top.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  top.computeVertexNormals()
  colorFaces(top)

  // The skirt: one quad per edge segment, split at the ground line.
  const wall: number[] = []
  const cols: number[] = []
  const soil = [new THREE.Color('#8b7a61'), new THREE.Color('#a38f70'), new THREE.Color('#6f6352')]
  const sea = new THREE.Color(COLORS.water).multiplyScalar(0.72)
  const seaDeep = new THREE.Color(COLORS.seabedDeep).multiplyScalar(0.8)
  const push = (x0: number, z0: number, x1: number, z1: number, y0a: number, y1a: number, y0b: number, y1b: number, ca: THREE.Color, cb: THREE.Color) => {
    // A vertical band from (y0a..y1a at point 0) to (y0b..y1b at point 1), coloured bottom→top.
    wall.push(x0, y0a, z0, x1, y0b, z1, x1, y1b, z1, x0, y0a, z0, x1, y1b, z1, x0, y1a, z0)
    for (const c of [ca, ca, cb, ca, cb, cb]) cols.push(c.r, c.g, c.b)
  }
  for (let seg = 0; seg < segs; seg++) {
    const [x0, h0, z0] = pt(rings, seg)
    const [x1, h1, z1] = pt(rings, seg + 1)
    // Soil strata from the base up to the ground.
    const g0 = h0
    const g1 = h1
    const mid0 = DISC_BASE + (g0 - DISC_BASE) * 0.55
    const mid1 = DISC_BASE + (g1 - DISC_BASE) * 0.55
    push(x0, z0, x1, z1, DISC_BASE, mid0, DISC_BASE, mid1, soil[2]!, soil[0]!)
    push(x0, z0, x1, z1, mid0, g0, mid1, g1, soil[0]!, soil[1]!)
    // Water above the seabed, up to sea level.
    if (h0 < SEA_LEVEL || h1 < SEA_LEVEL) {
      push(x0, z0, x1, z1, Math.min(h0, SEA_LEVEL), SEA_LEVEL, Math.min(h1, SEA_LEVEL), SEA_LEVEL, seaDeep, sea)
    }
  }
  const skirt = new THREE.BufferGeometry()
  skirt.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3))
  skirt.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  skirt.computeVertexNormals()
  return { top, skirt }
}

/** Rounds a path's corners (two passes of Chaikin's corner cutting), keeping its ends. */
function smoothPath(points: readonly [number, number][]): [number, number][] {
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

/** Evenly spaced points along a polyline, about `step` apart. */
function resample(points: readonly [number, number][], step: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [new THREE.Vector3(points[0]![0], 0, points[0]![1])]
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i]!
    const [bx, bz] = points[i + 1]!
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    for (let j = 1; j <= n; j++) out.push(new THREE.Vector3(ax + ((bx - ax) * j) / n, 0, az + ((bz - az) * j) / n))
  }
  return out
}

/**
 * A flat ribbon that follows the ground along a path (roads, tracks,
 * foam). Each point is [x, z]; `lift` raises it just above the ground.
 */
export function ribbonGeometry(points: readonly [number, number][], width: number, lift: number, follow = true, samples = 6, heightFn?: (x: number, z: number) => number | null): THREE.BufferGeometry {
  const pts = resample(smoothPath(points), samples)
  const positions: number[] = []
  const left = (i: number) => {
    const a = pts[Math.max(0, i - 1)]!
    const b = pts[Math.min(pts.length - 1, i + 1)]!
    const t = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize()
    return new THREE.Vector2(-t.y, t.x)
  }
  const y = (x: number, z: number) => (heightFn?.(x, z) ?? (follow ? Math.max(heightAt(x, z), SEA_LEVEL) : SEA_LEVEL)) + lift
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!
    const p1 = pts[i + 1]!
    const n0 = left(i).multiplyScalar(width / 2)
    const n1 = left(i + 1).multiplyScalar(width / 2)
    const a = [p0.x + n0.x, p0.z + n0.y]
    const b = [p0.x - n0.x, p0.z - n0.y]
    const c = [p1.x + n1.x, p1.z + n1.y]
    const d = [p1.x - n1.x, p1.z - n1.y]
    const ya = y(a[0]!, a[1]!)
    const yb = y(b[0]!, b[1]!)
    const yc = y(c[0]!, c[1]!)
    const yd = y(d[0]!, d[1]!)
    positions.push(a[0]!, ya, a[1]!, b[0]!, yb, b[1]!, c[0]!, yc, c[1]!)
    positions.push(b[0]!, yb, b[1]!, d[0]!, yd, d[1]!, c[0]!, yc, c[1]!)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  // Ribbons are seen from above; make sure they face up.
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute
  for (let i = 0; i < nrm.count; i++) if (nrm.getY(i) < 0) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i))
  return geo
}

/** The shoreline as a list of points (for foam and the beach edge). */
export function shorePoints(x0: number, x1: number, step = 6, offset = 0): [number, number][] {
  const pts: [number, number][] = []
  for (let x = x0; x <= x1; x += step) {
    // Skip across the lagoon mouth so foam does not run up the channel.
    pts.push([x, shoreZ(x) + offset])
  }
  return pts
}
