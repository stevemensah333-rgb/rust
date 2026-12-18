// The harbour miniature in Three.js, built entirely from procedural geometry:
// cylinders for the sculpted land, boxes and cones for houses, ellipsoids for
// hulls, beams for the bridge truss and crane. One fixed three-quarter camera
// (no orbit controls), one warm directional light with soft shadows, and a
// capped pixel ratio keep it light. This module is lazy-loaded by the landing
// page after first paint; the 2D illustration shows until it arrives, and if
// WebGL is unavailable the page simply keeps the illustration.
//
// Rust colours appear only on steel (shipyard hull, bridge truss, a lifted
// plate) — orange always means corrosion. Zinc spark appears once, on the
// sacrificial anode protecting the hull.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const C = {
  harbour: 0x1e6fa8,
  harbourTop: 0x3d8cc4,
  harbourRight: 0x14507b,
  spray: 0xbfe6ee,
  sand: 0xf2d7a0,
  sandLeft: 0xd6b77b,
  sandRight: 0xad8d58,
  galvanized: 0x8fa3b0,
  steelTop: 0xb8c7d0,
  steelLeft: 0x8fa3b0,
  steelRight: 0x637885,
  rust1: 0xe8a15b,
  rust2: 0xc8632a,
  rust3: 0x8a3a1c,
  violet: 0x6a4fa3,
  violetTop: 0x8a71c4,
  violetRight: 0x4a347a,
  ink: 0x102a3c,
  paper: 0xf9f6ed,
  zinc: 0x3fe0c5,
} as const

type Mat = THREE.MeshStandardMaterial

function mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): Mat {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.0, ...opts })
}
const steel = (color: number) => mat(color, { roughness: 0.48, metalness: 0.55 })

function box(parent: THREE.Object3D, w: number, h: number, d: number, m: Mat, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  mesh.rotation.y = ry
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function cyl(parent: THREE.Object3D, rTop: number, rBot: number, h: number, m: Mat | Mat[], x: number, y: number, z: number, seg = 14): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

/** A cylinder stretched between two points: truss members, cables, masts. */
function beam(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: Mat): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

/** A flattened patch of rust on a steel face. */
function rustPatch(parent: THREE.Object3D, x: number, y: number, z: number, s: number, color: number, ry = 0): void {
  const patch = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), mat(color, { roughness: 1 }))
  patch.scale.set(1, 0.55, 0.28)
  patch.position.set(x, y, z)
  patch.rotation.y = ry
  parent.add(patch)
}

interface Boat {
  group: THREE.Group
  baseY: number
  phase: number
}

function fishingBoat(parent: THREE.Group, opts: { sail: boolean; hull: number; trim: number }): THREE.Group {
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat(opts.hull))
  hull.scale.set(1.7, 0.55, 0.62)
  hull.position.y = 0.18
  hull.castShadow = true
  boat.add(hull)
  const deck = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), mat(C.paper))
  deck.rotation.x = -Math.PI / 2
  deck.scale.set(1.6, 0.55, 1)
  deck.position.y = 0.42
  deck.receiveShadow = true
  boat.add(deck)
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.07, 6, 24), mat(opts.trim))
  stripe.rotation.x = Math.PI / 2
  stripe.scale.set(1.58, 0.56, 1)
  stripe.position.y = 0.38
  boat.add(stripe)
  box(boat, 0.62, 0.5, 0.55, mat(C.paper), -0.55, 0.78, 0)
  box(boat, 0.7, 0.09, 0.62, mat(C.ink), -0.55, 1.06, 0)
  cyl(boat, 0.045, 0.06, 1.9, mat(0x8a6b45), 0.15, 1.4, 0, 8)
  if (opts.sail) {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(0, 1.55)
    shape.lineTo(1.25, 0.12)
    shape.closePath()
    const sail = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.9, side: THREE.DoubleSide }),
    )
    sail.position.set(0.2, 0.75, 0)
    sail.castShadow = true
    boat.add(sail)
    const flagShape = new THREE.Shape()
    flagShape.moveTo(0, 0)
    flagShape.lineTo(0.55, -0.09)
    flagShape.lineTo(0, -0.2)
    flagShape.closePath()
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), new THREE.MeshStandardMaterial({ color: C.rust2, side: THREE.DoubleSide }))
    flag.position.set(0.15, 2.32, 0)
    boat.add(flag)
  }
  parent.add(boat)
  return boat
}

