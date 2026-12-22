// The coast world (A04): one procedural, Ghana-inspired stretch of coast used
// by both the town's 3D view and the landing page. Pure construction (no
// renderer, no DOM), so its contract is testable headlessly.
//
// Cost model: every static building merges into one mesh per finish
// (matte/metal/glass/glow), vegetation is three InstancedMeshes, the ground is
// one vertex-coloured mesh. A full town costs about twenty draw calls, with
// no textures at all.
import * as THREE from 'three'
import type { InvestigationLocationId } from '../../content/investigations'
import type { TownStructureId } from '../../content/types'
import { createFinishes, Kit, templateFrom } from './kit'
import { COLORS as C, RUST } from './palette'
import { BRIDGE, buildPlaces, canoe, fishingBoat, PIER, registerPads, ROAD_Z, SITES } from './places'
import { BOUNDS, clearPads, discTerrainGeometry, heightAt, lagoonX, ribbonGeometry, SEA_LEVEL, shoreZ, terrainGeometry, type Clip } from './terrain'

export interface Floater {
  obj: THREE.Object3D
  baseY: number
  phase: number
}

export interface WorldStats {
  /** Unique geometries and materials uploaded to the GPU. */
  geometries: number
  materials: number
  /** Scene meshes; each is one draw call (InstancedMesh included). */
  meshes: number
  instances: number
  triangles: number
  /** Rust stains drawn (on steel only), and those per legacy structure. */
  rustPatches: number
  rustByStructure: Partial<Record<TownStructureId, number>>
  /** Summed rust stain size: falls as a place's level falls. */
  rustArea: number
}

export interface CoastWorld {
  root: THREE.Group
  /** Where to pin each official investigation's label. */
  locations: Map<InvestigationLocationId, THREE.Vector3>
  /** Where to pin the legacy town structures' labels (A04 keeps these hotspots; A05 swaps to locations). */
  structures: Map<TownStructureId, THREE.Vector3>
  floaters: Floater[]
  stats: WorldStats
  /** The centre of the town and its rough radius, for framing. */
  focus: { x: number; z: number; r: number }
  dispose: () => void
}

export interface CoastWorldOptions {
  /** Rust level per legacy structure, 0 (restored) .. 1 (worst). Missing ids use 0.85. */
  levels?: Partial<Record<TownStructureId, number>>
  /** Cut the world to a disc (the landing's diorama). */
  clip?: Clip
  /** Fewer trees and coarser ground for small or slow screens. */
  lite?: boolean
}

/** Ground height at (x, z) for the world last built (for pinning effects to the ground). */
export const groundAt = (x: number, z: number) => Math.max(heightAt(x, z), SEA_LEVEL)

/** Deterministic hash in [0, 1): the same coast every time, no random seed. */
function hash(i: number, j: number, k = 0): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
  return s - Math.floor(s)
}

// ---- Vegetation templates (instanced) ----------------------------------------

