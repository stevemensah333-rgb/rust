// The coastal diorama, built from the town's own data: one group per structure at its
// tile, rust patches scaled by the saved progress level, ambient canoes from the town
// spec. Pure construction — no renderer, no React — so the sim state (StructureView)
// stays separate from the graphics, and the counts are testable without a GL context.
//
// Compactness rules: four shared unit geometries (box/cylinder/sphere/cone scaled per
// mesh), materials cached by key, a handful of torus/icosahedron geometries, and
// InstancedMesh for repeated palms, bollards and posts. No physics, no textures.
import * as THREE from 'three'
import { town } from '../../content/town'
import type { TownStructureId } from '../../content/types'
import { PALETTE } from '../../styles/palette'
import type { StructureView } from '../../town/townState'

const byToken = new Map(PALETTE.map((p) => [p.token, p.hex]))
const hex = (token: string) => byToken.get(token) ?? '#8fa3b0'

/** The approved palette, plus the landing miniature's steel/sand shades. */
const C = {
  harbour: hex('harbour'),
  harbourTop: '#3d8cc4',
  harbourRight: hex('harbour-right'),
  spray: hex('spray'),
  sand: hex('sand'),
  sandLeft: '#d6b77b',
  sandRight: '#ad8d58',
  galvanized: hex('galvanized'),
  steelTop: '#b8c7d0',
  steelRight: '#637885',
  rust1: hex('rust-1'),
  rust2: hex('rust-2'),
  rust3: hex('rust-3'),
  violet: hex('paint-violet'),
  violetTop: '#8a71c4',
  violetRight: '#4a347a',
  ink: hex('ink'),
  paper: '#f9f6ed',
  zinc: hex('zinc-spark'),
} as const

/** World units per town tile edge. Tiles 0..12 span 0..192; the shore is at ty 9.75. */
const TILE_U = 16
export const WORLD = { min: -48, max: 264, shoreZ: 156, landY: 1.2 } as const
const ground = (tx: number, ty: number) => ({ x: tx * TILE_U, z: ty * TILE_U })

const unitBox = new THREE.BoxGeometry(1, 1, 1)
const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
const unitSphere = new THREE.SphereGeometry(0.5, 12, 9)
const unitCone = new THREE.ConeGeometry(0.5, 1, 8)
const torusGeo = new THREE.TorusGeometry(0.5, 0.05, 6, 20)
const rockGeo = new THREE.IcosahedronGeometry(0.5, 0)

type Mat = THREE.MeshStandardMaterial
const matCache = new Map<string, Mat>()
function mat(key: string, color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): Mat {
  const found = matCache.get(key)
  if (found) return found
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...opts })
  matCache.set(key, m)
  return m
}
const steelMat = (key: string, color: string) => mat(key, color, { roughness: 0.48, metalness: 0.55 })

const sandMat = () => mat('sand', C.sand)
const sandDarkMat = () => mat('sand-dark', C.sandRight)
const waterMat = () => mat('water', C.harbour, { roughness: 0.55, metalness: 0.05 })
const inkMat = () => mat('ink', C.ink)