function canoe(parent: THREE.Group, hullColor: number, bandColor: number): THREE.Group {
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat(hullColor))
  hull.scale.set(1.55, 0.34, 0.42)
  hull.position.y = 0.12
  hull.castShadow = true
  boat.add(hull)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.06, 6, 24), mat(bandColor))
  band.rotation.x = Math.PI / 2
  band.scale.set(1.5, 0.4, 1)
  band.position.y = 0.22
  boat.add(band)
  parent.add(boat)
  return boat
}

function buoy(parent: THREE.Group, x: number, z: number, color: number): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, 0.62, z)
  cyl(g, 0.17, 0.3, 0.52, mat(color), 0, 0.2, 0, 10)
  cyl(g, 0.07, 0.07, 0.24, mat(C.paper), 0, 0.56, 0, 8)
  parent.add(g)
  return g
}

function palm(parent: THREE.Group, x: number, z: number, h: number, lean: number): void {
  const tree = new THREE.Group()
  tree.position.set(x, 1.65, z)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.4, h * 0.55, 0),
    new THREE.Vector3(lean, h, 0),
  ])
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.11, 7), mat(C.sandRight))
  trunk.castShadow = true
  tree.add(trunk)
  const frondMat = mat(C.harbourRight, { roughness: 1 })
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 5), frondMat)
    const a = (i / 7) * Math.PI * 2
    frond.position.set(lean + Math.cos(a) * 0.55, h + 0.18, Math.sin(a) * 0.55)
    frond.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15)
    frond.scale.set(1, 1, 0.35)
    frond.castShadow = true
    tree.add(frond)
  }
  parent.add(tree)
}

function house(
  parent: THREE.Group,
  x: number,
  z: number,
  ry: number,
  body: number,
  roof: number,
  w = 1.7,
  floors = 1,
): void {
  // Storey heights are constant across the town (one miniature storey is
  // ~0.72 units), so taller houses read as an extra floor, not a stretched
  // box. Widths vary; proportions stay coherent.
  const bodyH = floors === 2 ? 1.84 : 1.12
  const g = new THREE.Group()
  g.position.set(x, 1.65, z)
  g.rotation.y = ry
  box(g, w, bodyH, w * 0.85, mat(body), 0, bodyH / 2, 0)
  box(g, w * 1.02, 0.16, w * 0.87, mat(C.paper), 0, bodyH - 0.14, 0)
  const roofH = 0.62 + w * 0.08
  const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(w * 0.86, roofH, 4), mat(roof))
  roofMesh.position.y = bodyH + roofH / 2 - 0.04
  roofMesh.rotation.y = Math.PI / 4
  roofMesh.scale.set(1, 1, 0.85)
  roofMesh.castShadow = true
  g.add(roofMesh)
  box(g, 0.34, 0.62, 0.06, mat(C.harbourRight), -w * 0.22, 0.31, w * 0.43)
  for (let f = 0; f < floors; f++) {
    box(g, 0.34, 0.4, 0.06, mat(C.ink), w * 0.24, 0.56 + f * 0.72, w * 0.43)
  }
  parent.add(g)
}

export interface CoastScene3DProps {
  /** Gentle bobbing and parallax. Off under reduced motion: one still frame. */
  animated: boolean
  /** Called when WebGL is unavailable, so the page keeps the 2D illustration. */
  onFail: () => void
}

