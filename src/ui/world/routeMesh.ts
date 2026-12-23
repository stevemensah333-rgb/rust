// The expedition route in the 3D town (V3.2): one light ribbon mesh per leg
// between two stops, drawn from the shared route in geo.ts (the illustrated
// map draws the same legs). It is not merged into the coast world, so a
// change of progress only swaps each leg's material and its prebuilt shape:
// a walked leg (into a completed stop) is a solid zinc-teal line (the colour
// of completed pins), a leg ahead
// is a dashed charcoal line. Shape, not colour alone, tells them apart.
//
// Cost: five meshes and two shared materials, no textures, no animation.
// Pure construction (no renderer, no DOM), like world.ts.
import * as THREE from 'three'
import { PIER, routeLegs, smoothPath } from './geo'
import { ribbonGeometry } from './terrain'
import { roadHeight } from './world'

/** The pier deck's top (places.ts: deck at y 2.6, 0.6 thick). */
const PIER_DECK_TOP = 2.6 + 0.6
/** Design values (world units): line widths, dash pattern and how far above the road the line sits. */
const WALKED_WIDTH = 2.4
const AHEAD_WIDTH = 1.9
const DASH = 3
const GAP = 2.6
const LIFT = 0.34
/**
 * Zinc protection teal, as on completed pins (tokens.css --zinc-spark), and
 * charcoal ink (--ink) for the dashes ahead, which read on the pale ground,
 * sand and plazas. Never crimson in the world: it collapses onto rust in
 * deuteranopia.
 */
const WALKED_COLOR = '#3fe0c5'
const AHEAD_COLOR = '#202326'

/** Height under the route: the pier deck, the bridge ramp, or (null) the ground. */
function routeHeight(x: number, z: number): number | null {
  if (Math.abs(x - PIER.x) <= 4.5 && z >= PIER.z0 && z <= PIER.z1) return PIER_DECK_TOP
  return roadHeight(x, z)
}

/** Splits a polyline into dashes `dash` long with `gap` between them. */
export function dashPieces(points: readonly [number, number][], dash = DASH, gap = GAP): [number, number][][] {
  const p = smoothPath(points)
  const out: [number, number][][] = []
  let on = true
  let left = dash
  let cur: [number, number][] = [p[0]!]
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i]!
    const [bx, bz] = p[i + 1]!
    const len = Math.hypot(bx - ax, bz - az)
    let t = 0
    while (len - t > left) {
      t += left
      const q: [number, number] = [ax + ((bx - ax) * t) / len, az + ((bz - az) * t) / len]
      if (on) {
        cur.push(q)
        out.push(cur)
        cur = []
      } else {
        cur = [q]
      }
      on = !on
      left = on ? dash : gap
    }
    left -= len - t
    if (on) cur.push([bx, bz])
  }
  if (on && cur.length > 1) out.push(cur)
  return out
}

/** Merges ribbons (position and normal only) into one geometry. */
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0
  for (const g of list) count += g.getAttribute('position').count
  const pos = new Float32Array(count * 3)
  const nrm = new Float32Array(count * 3)
  let o = 0
  for (const g of list) {
    pos.set(g.getAttribute('position').array as Float32Array, o * 3)
    nrm.set(g.getAttribute('normal').array as Float32Array, o * 3)
    o += g.getAttribute('position').count
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  return out
}

export interface ExpeditionRoute {
  group: THREE.Group
  /** One flag per leg (stop 1→2 … 5→6): true = walked (solid), false = ahead (dashed). */
  setWalked: (walked: readonly boolean[]) => void
  /** Draw calls and GPU resources the route adds. */
  stats: { meshes: number; geometries: number; materials: number }
  dispose: () => void
}

export function buildExpeditionRoute(): ExpeditionRoute {
  const group = new THREE.Group()
  group.name = 'expedition-route'
  const material = (color: string) =>
    // Double-sided: ribbonGeometry winds its faces downward (normals are flipped up for
    // lighting only), so a front-side material would be culled when seen from above.
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  const walkedMat = material(WALKED_COLOR)
  const aheadMat = material(AHEAD_COLOR)
  const legs = routeLegs().map((leg) => {
    const solid = ribbonGeometry(leg.points, WALKED_WIDTH, LIFT, true, 2, routeHeight)
    const dashed = merge(dashPieces(leg.points).map((d) => ribbonGeometry(d, AHEAD_WIDTH, LIFT, true, 1.5, routeHeight)))
    const mesh = new THREE.Mesh(dashed, aheadMat)
    mesh.name = `route-${leg.from}-${leg.to}`
    mesh.renderOrder = 4
    group.add(mesh)
    return { mesh, solid, dashed }
  })
  return {
    group,
    setWalked: (walked) => {
      legs.forEach((leg, i) => {
        const w = walked[i] === true
        leg.mesh.geometry = w ? leg.solid : leg.dashed
        leg.mesh.material = w ? walkedMat : aheadMat
      })
    },
    stats: { meshes: legs.length, geometries: legs.length, materials: 2 },
    dispose: () => {
      for (const leg of legs) {
        leg.solid.dispose()
        leg.dashed.dispose()
      }
      walkedMat.dispose()
      aheadMat.dispose()
    },
  }
}