/** A coconut palm: a gently curved, ringed trunk and a crown of drooping fronds. Height ≈ 14. */
function palmTemplate(): THREE.BufferGeometry {
  return templateFrom((k) => {
    let x = 0
    let y = 0
    for (let i = 0; i < 6; i++) {
      const nx = x + 0.35 + i * 0.12
      const ny = y + 2.2
      k.beam(x, y, 0, nx, ny, 0, 0.42 - i * 0.03, i % 2 ? C.palmTrunk : '#7c6d55')
      x = nx
      y = ny
    }
    const top = new THREE.Vector3(x, y, 0)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3
      const droop = 0.55 + (i % 3) * 0.18
      const len = 6.2 - (i % 2) * 1.1
      // Each frond is two thin slabs: rising then drooping.
      const mx = top.x + Math.cos(a) * len * 0.5
      const mz = Math.sin(a) * len * 0.5
      const my = top.y + 0.9
      k.add(frond(len * 0.55), i % 2 ? C.frond : C.frondDark, frondMatrix(top.x, top.y + 0.2, 0, a, -0.35), 'matte')
      k.add(frond(len * 0.6), i % 2 ? C.frondDark : C.frond, frondMatrix(mx, my, mz, a, droop), 'matte')
    }
    k.lump(top.x, top.y - 0.4, 0, 1.6, 1.3, 1.6, '#6d6a3e', 0.4)
  })
}
const frondCache = new Map<number, THREE.BufferGeometry>()
function frond(len: number): THREE.BufferGeometry {
  const key = Math.round(len * 10)
  let g = frondCache.get(key)
  if (!g) {
    // A flat leaf blade along +x: wide at the base, tapering to a point (four triangles).
    const pts = [[0, -0.9], [len * 0.6, -0.7], [len, 0], [len * 0.6, 0.7], [0, 0.9]] as const
    const tri = (a: number, b: number, c: number) => [pts[a]![0], 0, pts[a]![1], pts[b]![0], 0, pts[b]![1], pts[c]![0], 0, pts[c]![1]]
    g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...tri(0, 4, 1), ...tri(1, 4, 3), ...tri(1, 3, 2)], 3))
    g.computeVertexNormals()
    frondCache.set(key, g)
  }
  return g
}
function frondMatrix(x: number, y: number, z: number, heading: number, droop: number): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -heading, -droop, 'YZX'))
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1))
}

/** A broadleaf tree (neem, almond, mango): short trunk, layered rounded crown. Height ≈ 11. */
function treeTemplate(): THREE.BufferGeometry {
  return templateFrom((k) => {
    k.beam(0, 0, 0, 0.3, 4.4, 0.2, 0.55, C.timberDark)
    k.beam(0.3, 3.6, 0.2, 1.8, 5.6, 0.6, 0.3, C.timberDark)
    // Low-poly crown lumps (20 faces each): reads as foliage at town scale, cheap to draw 300 times.
    k.lump(0.4, 6.4, 0.2, 7.6, 4.6, 7, C.canopyDark, 0.2)
    k.lump(1.6, 7.6, -0.8, 5.4, 3.8, 5.2, C.canopy, 1.1)
    k.lump(-1, 7.9, 1.2, 4.6, 3.4, 4.4, C.canopy, 2.3)
  })
}

/** A scrub bush. */
function shrubTemplate(): THREE.BufferGeometry {
  return templateFrom((k) => {
    k.lump(0, 0.9, 0, 3.2, 2, 3, C.shrub, 0.5)
    k.lump(1, 1.1, 0.6, 2.2, 1.8, 2, C.canopy, 1.7)
  })
}

// ---- Roads -------------------------------------------------------------------

type Path = { points: [number, number][]; width: number; color: string; edge?: string }

function roadPaths(): Path[] {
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

/** Road height: ramps up onto the bridge deck near the lagoon, follows the ground elsewhere. */
function roadHeight(x: number, z: number): number | null {
  if (Math.abs(z - ROAD_Z) > 8) return null
  const d = Math.abs(x - BRIDGE.x) - BRIDGE.span / 2
  if (d > 22) return null
  const deck = 3.4 + 0.45
  const ground = Math.max(heightAt(x, z), SEA_LEVEL)
  const t = Math.min(1, Math.max(0, d / 22))
  return THREE.MathUtils.lerp(deck, ground, t * t * (3 - 2 * t))
}

function paintGeo(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color)
  const n = g.getAttribute('position').count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return g
}

/** Drops triangles whose centre lies outside the clip disc. */
function clipGeo(g: THREE.BufferGeometry, clip: Clip | undefined): THREE.BufferGeometry {
  if (!clip) return g
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const keep: number[] = []
  for (let f = 0; f < p.count; f += 3) {
    const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3
    const cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3
    if (Math.hypot(cx - clip.x, cz - clip.z) < clip.r - 0.5) keep.push(f, f + 1, f + 2)
  }
  const out = new THREE.BufferGeometry()
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute
    const arr = new Float32Array(keep.length * a.itemSize)
    keep.forEach((v, i) => {
      for (let j = 0; j < a.itemSize; j++) arr[i * a.itemSize + j] = a.array[v * a.itemSize + j]!
    })
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize))
  }
  g.dispose()
  return out
}

