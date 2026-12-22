// The world's geometry kit (A04): every static shape is a small primitive,
// transformed and coloured on the CPU, then merged per material into one
// mesh. A whole town of detailed buildings costs a handful of draw calls;
// colour lives in a vertex attribute, so there are no textures to ship.
//
// Pure construction: no renderer, no DOM. Tests can count what it builds.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** How a surface is lit: matte (most things), metal (steel and zinc), glass (windows), glow (lamps). */
export type Finish = 'matte' | 'metal' | 'glass' | 'glow'

const FINISHES: readonly Finish[] = ['matte', 'metal', 'glass', 'glow']

/** Shared unit primitives, built once and copied per use (so they are never mutated). */
const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cylLo: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  sphere: new THREE.SphereGeometry(0.5, 10, 7),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
} as const

const tmpColor = new THREE.Color()

/** A non-indexed copy with only position and normal, ready to colour and merge. */
export function prepare(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  return g
}

function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation): void {
  tmpColor.set(color)
  const n = g.getAttribute('position').count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = tmpColor.r
    arr[i * 3 + 1] = tmpColor.g
    arr[i * 3 + 2] = tmpColor.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
}

const m4 = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()
const v = new THREE.Vector3()
const s = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

/**
 * Collects coloured, transformed geometry into per-finish buckets. A Kit can
 * carry a local frame (origin and turn), so a building is written in its own
 * coordinates and placed anywhere.
 */
export class Kit {
  private buckets = new Map<Finish, THREE.BufferGeometry[]>()
  private frame = new THREE.Matrix4()
  private frames: THREE.Matrix4[] = []
  /** When set, primitives whose centre falls outside this disc are dropped (the landing's diorama cut). */
  clip: { x: number; z: number; r: number } | null = null

  /** Runs `draw` in a local frame: translated to (x, y, z) and turned by ry around y. */
  at(x: number, y: number, z: number, ry: number, draw: () => void): void {
    this.frames.push(this.frame.clone())
    const local = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
    this.frame = this.frame.clone().multiply(local)
    try {
      draw()
    } finally {
      this.frame = this.frames.pop()!
    }
  }

  /** The current local frame (for drawing into another kit in the same place). */
  currentFrame(): THREE.Matrix4 {
    return this.frame.clone()
  }

  /** Runs `draw` with an absolute frame. */
  withFrame(frame: THREE.Matrix4, draw: () => void): void {
    this.frames.push(this.frame)
    this.frame = frame.clone()
    try {
      draw()
    } finally {
      this.frame = this.frames.pop()!
    }
  }