export default function CoastScene3D({ animated, onFail }: CoastScene3DProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const failRef = useRef(onFail)
  failRef.current = onFail

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      failRef.current()
      return
    }
    const finePointer = window.matchMedia('(pointer: fine)').matches
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120)
    const camBase = new THREE.Vector3(17, 15, 17)
    camera.position.copy(camBase)
    camera.lookAt(0, 1.2, 0)

    // One key light, high from the north-west — upper left in frame, matching
    // the sun disc in the 2D plate. The hemisphere is only a soft sky/sand
    // bounce so the light direction stays readable in every shadow.
    scene.add(new THREE.HemisphereLight(0xd6f0f7, 0xf2d7a0, 0.88))
    const sun = new THREE.DirectionalLight(0xfff1da, 2.2)
    sun.position.set(-14, 21, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -14
    sun.shadow.camera.right = 14
    sun.shadow.camera.top = 14
    sun.shadow.camera.bottom = -14
    sun.shadow.camera.far = 60
    sun.shadow.bias = -0.0004
    scene.add(sun)

    const town = new THREE.Group()
    scene.add(town)

    // Plinth and harbour water.
    const plinth = cyl(town, 10.7, 10.1, 0.65, steel(C.steelRight), 0, 0.32, 0, 56)
    plinth.castShadow = false
    const water = new THREE.Mesh(new THREE.CircleGeometry(10.55, 56), mat(C.harbour, { roughness: 0.55, metalness: 0.05 }))
    water.rotation.x = -Math.PI / 2
    water.position.y = 0.66
    water.receiveShadow = true
    town.add(water)

    // Sculpted land: overlapping sand drums whose tops meet as one island.
    const landMats: Mat[] = [mat(C.sandLeft), mat(C.sand), mat(C.sandRight)]
    // The main land and the east headland leave a narrow inlet between them,
    // which the bridge crosses; the drums meet again behind it.
    const land: [number, number, number][] = [
      [0.6, -2.4, 5.2],
      [8.4, -5.0, 3.0],
      [-5.4, -3.4, 3.3],
      [3.6, 3.0, 3.6],
      [-3.4, 1.6, 3.4],
    ]
    for (const [x, z, r] of land) {
      cyl(town, r, r * 1.03, 1.0, landMats, x, 1.15, z, 28)
      // Wet-sand band at the waterline: a darker shoreline stripe so the
      // coast reads against the harbour wherever the drums meet the water
      // (including the inlet the bridge crosses).
      const wet = cyl(town, r * 1.02, r * 1.06, 0.22, mat(C.sandRight), x, 0.74, z, 28)
      wet.castShadow = false
    }
    // dusty paths
    const path1 = box(town, 6.4, 0.05, 0.85, mat(C.sandLeft), 2.4, 1.67, -0.6, 0.12)
    path1.castShadow = false
    const path2 = box(town, 4.6, 0.05, 0.8, mat(C.sandLeft), -1.6, 1.67, 2.2, -0.5)
    path2.castShadow = false

    // Bridge over the inlet between the main land and the east headland.
    const bridge = new THREE.Group()
    bridge.position.set(4.9, 0, -2.4)
    town.add(bridge)
    box(bridge, 5.6, 0.22, 1.5, mat(C.paper), 0, 2.45, 0)
    cyl(bridge, 0.34, 0.4, 2.0, mat(C.galvanized), -2.2, 1.4, 0)
    cyl(bridge, 0.34, 0.4, 2.0, mat(C.galvanized), 2.2, 1.4, 0)
    const truss = steel(C.steelRight)
    for (const side of [-0.68, 0.68]) {
      beam(bridge, new THREE.Vector3(-2.7, 3.35, side), new THREE.Vector3(2.7, 3.35, side), 0.07, truss)
      beam(bridge, new THREE.Vector3(-2.7, 2.55, side), new THREE.Vector3(2.7, 2.55, side), 0.07, truss)
      for (let i = 0; i <= 4; i++) {
        const x = -2.7 + i * 1.35
        beam(bridge, new THREE.Vector3(x, 2.55, side), new THREE.Vector3(x, 3.35, side), 0.055, truss)
        if (i < 4) beam(bridge, new THREE.Vector3(x, 2.55, side), new THREE.Vector3(x + 1.35, 3.35, side), 0.045, truss)
      }
    }
    rustPatch(bridge, -1.2, 3.0, 0.78, 0.16, C.rust2)
    rustPatch(bridge, 0.8, 2.8, 0.78, 0.12, C.rust3)
    rustPatch(bridge, 2.0, 3.15, 0.78, 0.1, C.rust1)

    // Lighthouse on the west headland.
    const light = new THREE.Group()
    light.position.set(-5.6, 1.65, -3.6)
    town.add(light)
    cyl(light, 0.52, 0.72, 2.9, mat(C.paper), 0, 1.45, 0, 16)
    cyl(light, 0.6, 0.66, 0.7, mat(C.violet), 0, 1.5, 0, 16)
    cyl(light, 0.72, 0.72, 0.14, mat(C.ink), 0, 2.98, 0, 16)
    const lamp = cyl(light, 0.34, 0.34, 0.5, mat(C.zinc, { emissive: C.zinc, emissiveIntensity: 0.55 }), 0, 3.3, 0, 12)
    lamp.castShadow = false
    const lightRoof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 12), mat(C.violetRight))
    lightRoof.position.y = 3.82
    lightRoof.castShadow = true
    light.add(lightRoof)

    // Houses, workshops and the market.
    house(town, 6.4, -4.9, -0.25, C.paper, C.violet, 1.7, 2)
    house(town, 8.0, -3.4, 0.3, C.sand, C.harbourRight, 1.45, 1)
    house(town, 1.6, -4.9, 0.12, C.sand, C.violet, 1.55, 2)
    house(town, -0.6, -3.4, -0.4, C.paper, C.harbour, 1.35, 1)
    house(town, 2.6, 2.4, 0.5, C.paper, C.violetRight, 1.5, 1)
    // workshop shed near the shipyard
    const shed = new THREE.Group()
    shed.position.set(-1.4, 1.65, -0.9)
    shed.rotation.y = 0.35
    town.add(shed)
    box(shed, 2.4, 1.35, 1.7, mat(C.violet), 0, 0.68, 0)
    const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.8, 4), mat(C.violetRight))
    shedRoof.position.y = 1.75
    shedRoof.rotation.y = Math.PI / 4
    shedRoof.scale.set(1.05, 1, 0.75)
    shedRoof.castShadow = true
    shed.add(shedRoof)
    box(shed, 0.8, 0.9, 0.06, mat(C.ink), -0.5, 0.45, 0.87)
    box(shed, 0.7, 0.5, 0.06, mat(C.paper), 0.55, 0.8, 0.87)
    // market stalls with striped canopies
    for (const [mx, mz, ry] of [[5.2, 2.2, 0.2], [6.7, 3.1, -0.3]] as [number, number, number][]) {
      const stall = new THREE.Group()
      stall.position.set(mx, 1.65, mz)
      stall.rotation.y = ry
      town.add(stall)
      for (const px of [-0.75, 0.75]) for (const pz of [-0.45, 0.45]) cyl(stall, 0.05, 0.05, 1.15, mat(C.sandRight), px, 0.57, pz, 6)
      const canopy = box(stall, 1.95, 0.09, 1.3, mat(C.violetTop), 0, 1.22, 0)
      canopy.rotation.z = 0.1
      box(stall, 0.32, 0.1, 1.32, mat(C.paper), -0.4, 1.24, 0)
      box(stall, 0.32, 0.1, 1.32, mat(C.paper), 0.45, 1.26, 0)
      box(stall, 1.6, 0.5, 0.95, mat(C.sand), 0, 0.25, 0)
      for (let i = 0; i < 5; i++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(i % 2 ? C.rust1 : C.sand))
        fruit.position.set(-0.55 + i * 0.28, 0.58, (i % 2 ? 0.18 : -0.15))
        fruit.castShadow = true
        stall.add(fruit)
      }
    }

    // Shipyard: slipway, a hull going rusty, its glowing anode, and a crane
    // lifting a steel plate that is already rusting at the edges.
    const yard = new THREE.Group()
    yard.position.set(-3.1, 1.65, 1.0)
    yard.rotation.y = 0.7
    town.add(yard)
    const slip = box(yard, 4.6, 0.22, 1.7, mat(C.galvanized), 0, -0.15, 0)
    slip.rotation.z = 0.1
    for (const bx of [-1.7, -0.6, 0.6, 1.7]) box(yard, 0.4, 0.5, 1.1, mat(C.sandRight), bx, 0.22, 0)
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), steel(C.steelLeft))
    hull.scale.set(2.15, 0.78, 0.72)
    hull.position.set(-0.2, 0.95, 0)
    hull.castShadow = true
    hull.receiveShadow = true
    yard.add(hull)
    const hullDeck = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), steel(C.steelTop))
    hullDeck.rotation.x = -Math.PI / 2
    hullDeck.scale.set(2.0, 0.63, 1)
    hullDeck.position.set(-0.2, 1.28, 0)
    yard.add(hullDeck)
    rustPatch(yard, -1.4, 0.85, 0.62, 0.3, C.rust2)
    rustPatch(yard, -0.5, 0.7, 0.7, 0.38, C.rust3)
    rustPatch(yard, 0.5, 0.9, 0.66, 0.26, C.rust2)
    rustPatch(yard, 1.2, 1.05, 0.52, 0.18, C.rust1)
    rustPatch(yard, -0.9, 1.25, 0.55, 0.2, C.rust3)
    const anode = box(yard, 0.34, 0.55, 0.14, mat(C.zinc, { emissive: C.zinc, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.4 }), 1.35, 0.75, 0.6, 0.4)
    anode.castShadow = false
    // Working clutter beside the slipway: a crate stack and two barrels.
    box(yard, 0.55, 0.55, 0.55, mat(C.sandRight), 2.7, 0.28, -1.3, 0.3)
    box(yard, 0.46, 0.46, 0.46, mat(C.harbour), 2.74, 0.78, -1.28, -0.2)
    cyl(yard, 0.24, 0.28, 0.6, mat(C.violetRight), 3.35, 0.3, -0.55, 10)
    cyl(yard, 0.24, 0.28, 0.6, mat(C.harbourRight), 3.3, 0.3, -1.15, 10)

    const crane = new THREE.Group()
    crane.position.set(-4.3, 1.65, -1.1)
    crane.rotation.y = 0.9
    town.add(crane)
    box(crane, 1.1, 0.5, 1.1, mat(C.violetRight), 0, 0.25, 0)
    const craneMat = steel(C.steelRight)
    for (const px of [-0.42, 0.42]) for (const pz of [-0.42, 0.42]) beam(crane, new THREE.Vector3(px, 0.4, pz), new THREE.Vector3(px * 0.6, 3.6, pz * 0.6), 0.07, craneMat)
    beam(crane, new THREE.Vector3(0, 3.6, 0), new THREE.Vector3(2.6, 4.35, 0), 0.09, craneMat)
    beam(crane, new THREE.Vector3(0, 3.6, 0), new THREE.Vector3(-1.3, 3.95, 0), 0.08, craneMat)
    beam(crane, new THREE.Vector3(2.6, 4.35, 0), new THREE.Vector3(0, 3.65, 0), 0.03, mat(C.ink))
    beam(crane, new THREE.Vector3(2.45, 4.3, 0), new THREE.Vector3(2.45, 3.45, 0), 0.025, mat(C.ink))
    const plate = box(crane, 1.15, 0.85, 0.1, steel(C.steelLeft), 2.45, 2.95, 0)
    plate.rotation.z = 0.06
    rustPatch(crane, 2.2, 2.7, 0.08, 0.16, C.rust2)
    rustPatch(crane, 2.65, 3.2, 0.08, 0.12, C.rust3)

    // Quay with crates, barrels and bollards along the south-west water edge.
    const quay = new THREE.Group()
    quay.position.set(-4.2, 0, 3.6)
    quay.rotation.y = -0.5
    town.add(quay)
    box(quay, 5.2, 0.55, 1.5, mat(C.galvanized), 0, 0.85, 0)
    for (let i = 0; i < 5; i++) cyl(quay, 0.13, 0.17, 0.42, mat(C.ink), -2.1 + i * 1.05, 1.3, 0.62, 8)
    box(quay, 0.62, 0.62, 0.62, mat(C.violet), -1.6, 1.43, -0.25, 0.2)
    box(quay, 0.5, 0.5, 0.5, mat(C.harbour), -1.55, 2.0, -0.25, -0.15)
    box(quay, 0.55, 0.55, 0.55, mat(C.paper), -0.8, 1.4, -0.3, 0.4)
    cyl(quay, 0.26, 0.3, 0.66, mat(C.violetRight), 0.4, 1.46, -0.35, 12)
    cyl(quay, 0.26, 0.3, 0.66, mat(C.harbourRight), 1.0, 1.46, -0.2, 12)

    // Pipeline running along the east shore to a small jetty.
    const pipeMat = steel(C.steelTop)
    beam(town, new THREE.Vector3(5.6, 1.95, 0.6), new THREE.Vector3(8.4, 1.9, 2.6), 0.17, pipeMat)
    cyl(town, 0.2, 0.24, 1.3, steel(C.steelRight), 7.1, 1.3, 1.7, 10)
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 18), mat(C.rust2))
    wheel.position.set(7.1, 2.55, 1.7)
    wheel.rotation.x = 0.5
    wheel.castShadow = true
    town.add(wheel)
    box(town, 2.2, 0.3, 1.1, mat(C.galvanized), 9.1, 0.95, 3.6, -0.7)

    // Palms and shore rocks.
    palm(town, -1.2, -5.3, 2.5, 0.7)
    palm(town, 3.4, 1.4, 2.2, -0.6)
    palm(town, 8.7, -3.1, 2.6, 0.5)
    palm(town, -6.9, -0.6, 2.1, 0.8)
    palm(town, 5.9, 4.6, 2.0, -0.7)
    const rockMat = mat(C.steelRight, { flatShading: true, roughness: 1 })
    for (const [rx, rz, s] of [[-7.6, 1.6, 0.7], [-6.8, 2.6, 0.45], [0.6, 5.6, 0.55], [8.8, 0.8, 0.6], [-2.2, -6.4, 0.5]] as [number, number, number][]) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat)
      rock.position.set(rx, 0.95, rz)
      rock.scale.y = 0.62
      rock.rotation.set(rx, rz, rx * rz)
      rock.castShadow = true
      rock.receiveShadow = true
      town.add(rock)
    }

    // Boats: a sailing fishing boat, a motor boat, a canoe afloat, two beached.
    const boats: Boat[] = []
    const sailBoat = fishingBoat(town, { sail: true, hull: C.violet, trim: C.paper })
    sailBoat.position.set(-3.4, 0.62, 5.4)
    sailBoat.rotation.y = 0.85
    boats.push({ group: sailBoat, baseY: 0.62, phase: 0 })
    const motorBoat = fishingBoat(town, { sail: false, hull: C.harbourRight, trim: C.sand })
    motorBoat.position.set(3.4, 0.62, 6.9)
    motorBoat.rotation.y = -0.5
    motorBoat.scale.setScalar(0.82)
    boats.push({ group: motorBoat, baseY: 0.62, phase: 2.1 })
    const floatCanoe = canoe(town, C.harbour, C.paper)
    floatCanoe.position.set(7.3, 0.6, 5.6)
    floatCanoe.rotation.y = 2.4
    boats.push({ group: floatCanoe, baseY: 0.6, phase: 4 })
    // Channel buoys: small, static colour only, riding the same bob as boats.
    for (const [bx, bz, bc, phase] of [
      [-0.5, 7.6, C.harbourRight, 1.2],
      [7.8, 5.2, C.violet, 3.3],
      [0.8, 8.6, C.harbour, 5.1],
    ] as [number, number, number, number][]) {
      boats.push({ group: buoy(town, bx, bz, bc), baseY: 0.62, phase })
    }
    const beach1 = canoe(town, C.violet, C.paper)
    beach1.position.set(3.2, 1.72, 4.1)
    beach1.rotation.y = 0.45
    const beach2 = canoe(town, C.harbour, C.sand)
    beach2.position.set(4.7, 1.72, 4.9)
    beach2.rotation.y = 0.75

    // Ripples that widen away from the sailing boat.
    const rings: THREE.Mesh[] = []
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.66, 40),
        new THREE.MeshBasicMaterial({ color: C.spray, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(-3.4, 0.7, 5.4)
      town.add(ring)
      rings.push(ring)
    }

    // Gulls drifting over the harbour.
    const gulls = new THREE.Group()
    const gullMat = mat(C.paper)
    for (const [gx, gy, gz] of [[-2, 7.4, -1], [2.5, 8.2, -3]] as [number, number, number][]) {
      const gull = new THREE.Group()
      gull.position.set(gx, gy, gz)
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 12, Math.PI * 0.75), gullMat)
        wing.rotation.z = s > 0 ? 0.3 : Math.PI - 0.3 - Math.PI * 0.75
        wing.position.x = s * 0.42
        gull.add(wing)
      }
      gulls.add(gull)
    }
    town.add(gulls)

    const onContextLost = (e: Event) => {
      e.preventDefault()
      failRef.current()
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    // Sizing: fit the whole plinth in the stage at any aspect.
    let disposed = false
    const resize = () => {
      const w = host.clientWidth || 1
      const h = host.clientHeight || 1
      renderer.setSize(w, h)
      const aspect = w / h
      const halfH = Math.max(9.6, 12.4 / aspect)
      camera.left = -halfH * aspect
      camera.right = halfH * aspect
      camera.top = halfH
      camera.bottom = -halfH
      camera.updateProjectionMatrix()
      if (!animated) renderFrame(0)
    }

    const lookTarget = new THREE.Vector3(0, 1.2, 0)
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
    const onPointer = (e: PointerEvent) => {
      if (!finePointer || !animated) return
      const r = host.getBoundingClientRect()
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1
    }
    host.addEventListener('pointermove', onPointer)

    function renderFrame(t: number) {
      if (animated) {
        for (const b of boats) {
          b.group.position.y = b.baseY + Math.sin(t * 0.0011 + b.phase) * 0.07
          b.group.rotation.z = Math.sin(t * 0.0009 + b.phase) * 0.03
        }
        rings.forEach((ring, i) => {
          const k = ((t * 0.00016 + i / rings.length) % 1)
          ring.scale.setScalar(1 + k * 1.5)
          ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k)
        })
        gulls.position.x = Math.sin(t * 0.00022) * 1.6
        gulls.position.y = Math.sin(t * 0.0004) * 0.25
        pointer.x += (pointer.tx - pointer.x) * 0.045
        pointer.y += (pointer.ty - pointer.y) * 0.045
        camera.position.set(camBase.x + pointer.x * 1.5, camBase.y - pointer.y * 0.9, camBase.z + pointer.x * 1.5)
        camera.lookAt(lookTarget)
      }
      renderer.render(scene, camera)
    }

    let raf = 0
    let running = false
    let visible = true
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (!visible || document.hidden || disposed) return
      renderFrame(t)
    }
    const start = () => {
      if (!animated || running || disposed) return
      running = true
      raf = requestAnimationFrame(loop)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true
        if (visible) start()
        else stop()
      },
      { threshold: 0.05 },
    )
    io.observe(host)
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()
    if (animated) start()
    else renderFrame(0)

    return () => {
      disposed = true
      stop()
      io.disconnect()
      ro.disconnect()
      host.removeEventListener('pointermove', onPointer)
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        mesh.geometry?.dispose?.()
        const m = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(m)) m.forEach((x) => x.dispose())
        else m?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
    // One scene per mount; `animated` is fixed by the page's motion setting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={hostRef} className="coast-3d" data-testid="coast-3d" />
}