function addBox(parent: THREE.Object3D, m: Mat, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(unitBox, m)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.rotation.y = ry
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addCyl(parent: THREE.Object3D, m: Mat, x: number, y: number, z: number, r: number, h: number, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(unitCyl, m)
  mesh.position.set(x, y, z)
  mesh.scale.set(r * 2, h, r * 2)
  mesh.rotation.y = ry
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

/** A cylinder stretched between two points: truss members, cables, the pipeline. */
function beam(parent: THREE.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, m: Mat): THREE.Mesh {
  const a = new THREE.Vector3(ax, ay, az)
  const b = new THREE.Vector3(bx, by, bz)
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const mesh = new THREE.Mesh(unitCyl, m)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.scale.set(r * 2, len, r * 2)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

/** A flattened patch of rust on a steel face; registered for level scaling. */
type RustPatch = { mesh: THREE.Mesh; base: THREE.Vector3 }
const rustPatches: RustPatch[] = []
function rustPatch(parent: THREE.Object3D, x: number, y: number, z: number, s: number, tone: 'rust1' | 'rust2' | 'rust3', ry = 0): void {
  const mesh = new THREE.Mesh(unitSphere, mat(tone, C[tone], { roughness: 1 }))
  mesh.scale.set(s * 2, s * 1.1, s * 0.55)
  mesh.position.set(x, y, z)
  mesh.rotation.y = ry
  mesh.userData.baseScale = mesh.scale.clone()
  rustPatches.push({ mesh, base: mesh.scale.clone() })
  parent.add(mesh)
}

/** World-space instance spots collected during the build, instanced once at the end. */
interface Spot { p: THREE.Vector3; ry: number; lean?: number }
const bollards: Spot[] = []
const posts: Spot[] = []
const palms: { base: THREE.Vector3; lean: number; h: number }[] = []

function instanced(geo: THREE.BufferGeometry, m: Mat, spots: readonly THREE.Matrix4[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, m, spots.length)
  spots.forEach((mtx, i) => mesh.setMatrixAt(i, mtx))
  mesh.instanceMatrix.needsUpdate = true
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false // one shared bounding sphere would cull distant instances
  return mesh
}
const dummy = new THREE.Object3D()
function matrixAt(x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rz = 0): THREE.Matrix4 {
  dummy.position.set(x, y, z)
  dummy.rotation.set(0, ry, rz)
  dummy.scale.set(sx, sy, sz)
  dummy.updateMatrix()
  return dummy.matrix.clone()
}

/** A pitched roof from two tilted slabs (no extra geometry). */
function pitchedRoof(parent: THREE.Object3D, m: Mat, x: number, y: number, z: number, w: number, d: number, h: number): void {
  const slabLen = Math.hypot(d / 2, h)
  const angle = Math.atan2(h, d / 2)
  for (const side of [-1, 1] as const) {
    const slab = addBox(parent, m, x, y + h / 2, z + (side * d) / 4, w, 0.5, slabLen)
    slab.rotation.x = side * angle
  }
}

function buildShipyard(g: THREE.Group, level: number): void {
  void level
  const quay = mat('galv', C.galvanized)
  addBox(g, quay, 0, 1, 0, 46, 2, 18) // quay slab
  for (let i = 0; i < 5; i++) bollards.push({ p: new THREE.Vector3(spotOrigin.x - 20 + i * 10, WORLD.landY + 2.6, spotOrigin.z + 9.5), ry: 0 })
  // Hull on keel blocks, bow toward the water.
  const hullMat = steelMat('steel-top', C.steelTop)
  const hull = new THREE.Mesh(unitSphere, hullMat)
  hull.scale.set(30, 8, 9)
  hull.position.set(-2, 6.4, -1)
  hull.castShadow = true
  hull.receiveShadow = true
  g.add(hull)
  addBox(g, mat('hull-dark', C.harbourRight), -2, 8.6, -1, 22, 0.8, 5.4) // deck cap
  for (let i = 0; i < 4; i++) addBox(g, inkMat(), -12 + i * 7, 3, -1, 2.2, 4, 3)
  // Sacrificial anode: the one bright zinc glint on the hull.
  addBox(g, mat('zinc', C.zinc, { roughness: 0.4, metalness: 0.3 }), 6, 5.2, 3.6, 3.4, 2.2, 0.5)
  // Gantry crane with a lifted plate (rust lives on the plate and hull side).
  const craneMat = steelMat('steel-right', C.steelRight)
  addBox(g, craneMat, -18, 10, -6, 1.6, 20, 1.6)
  addBox(g, craneMat, 10, 10, -6, 1.6, 20, 1.6)
  addBox(g, craneMat, -4, 20.4, -6, 31, 1.8, 1.8)
  beam(g, -4, 19.6, -6, -4, 15.4, -6, 0.22, inkMat())
  const plate = addBox(g, steelMat('steel-top-2', C.steelTop), -4, 13.6, -6, 7, 3.4, 0.5)
  plate.rotation.z = 0.05
  rustPatch(g, -6, 13, -5.6, 1.5, 'rust2')
  rustPatch(g, -2.4, 14.4, -5.6, 1.1, 'rust3')
  rustPatch(g, 4, 6.2, 3.4, 2.1, 'rust1')
  rustPatch(g, -9, 5.4, 3.2, 1.7, 'rust2')
  rustPatch(g, 10, 7, 2.4, 1.4, 'rust3')
  // Fitting shed and stores.
  addBox(g, mat('shed', C.galvanized), -16, 4.5, 7, 12, 7, 8)
  pitchedRoof(g, mat('roof-violet', C.violet), -16, 8, 7, 13, 9, 3)
  addBox(g, inkMat(), -16, 3.4, 11.1, 2.6, 4.4, 0.4)
  addBox(g, mat('crate-violet', C.violetRight), 14, 2.6, 6, 3, 3, 3, 0.3)
  addCyl(g, mat('barrel', C.harbourRight), 17.5, 3, 7.5, 1.1, 3.4)
  addCyl(g, inkMat(), 20, 3, 5.5, 1.1, 3.4)
}

function buildBridge(g: THREE.Group, level: number): void {
  void level
  const steelM = steelMat('steel-right', C.steelRight)
  // Abutments either side of the river strip (local x: across the river).
  addBox(g, mat('abut', C.galvanized), -17, 3, 0, 8, 6, 10)
  addBox(g, mat('abut-2', C.galvanized), 17, 3, 0, 8, 6, 10)
  // Deck.
  addBox(g, steelMat('steel-top', C.steelTop), 0, 7, 0, 44, 1.4, 7)
  // Truss above the deck on both faces: posts and diagonals.
  for (const side of [-3.2, 3.2]) {
    beam(g, -20, 7.6, side, 20, 7.6, side, 0.55, steelM)
    beam(g, -20, 13.4, side, 20, 13.4, side, 0.4, steelM)
    for (let i = 0; i <= 4; i++) {
      const x = -20 + i * 10
      beam(g, x, 7.6, side, x, 13.4, side, 0.42, steelM)
      if (i < 4) beam(g, x, 7.6, side, x + 10, 13.4, side, 0.34, steelM)
    }
  }
  rustPatch(g, -12, 10.6, 3.4, 1.8, 'rust2')
  rustPatch(g, 6, 12.8, 3.3, 1.5, 'rust3')
  rustPatch(g, 14, 9, -3.4, 1.9, 'rust1')
  rustPatch(g, -3, 7.4, 3.6, 1.4, 'rust2')
}

function buildPipeline(g: THREE.Group, level: number): void {
  void level
  const pipeMat = steelMat('steel-top', C.steelTop)
  // The pipe runs along the shore to a jetty (local +x to shore, +z toward the sea).
  beam(g, -22, 4.2, -14, 20, 4.2, 8, 1.7, pipeMat)
  beam(g, 20, 4.2, 8, 26, 3.4, 22, 1.7, pipeMat)
  for (let i = 0; i < 6; i++) {
    const t = i / 5
    posts.push({ p: new THREE.Vector3(spotOrigin.x - 22 + 42 * t, WORLD.landY + 2, spotOrigin.z - 14 + 22 * t), ry: 0 })
  }
  // Valve station with its wheel.
  addCyl(g, steelMat('steel-right', C.steelRight), -6, 3.4, -8, 1.5, 4.6)
  const wheel = new THREE.Mesh(torusGeo, mat('rust2', C.rust2, { roughness: 1 }))
  wheel.scale.set(5, 5, 1.6)
  wheel.position.set(-6, 6.4, -8)
  wheel.rotation.x = Math.PI / 2.6
  wheel.castShadow = true
  g.add(wheel)
  rustPatch(g, 8, 4.6, -1, 1.7, 'rust2')
  rustPatch(g, 16, 3.8, 4.5, 1.4, 'rust3')
  // Jetty out into the water.
  addBox(g, mat('galv', C.galvanized), 27, 2.2, 26, 6, 1.2, 16)
  for (let i = 0; i < 3; i++) addCyl(g, inkMat(), 25.4, 1, 20 + i * 6, 0.6, 5.4)
  for (let i = 0; i < 3; i++) addCyl(g, inkMat(), 28.6, 1, 20 + i * 6, 0.6, 5.4)
}

function buildPier(g: THREE.Group, level: number): void {
  void level
  const deckMat = mat('deck-sand', C.sandRight)
  // Deck from the shore out over the water (+z is seaward).
  addBox(g, deckMat, 0, 3.4, 8, 9, 1, 34)
  for (let i = 0; i < 4; i++) {
    addCyl(g, inkMat(), -3.6, 1.2, -4 + i * 9, 0.55, 6)
    addCyl(g, inkMat(), 3.6, 1.2, -4 + i * 9, 0.55, 6)
  }
  // End hut with a violet roof.
  addBox(g, mat('hut', C.paper), 0, 6.4, 20, 6, 5, 6)
  pitchedRoof(g, mat('roof-violet', C.violet), 0, 8.9, 20, 7, 7, 2.4)
  addBox(g, inkMat(), 0, 5.6, 23.1, 1.8, 3.4, 0.4)
  addBox(g, mat('crate-harbour', C.harbour), -6.5, 2.4, 12, 2.4, 2.4, 2.4, 0.4)
  rustPatch(g, -3.4, 3.6, 2, 1.3, 'rust3')
  rustPatch(g, 3.8, 3.4, 14, 1.1, 'rust2')
}

function buildMarket(g: THREE.Group, level: number): void {
  void level
  // Plaza slab and street strip.
  addBox(g, mat('plaza', C.sandLeft), 0, 0.35, 0, 34, 0.7, 26)
  // Houses: paper and sand walls, violet and galvanized roofs.
  const houses: [number, number, number, string, string][] = [
    [-11, -7, 0.2, 'house-paper', 'roof-violet'],
    [11, -8, -0.15, 'house-sand', 'roof-galv'],
    [-12, 6, 0.5, 'house-sand', 'roof-galv'],
  ]
  for (const [x, z, ry, wallKey, roofKey] of houses) {
    const house = new THREE.Group()
    house.position.set(x, WORLD.landY - 1.2, z)
    house.rotation.y = ry
    g.add(house)
    const wallColor = wallKey === 'house-paper' ? C.paper : C.sand
    const roofColor = roofKey === 'roof-violet' ? C.violet : C.galvanized
    addBox(house, mat(wallKey, wallColor), 0, 3.4, 0, 8, 5.6, 7)
    pitchedRoof(house, mat(roofKey, roofColor), 0, 6.2, 0, 9, 8, 2.8)
    addBox(house, inkMat(), 0, 2.2, 3.6, 1.8, 3.6, 0.3)
  }
  // Stalls: posts, counter, tilted awning, sacks and crates (no rust hues for goods).
  for (const [x, z, ry, awnKey, awnColor] of [
    [0, 3, 0, 'awn-violet', C.violet],
    [6, -2, 0.4, 'awn-harbour', C.harbour],
  ] as [number, number, number, string, string][]) {
    const stall = new THREE.Group()
    stall.position.set(x, WORLD.landY - 1.2, z)
    stall.rotation.y = ry
    g.add(stall)
    addBox(stall, mat('counter', C.sandRight), 0, 1.8, 0, 7, 2.4, 3)
    for (const [px, pz] of [[-3.2, -1.2], [3.2, -1.2], [-3.2, 1.2], [3.2, 1.2]] as [number, number][]) {
      addCyl(stall, inkMat(), px, 3, pz, 0.28, 4.6)
    }
    const awning = addBox(stall, mat(awnKey, awnColor), 0, 5.4, 0, 8, 0.35, 4.6)
    awning.rotation.x = 0.22
    const sack = new THREE.Mesh(unitSphere, mat('sack', C.sand))
    sack.scale.set(2.2, 1.9, 2.2)
    sack.position.set(-1.8, 3.6, 0)
    sack.castShadow = true
    stall.add(sack)
    addBox(stall, mat('crate-sand', C.sandLeft), 1.8, 3.4, 0.4, 2, 1.6, 2, 0.3)
  }
  // One shade umbrella.
  addCyl(g, inkMat(), 13, 3.4, 4, 0.3, 5.4)
  const umbrella = new THREE.Mesh(unitCone, mat('umbrella', C.spray))
  umbrella.scale.set(6, 2.4, 6)
  umbrella.position.set(13, 6.6, 4)
  umbrella.castShadow = true
  g.add(umbrella)
  rustPatch(g, -11, 4.5, -3.2, 1.2, 'rust1')
}

let spotOrigin = { x: 0, z: 0 }

function canoe(parent: THREE.Object3D, hullKey: string, hullColor: string, bandColor: string): THREE.Group {
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(unitSphere, mat(hullKey, hullColor))
  hull.scale.set(11, 2.2, 2.8)
  hull.position.y = 0.8
  hull.castShadow = true
  boat.add(hull)
  const deck = new THREE.Mesh(unitCyl, mat('canoe-deck', C.paper))
  deck.scale.set(8.6, 0.35, 2.1)
  deck.position.y = 1.55
  deck.receiveShadow = true
  boat.add(deck)
  const band = new THREE.Mesh(torusGeo, mat(`band-${bandColor}`, bandColor))
  band.rotation.x = Math.PI / 2
  band.scale.set(10.6, 2.9, 1.4)
  band.position.y = 1.15
  boat.add(band)
  parent.add(boat)
  return boat
}

export interface Floater {
  obj: THREE.Object3D
  baseY: number
  phase: number
  mode: 'bob' | 'circle'
  centre?: THREE.Vector3
  radius?: number
  speed?: number
}

export interface DioramaBuild {
  scene: THREE.Scene
  anchors: Map<TownStructureId, THREE.Vector3>
  floaters: Floater[]
  stats: { geometries: number; materials: number; meshes: number; rustPatches: number }
  dispose: () => void
}

const BUILDERS: Record<string, (g: THREE.Group, level: number) => void> = {
  shipyard: buildShipyard,
  bridge: buildBridge,
  pipeline: buildPipeline,
  pier: buildPier,
  market: buildMarket,
}

const ANCHOR_Y: Record<string, number> = { shipyard: 24, bridge: 16, pipeline: 9, pier: 12, market: 13 }

/**
 * Builds the whole diorama for the given views. Levels drive rust patch scale/visibility:
 * a solved place (level 0) is clean. State stays in the views; this only draws it.
 */
export function buildDiorama(views: readonly StructureView[]): DioramaBuild {
  matCache.clear()
  rustPatches.length = 0
  bollards.length = 0
  posts.length = 0
  palms.length = 0

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(C.spray)

  // Water everywhere under, land slab to the shoreline.
  const water = new THREE.Mesh(unitBox, waterMat())
  water.scale.set(900, 0.5, 900)
  water.position.set(108, -0.5, 150)
  water.receiveShadow = true
  scene.add(water)
  const land = addBox(scene, sandMat(), 104, 0.6, 62, 312, 1.2, 188)
  land.castShadow = false
  addBox(scene, sandDarkMat(), 104, 1.05, 150, 312, 0.5, 10) // wet-sand band at the shore
  // River strip running inland from the sea, under the bridge (x ≈ tile 8).
  const river = addBox(scene, waterMat(), 128, WORLD.landY + 0.06, 30, 30, 0.35, 260)
  river.castShadow = false
  // Street strip to the market.
  const street = addBox(scene, mat('street', C.sandLeft), 72, WORLD.landY + 0.05, 70, 60, 0.3, 10, 0.5)
  street.castShadow = false

  const anchors = new Map<TownStructureId, THREE.Vector3>()
  const floaters: Floater[] = []

  for (const view of views) {
    const { x, z } = ground(view.structure.tile.x, view.structure.tile.y)
    const g = new THREE.Group()
    g.position.set(x, WORLD.landY, z)
    spotOrigin = { x, z }
    const build = BUILDERS[view.structure.id]
    if (build) build(g, view.level)
    scene.add(g)
    anchors.set(view.structure.id, new THREE.Vector3(x, WORLD.landY + (ANCHOR_Y[view.structure.id] ?? 10), z))
  }

  // Rust patches: scale with the level, gone when a place is restored.
  const levelById = new Map(views.map((v) => [v.structure.id, v.level]))
  // Patches were registered per structure group in build order; re-derive visibility by
  // walking each structure group (parent chain) — simpler: scale set at build time below.
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.userData.baseScale) {
      let node: THREE.Object3D | null = obj.parent
      let id: TownStructureId | null = null
      while (node && node !== scene) {
        const found = views.find((v) => {
          const gp = ground(v.structure.tile.x, v.structure.tile.y)
          return Math.abs(node!.position.x - gp.x) < 0.01 && Math.abs(node!.position.z - gp.z) < 0.01
        })
        if (found) {
          id = found.structure.id
          break
        }
        node = node.parent
      }
      const level = id ? (levelById.get(id) ?? 0) : 0
      const base = obj.userData.baseScale as THREE.Vector3
      obj.visible = level > 0.03
      const s = 0.35 + 0.65 * level
      obj.scale.set(base.x * s, base.y * s, base.z * s)
    }
  })

  // Canoes from the town spec's ambient tiles.
  const canoeSpots = town.ambientTiles?.canoes ?? []
  const canoeStyles: [string, string, string, string][] = [
    ['canoe-violet', C.violet, C.paper, ''],
    ['canoe-harbour', C.harbour, C.sand, ''],
    ['canoe-paint', C.harbourRight, C.paper, ''],
  ]
  canoeSpots.forEach((spot, i) => {
    const { x, z } = ground(spot.x, spot.y)
    const style = canoeStyles[i % canoeStyles.length]!
    const boat = canoe(scene, style[0], style[1], style[2])
    if (spot.beached) {
      boat.position.set(x, WORLD.landY + 0.4, z)
      boat.rotation.set(0.06, i * 0.9 - 0.4, 0.1)
    } else {
      boat.position.set(x, 0.55, z)
      boat.rotation.y = i * 1.7
      floaters.push({ obj: boat, baseY: 0.55, phase: i * 2.1, mode: 'bob' })
    }
  })

  // Two more fishing canoes at anchor in the roads (scene dressing beyond the spec).
  for (const [fx, fz, ry, phase] of [[64, 186, 0.7, 0.5], [158, 202, 2.4, 3.1]] as const) {
    const boat = canoe(scene, 'canoe-harbour', C.harbour, C.sand)
    boat.position.set(fx, 0.55, fz)
    boat.rotation.y = ry
    floaters.push({ obj: boat, baseY: 0.55, phase, mode: 'bob' })
  }

  // Palms (instanced trunks + fronds), shore rocks, foam slabs.
  const palmSpots: [number, number, number, number][] = [
    [1.2, 7.6, 13, 0.2], [4.4, 8.6, 11, -0.24], [9.8, 8.4, 12, 0.18], [11.8, 5.2, 10, -0.2],
    [3.4, 4.2, 12, 0.26], [12.6, 8.8, 11, 0.12], [0.6, 5.4, 10, -0.16],
  ]
  for (const [tx, ty, h, lean] of palmSpots) {
    const { x, z } = ground(tx, ty)
    palms.push({ base: new THREE.Vector3(x, WORLD.landY, z), lean, h })
  }
  const trunkMats: THREE.Matrix4[] = []
  const frondMats: THREE.Matrix4[] = []
  for (const palm of palms) {
    trunkMats.push(matrixAt(palm.base.x, palm.base.y + palm.h / 2, palm.base.z, 1.1, palm.h, 1.1, 0, palm.lean))
    const top = new THREE.Vector3(0, palm.h, 0).applyEuler(new THREE.Euler(0, 0, palm.lean)).add(palm.base)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      dummy.position.set(top.x + Math.cos(a) * 2.2, top.y + 0.7, top.z + Math.sin(a) * 2.2)
      dummy.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15)
      dummy.scale.set(2.4, 6.4, 0.9)
      dummy.updateMatrix()
      frondMats.push(dummy.matrix.clone())
    }
  }
  scene.add(instanced(unitCyl, mat('trunk', C.sandRight), trunkMats))
  scene.add(instanced(unitCone, mat('frond', C.harbourRight, { roughness: 1 }), frondMats))

  if (bollards.length > 0) {
    scene.add(instanced(unitCyl, inkMat(), bollards.map((b) => matrixAt(b.p.x, b.p.y, b.p.z, 1.1, 2.2, 1.1, b.ry))))
  }
  if (posts.length > 0) {
    scene.add(instanced(unitCyl, inkMat(), posts.map((b) => matrixAt(b.p.x, b.p.y, b.p.z, 1.4, 4.4, 1.4, b.ry))))
  }

  const rockMat = mat('rock', C.steelRight, { flatShading: true, roughness: 1 })
  for (const [tx, ty, s] of [[0.4, 9.2, 3], [13.2, 9.4, 2.4], [6.2, 10.6, 2.8], [11.2, 3.2, 2.2]] as [number, number, number][]) {
    const rock = new THREE.Mesh(rockGeo, rockMat)
    const { x, z } = ground(tx, ty)
    rock.scale.set(s * 2, s * 1.1, s * 2)
    rock.position.set(x, WORLD.landY + 0.4, z)
    rock.rotation.set(tx, ty, tx * 0.7)
    rock.castShadow = true
    rock.receiveShadow = true
    scene.add(rock)
  }
  // Foam lines where the water meets the shore.
  for (const [x, z, len, ry] of [[40, 158, 90, 0], [170, 158, 110, 0], [104, 196, 160, 0.2]] as [number, number, number, number][]) {
    const foam = addBox(scene, mat('foam', C.spray, { roughness: 0.7 }), x, 0.28, z, len, 0.35, 2.4, ry)
    foam.castShadow = false
  }

  // Counts: unique geometries/materials actually in the built scene.
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  let meshes = 0
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes++
      geometries.add(obj.geometry)
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m)
    }
  })

  const dispose = () => {
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    matCache.clear()
  }

  return {
    scene,
    anchors,
    floaters,
    stats: { geometries: geometries.size, materials: materials.size, meshes, rustPatches: rustPatches.length },
    dispose,
  }
}