  /** Adds any geometry (it is copied) with a colour and a local transform. */
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix: THREE.Matrix4, finish: Finish = 'matte'): void {
    const g = prepare(geo)
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.frame, matrix))
    if (this.clip) {
      g.computeBoundingSphere()
      const c = g.boundingSphere!.center
      if (Math.hypot(c.x - this.clip.x, c.z - this.clip.z) > this.clip.r - 1) {
        g.dispose()
        return
      }
    }
    paint(g, color)
    let list = this.buckets.get(finish)
    if (!list) this.buckets.set(finish, (list = []))
    list.push(g)
  }

  private place(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, finish: Finish, rx = 0, rz = 0): void {
    e.set(rx, ry, rz)
    q.setFromEuler(e)
    m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz))
    this.add(geo, color, m4, finish)
  }

  /** A box centred at (x, y, z). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, ry = 0, finish: Finish = 'matte'): void {
    this.place(UNIT.box, color, x, y, z, w, h, d, ry, finish)
  }

  /** A box resting on y (its base at y). */
  block(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, ry = 0, finish: Finish = 'matte'): void {
    this.box(x, y + h / 2, z, w, h, d, color, ry, finish)
  }

  /** A tilted box (for slabs, ramps and awnings). */
  slab(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, rx: number, ry: number, rz: number, finish: Finish = 'matte'): void {
    this.place(UNIT.box, color, x, y, z, w, h, d, ry, finish, rx, rz)
  }

  /** An upright cylinder resting on y. */
  cyl(x: number, y: number, z: number, r: number, h: number, color: THREE.ColorRepresentation, finish: Finish = 'matte', lo = false): void {
    this.place(lo ? UNIT.cylLo : UNIT.cyl, color, x, y + h / 2, z, r * 2, h, r * 2, 0, finish)
  }

  /** A cylinder lying along x (tanks, pipes, logs). */
  cylX(x: number, y: number, z: number, r: number, len: number, color: THREE.ColorRepresentation, ry = 0, finish: Finish = 'matte'): void {
    this.place(UNIT.cyl, color, x, y, z, r * 2, len, r * 2, ry, finish, 0, Math.PI / 2)
  }

  cone(x: number, y: number, z: number, r: number, h: number, color: THREE.ColorRepresentation, finish: Finish = 'matte'): void {
    this.place(UNIT.cone, color, x, y + h / 2, z, r * 2, h, r * 2, 0, finish)
  }

  sphere(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: THREE.ColorRepresentation, ry = 0, finish: Finish = 'matte'): void {
    this.place(UNIT.sphere, color, x, y, z, sx, sy, sz, ry, finish)
  }

  /** A faceted lump: rocks, bushes, tree canopies. */
  lump(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: THREE.ColorRepresentation, ry = 0, smooth = false): void {
    this.place(smooth ? UNIT.ico1 : UNIT.ico, color, x, y, z, sx, sy, sz, ry, 'matte', ry * 0.7, ry * 1.3)
  }

  /** A round member between two points: truss chords, cables, pipes, poles. */
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, color: THREE.ColorRepresentation, finish: Finish = 'matte'): void {
    const a = new THREE.Vector3(ax, ay, az)
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az)
    const len = dir.length()
    if (len < 1e-6) return
    q.setFromUnitVectors(UP, dir.clone().normalize())
    m4.compose(a.addScaledVector(dir, 0.5), q, s.set(r * 2, len, r * 2))
    this.add(UNIT.cylLo, color, m4, finish)
  }

  /** A square member between two points (timber, I-beams). */
  bar(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, color: THREE.ColorRepresentation, finish: Finish = 'matte'): void {
    const a = new THREE.Vector3(ax, ay, az)
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az)
    const len = dir.length()
    if (len < 1e-6) return
    q.setFromUnitVectors(UP, dir.clone().normalize())
    m4.compose(a.addScaledVector(dir, 0.5), q, s.set(w, len, w))
    this.add(UNIT.box, color, m4, finish)
  }

  /**
   * A gable roof (a triangular prism) over a w×d footprint with its ridge
   * along x, resting on y, with an overhang.
   */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, color: THREE.ColorRepresentation, ry = 0, overhang = 0.6, finish: Finish = 'matte'): void {
    const geo = prism(w + overhang * 2, d / 2 + overhang, h)
    e.set(0, ry, 0)
    q.setFromEuler(e)
    m4.compose(v.set(x, y, z), q, s.set(1, 1, 1))
    this.add(geo, color, m4, finish)
    geo.dispose()
  }

  /** A hipped roof (four slopes) over a w×d footprint, resting on y. */
  hip(x: number, y: number, z: number, w: number, d: number, h: number, color: THREE.ColorRepresentation, ry = 0, overhang = 0.6): void {
    const geo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1)
    geo.rotateY(Math.PI / 4)
    e.set(0, ry, 0)
    q.setFromEuler(e)
    m4.compose(v.set(x, y + h / 2, z), q, s.set(w + overhang * 2, h, d + overhang * 2))
    this.add(geo, color, m4)
    geo.dispose()
  }

  /** A single-slope (shed) roof, high edge at -z. */
  shed(x: number, y: number, z: number, w: number, d: number, rise: number, color: THREE.ColorRepresentation, ry = 0, finish: Finish = 'matte'): void {
    const len = Math.hypot(d, rise)
    const angle = Math.atan2(rise, d)
    e.set(angle, ry, 0, 'YXZ')
    q.setFromEuler(e)
    m4.compose(v.set(x, y + rise / 2, z), q, s.set(w, 0.35, len))
    this.add(UNIT.box, color, m4, finish)
    e.set(0, 0, 0, 'XYZ')
  }

  /** A row of windows on the face of a wall that looks toward +z, centred on x. */
  windows(x: number, y: number, z: number, count: number, spacing: number, w: number, h: number, color: THREE.ColorRepresentation, frame: THREE.ColorRepresentation | null = null): void {
    const x0 = x - ((count - 1) * spacing) / 2
    for (let i = 0; i < count; i++) {
      if (frame !== null) this.box(x0 + i * spacing, y, z - 0.02, w + 0.5, h + 0.5, 0.16, frame)
      this.box(x0 + i * spacing, y, z + 0.06, w, h, 0.14, color, 0, 'glass')
    }
  }

  /** Merges every bucket into one mesh per finish. */
  build(materials: Record<Finish, THREE.Material>, name: string): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = []
    for (const finish of FINISHES) {
      const list = this.buckets.get(finish)
      if (!list || list.length === 0) continue
      const merged = mergeGeometries(list, false)
      list.forEach((g) => g.dispose())
      if (!merged) continue
      merged.computeBoundingSphere()
      const mesh = new THREE.Mesh(merged, materials[finish])
      mesh.name = `${name}:${finish}`
      mesh.castShadow = finish !== 'glow'
      mesh.receiveShadow = true
      meshes.push(mesh)
    }
    this.buckets.clear()
    return meshes
  }

  /** Vertices collected so far (for budgets and tests). */
  vertexCount(): number {
    let n = 0
    for (const list of this.buckets.values()) for (const g of list) n += g.getAttribute('position').count
    return n
  }
}