// ---- The world ---------------------------------------------------------------

export function buildCoastWorld(opts: CoastWorldOptions = {}): CoastWorld {
  const clip = opts.clip
  const lite = opts.lite ?? false
  const levelOf = (id: TownStructureId | null) => (id ? (opts.levels?.[id] ?? 0.85) : 0.7)

  clearPads()
  registerPads()

  const root = new THREE.Group()
  root.name = 'coast-world'
  const finishes = createFinishes()
  const extraMaterials: THREE.Material[] = []
  const geometries = new Set<THREE.BufferGeometry>()
  const track = <T extends THREE.Object3D>(obj: T): T => {
    root.add(obj)
    return obj
  }

  // Places: buildings, scenery and rust, each merged per finish.
  const kit = new Kit()
  const rustKit = new Kit()
  kit.clip = clip ?? null
  rustKit.clip = clip ?? null
  let owner: TownStructureId | null = null
  const rustByStructure: Partial<Record<TownStructureId, number>> = {}
  let rustPatches = 0
  let rustArea = 0
  const locations = new Map<InvestigationLocationId, THREE.Vector3>()
  const structures = new Map<TownStructureId, THREE.Vector3>()
  const floaters: Floater[] = []
  const floaterSpecs: { kind: 'canoe' | 'boat'; x: number; z: number; ry: number; colors: readonly [string, string] }[] = []

  buildPlaces({
    kit,
    owner: (id) => {
      owner = id
    },
    rust: (x, y, z, size, tone, ry = 0) => {
      const level = levelOf(owner)
      if (level <= 0.03) return
      const s = size * (0.35 + 0.65 * level)
      // Draw in the same local frame as the kit's current building.
      kitFrameDraw(kit, rustKit, () => rustKit.sphere(x, y, z, s * 2.2, s * 1.2, s * 0.3, RUST[tone], ry))
      rustPatches++
      rustArea += s * s
      if (owner) rustByStructure[owner] = (rustByStructure[owner] ?? 0) + 1
    },
    anchorLocation: (id, x, y, z) => locations.set(id, new THREE.Vector3(x, y, z)),
    anchorStructure: (id, x, y, z) => structures.set(id, new THREE.Vector3(x, y, z)),
    floater: (kind, x, z, ry, colors) => floaterSpecs.push({ kind, x, z, ry, colors }),
  })
  for (const mesh of kit.build(finishes, 'places')) track(mesh)
  for (const mesh of rustKit.build({ ...finishes, matte: finishes.matte }, 'rust')) {
    mesh.name = 'rust'
    track(mesh)
  }

  // Ground: the terrain (or the landing's disc with its cut sides).
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, flatShading: true })
  extraMaterials.push(terrainMat)
  if (clip) {
    const { top, skirt } = discTerrainGeometry(clip, lite ? 40 : 56, lite ? 120 : 168)
    const ground = track(new THREE.Mesh(top, terrainMat))
    ground.receiveShadow = true
    ground.name = 'terrain'
    const sideMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide })
    extraMaterials.push(sideMat)
    track(new THREE.Mesh(skirt, sideMat)).name = 'terrain-skirt'
  } else {
    const ground = track(new THREE.Mesh(terrainGeometry(lite ? 96 : 124, lite ? 84 : 110), terrainMat))
    ground.receiveShadow = true
    ground.name = 'terrain'
  }

  // Water: one translucent sheet; the seabed's colours give the turquoise shallows.
  const waterMat = new THREE.MeshStandardMaterial({ color: C.water, transparent: true, opacity: 0.74, roughness: 0.16, metalness: 0.08, depthWrite: false })
  extraMaterials.push(waterMat)
  const waterGeo = clip ? new THREE.CircleGeometry(clip.r - 0.4, 96) : new THREE.PlaneGeometry(3200, 3200)
  waterGeo.rotateX(-Math.PI / 2)
  if (clip) waterGeo.translate(clip.x, 0, clip.z)
  else waterGeo.translate(140, 0, 600)
  const water = track(new THREE.Mesh(waterGeo, waterMat))
  water.position.y = SEA_LEVEL - 0.05
  water.receiveShadow = true
  water.renderOrder = 2
  water.name = 'water'
  if (!clip) {
    // The open sea floor beyond the modelled coast, so the horizon never shows an edge.
    const floorMat = new THREE.MeshBasicMaterial({ color: C.oceanFloor })
    extraMaterials.push(floorMat)
    const floor = new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2).translate(140, -10, 600)
    track(new THREE.Mesh(floor, floorMat)).name = 'ocean-floor'
  }

  // Roads, kerbs and the surf line: ribbons merged into one mesh.
  const ribbons: THREE.BufferGeometry[] = []
  for (const p of roadPaths()) {
    if (p.edge) ribbons.push(paintGeo(ribbonGeometry(p.points, p.width + 1.6, 0.08, true, 4, roadHeight), p.edge))
    ribbons.push(paintGeo(ribbonGeometry(p.points, p.width, 0.16, true, 4, roadHeight), p.color))
  }
  // A dashed centre line on the coast road.
  for (const [x0, x1] of [[BOUNDS.minX + 10, BRIDGE.x - BRIDGE.span / 2 - 4], [BRIDGE.x + BRIDGE.span / 2 + 4, 228]] as const) {
    for (let x = x0; x < x1; x += 9) ribbons.push(paintGeo(ribbonGeometry([[x, ROAD_Z], [x + 4, ROAD_Z]], 0.45, 0.22, true, 4, roadHeight), C.roadLine))
  }
  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  extraMaterials.push(roadMat)
  const roadGeo = clipGeo(mergeAll(ribbons), clip)
  const roads = track(new THREE.Mesh(roadGeo, roadMat))
  roads.receiveShadow = true
  roads.name = 'roads'

  // Surf: two soft white lines along the shore, skipping the lagoon mouth.
  const surf: THREE.BufferGeometry[] = []
  const mouth = lagoonX(shoreZ(150))
  for (const [a, b] of [[BOUNDS.minX, mouth - 22], [mouth + 22, BOUNDS.maxX]] as const) {
    const pts: [number, number][] = []
    for (let x = a; x <= b; x += 6) pts.push([x, shoreZ(x) + 2.2])
    surf.push(paintGeo(ribbonGeometry(pts, 2.4, 0.06, false, 4), C.foam))
    const outer: [number, number][] = []
    for (let x = a; x <= b; x += 6) outer.push([x, shoreZ(x) + 7 + Math.sin(x / 11) * 1.2])
    surf.push(paintGeo(ribbonGeometry(outer, 0.8, 0.05, false, 4), C.foam))
  }
  const surfMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false })
  extraMaterials.push(surfMat)
  const surfMesh = track(new THREE.Mesh(clipGeo(mergeAll(surf), clip), surfMat))
  surfMesh.renderOrder = 3
  surfMesh.name = 'surf'

  // Vegetation: scattered by simple rules on land, kept off roads, pads and buildings.
  const vegMat = finishes.matte
  const palms: THREE.Matrix4[] = []
  const trees: THREE.Matrix4[] = []
  const shrubs: THREE.Matrix4[] = []
  const busy = busyZones()
  const step = lite ? 11 : 8
  const tmp = new THREE.Object3D()
  const place = (list: THREE.Matrix4[], x: number, z: number, s: number, ry: number, lean = 0) => {
    tmp.position.set(x, heightAt(x, z) - 0.2, z)
    tmp.rotation.set(0, ry, lean)
    tmp.scale.setScalar(s)
    tmp.updateMatrix()
    list.push(tmp.matrix.clone())
  }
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
      if (d > 3 && d < 30 && r < 0.42) place(palms, x, z, 0.85 + hash(i, j, 5) * 0.45, ry, (hash(i, j, 6) - 0.5) * 0.35)
      else if (ld < 26 && z > 20 && r < 0.5) place(r < 0.3 ? shrubs : trees, x, z, 0.75 + hash(i, j, 5) * 0.5, ry)
      else if (z < 60 && r < 0.05 + 0.4 * grove) place(r < 0.03 + 0.24 * grove ? trees : r < 0.5 ? shrubs : palms, x, z, 0.85 + hash(i, j, 5) * 0.65, ry, (hash(i, j, 6) - 0.5) * 0.15)
      else if (d >= 30 && r < 0.18) place(r < 0.09 ? palms : r < 0.13 ? trees : shrubs, x, z, 0.8 + hash(i, j, 5) * 0.4, ry, (hash(i, j, 6) - 0.5) * 0.2)
    }
  }
  const veg: [string, THREE.BufferGeometry, THREE.Matrix4[]][] = [
    ['palms', palmTemplate(), palms],
    ['trees', treeTemplate(), trees],
    ['shrubs', shrubTemplate(), shrubs],
  ]
  let instances = 0
  for (const [name, geo, list] of veg) {
    if (list.length === 0) {
      geo.dispose()
      continue
    }
    const mesh = new THREE.InstancedMesh(geo, vegMat, list.length)
    // Each plant gets a slight tint (sun-bleached to deep green) so groves never look stamped.
    const tint = new THREE.Color()
    list.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      const t = hash(i, name.length, 9)
      tint.setRGB(0.82 + t * 0.3, 0.86 + t * 0.22, 0.8 + hash(i, 3, 10) * 0.2)
      mesh.setColorAt(i, tint)
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.instanceMatrix.needsUpdate = true
    mesh.castShadow = name !== 'shrubs'
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    mesh.name = name
    instances += list.length
    track(mesh)
  }

  // Boats out on the water: small separate meshes so they can bob.
  for (const [i, f] of floaterSpecs.entries()) {
    if (clip && Math.hypot(f.x - clip.x, f.z - clip.z) > clip.r - 12) continue
    const k = new Kit()
    if (f.kind === 'canoe') canoe(k, 0, 0, 0, 0, f.colors)
    else fishingBoat(k, 0, 0, 0, 0, f.colors)
    const g = new THREE.Group()
    for (const m of k.build(finishes, `floater-${i}`)) g.add(m)
    g.position.set(f.x, SEA_LEVEL - 0.6, f.z)
    g.rotation.y = f.ry
    g.name = 'floater'
    track(g)
    floaters.push({ obj: g, baseY: g.position.y, phase: i * 1.7 })
  }

  // Stats from what is actually in the scene.
  const materials = new Set<THREE.Material>()
  let meshes = 0
  let triangles = 0
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    meshes++
    geometries.add(o.geometry)
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
    const g = o.geometry as THREE.BufferGeometry
    const tris = (g.index ? g.index.count : g.getAttribute('position').count) / 3
    triangles += tris * (o instanceof THREE.InstancedMesh ? o.count : 1)
  })

  const focus = clip ? { x: clip.x, z: clip.z, r: clip.r } : { x: 140, z: 118, r: 150 }

  return {
    root,
    locations,
    structures,
    floaters,
    focus,
    stats: {
      geometries: geometries.size,
      materials: materials.size,
      meshes,
      instances,
      triangles: Math.round(triangles),
      rustPatches,
      rustByStructure,
      rustArea,
    },
    dispose: () => {
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
      for (const m of Object.values(finishes)) m.dispose()
      for (const m of extraMaterials) m.dispose()
    },
  }
}

/** Runs a draw on another kit inside the same local frame as `from`. */
function kitFrameDraw(from: Kit, to: Kit, draw: () => void): void {
  to.withFrame(from.currentFrame(), draw)
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0
  for (const g of list) count += g.getAttribute('position').count
  const pos = new Float32Array(count * 3)
  const nrm = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  let o = 0
  for (const g of list) {
    const n = g.getAttribute('position').count
    pos.set(g.getAttribute('position').array as Float32Array, o * 3)
    nrm.set(g.getAttribute('normal').array as Float32Array, o * 3)
    col.set(g.getAttribute('color').array as Float32Array, o * 3)
    o += n
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return out
}

/** Areas kept clear of vegetation: building pads, roads and the town's houses. */
function busyZones(): (x: number, z: number) => boolean {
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