/**
 * A triangular prism: ridge along x (length `len`), base half-width `hd` in z,
 * height `h`, base at y = 0. Hand-built (flat normals) to keep the bundle free
 * of three's shape/extrude/triangulation code.
 */
function prism(len: number, hd: number, h: number): THREE.BufferGeometry {
  const x0 = -len / 2
  const x1 = len / 2
  const A = [0, 0, -hd]
  const B = [0, 0, hd]
  const T = [0, h, 0]
  const at = (p: number[], x: number) => [x, p[1]!, p[2]!]
  const tris: number[][] = [
    // Gable ends.
    [...at(A, x0), ...at(B, x0), ...at(T, x0)],
    [...at(A, x1), ...at(T, x1), ...at(B, x1)],
    // Slopes.
    [...at(A, x0), ...at(T, x0), ...at(T, x1)], [...at(A, x0), ...at(T, x1), ...at(A, x1)],
    [...at(B, x0), ...at(B, x1), ...at(T, x1)], [...at(B, x0), ...at(T, x1), ...at(T, x0)],
    // Underside.
    [...at(A, x0), ...at(A, x1), ...at(B, x1)], [...at(A, x0), ...at(B, x1), ...at(B, x0)],
  ]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3))
  g.computeVertexNormals()
  return g
}

/** The four shared finishes, vertex-coloured. Flat shading gives the crisp, faceted look. */
export function createFinishes(): Record<Finish, THREE.MeshStandardMaterial> {
  return {
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6, flatShading: true }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.2 }),
    glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.0 }),
  }
}

/**
 * Builds a template geometry (for instancing) from a Kit. Returns a single
 * vertex-coloured geometry; the Kit is emptied.
 */
export function templateFrom(draw: (k: Kit) => void): THREE.BufferGeometry {
  const k = new Kit()
  draw(k)
  const meshes = k.build({ matte: DUMMY, metal: DUMMY, glass: DUMMY, glow: DUMMY }, 'template')
  const geos = meshes.map((m) => m.geometry)
  const merged = geos.length === 1 ? geos[0]! : mergeGeometries(geos, false)!
  if (geos.length > 1) geos.forEach((g) => g.dispose())
  return merged
}
const DUMMY = new THREE.MeshBasicMaterial()
