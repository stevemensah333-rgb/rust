// The virtual laboratory bench as reusable procedural Three.js components — beakers,
// sample strips, a digital voltmeter, clip leads, a battery and a layered coated
// sample — in the same stylized material language as the town diorama and the landing
// miniature. Pure construction: no renderer, no React. The bench state (which metal
// stands where, what is clipped, what is selected) is applied with setState(), and
// update() eases every item toward its socket — the low-cost snap animation, no
// physics. Counts are measurable headlessly, like the diorama's.
//
// Consistent dimensions live in BENCH_DIMS; every part is built from shared unit
// geometries scaled per mesh, with materials cached by key.
import * as THREE from 'three'
import type { MetalId } from '../../content/types'
import { circuitClosed, type BenchState } from '../../mission/bench'
import { BENCH_METALS, METAL_HEX, contactFor, slotOfMetal, type BenchItemId } from './benchModel'

/** Shared dimensions (bench units ≈ centimetres). The single source for part sizes. */
export const BENCH_DIMS = {
  table: { w: 104, h: 4, d: 66 },
  beaker: { rTop: 8, rBase: 7.4, h: 17 },
  electrolyteH: 9.6,
  strip: { w: 5, d: 1.6, h: 22 },
  voltmeter: { w: 36, h: 10, d: 24 },
  battery: { r: 4.6, h: 13 },
  coated: { w: 16, d: 9 },
} as const

const SLOT_X = [-25, 25] as const
const BEAKER_Z = 4
const TRAY_Z = 24
const INSPECT_POS = new THREE.Vector3(0, 0, 13)
const HELD_POS = new THREE.Vector3(0, 11, 17)

const C = {
  backdrop: '#ece5d3',
  table: '#d9d0ba',
  tableEdge: '#637885',
  glass: '#dfeef2',
  electrolyte: '#e08a3c',
  ink: '#102a3c',
  bodyPanel: '#22384a',
  screenDark: '#0d2436',
  paper: '#f9f6ed',
  violet: '#6a4fa3',
  leadRed: '#c8632a',
  leadBlack: '#1c2f3e',
  zinc: '#3fe0c5',
  zincTop: '#c3d3dc',
  steelTop: '#b8c7d0',
  rust3: '#8a3a1c',
  tick: '#f9f6ed',
} as const

const unitBox = new THREE.BoxGeometry(1, 1, 1)
const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 20)
const beakerGeo = new THREE.CylinderGeometry(BENCH_DIMS.beaker.rTop, BENCH_DIMS.beaker.rBase, BENCH_DIMS.beaker.h, 28, 1, true)
const beakerBaseGeo = new THREE.CylinderGeometry(BENCH_DIMS.beaker.rBase, BENCH_DIMS.beaker.rBase, 0.9, 28)
const rimGeo = new THREE.TorusGeometry(BENCH_DIMS.beaker.rTop, 0.45, 8, 36)
const tickGeo = new THREE.TorusGeometry(BENCH_DIMS.beaker.rTop + 0.12, 0.14, 6, 40)
const ringGeo = new THREE.TorusGeometry(7, 0.4, 8, 44)
const jackRingGeo = new THREE.TorusGeometry(1.9, 0.45, 8, 20)

type Mat = THREE.MeshStandardMaterial
const matCache = new Map<string, Mat>()
function mat(key: string, color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): Mat {
  const found = matCache.get(key)
  if (found) return found
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts })
  matCache.set(key, m)
  return m
}
const metalMat = (m: MetalId) => mat(`metal-${m}`, METAL_HEX[m].mid, { roughness: m === 'Pb' ? 0.72 : 0.42, metalness: 0.62, emissive: C.zinc, emissiveIntensity: 0 })
const metalTopMat = (m: MetalId) => mat(`metal-top-${m}`, METAL_HEX[m].top, { roughness: 0.38, metalness: 0.55 })
const glassMat = () =>
  mat('glass', C.glass, { transparent: true, opacity: 0.28, roughness: 0.12, metalness: 0, side: THREE.DoubleSide, depthWrite: false })
const electrolyteMat = () => mat('electrolyte', C.electrolyte, { roughness: 0.3, transparent: true, opacity: 0.92 })
const leadMat = (side: 'left' | 'right') => mat(`lead-${side}`, side === 'right' ? C.leadRed : C.leadBlack, { roughness: 0.55 })
const leadLiveMat = () => mat('lead-live', '#0f7a68', { roughness: 0.45, emissive: C.zinc, emissiveIntensity: 0.4 })

function box(parent: THREE.Object3D, m: Mat | THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number): THREE.Mesh {
  const mesh = new THREE.Mesh(unitBox, m)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function cyl(parent: THREE.Object3D, m: Mat | THREE.Material, x: number, y: number, z: number, r: number, h: number, geo: THREE.BufferGeometry = unitCyl): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m)
  mesh.position.set(x, y, z)
  mesh.scale.set(r * 2, h, r * 2)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function buildTable(scene: THREE.Scene): void {
  box(scene, mat('table', C.table, { roughness: 0.95 }), 0, -BENCH_DIMS.table.h / 2, 0, BENCH_DIMS.table.w, BENCH_DIMS.table.h, BENCH_DIMS.table.d)
  box(scene, mat('table-edge', C.tableEdge, { roughness: 0.7 }), 0, -1.2, BENCH_DIMS.table.d / 2 - 0.8, BENCH_DIMS.table.w, 2.4, 1.6)
  // Backdrop panel catching the key light, so silhouettes read against paper.
  const back = box(scene, mat('backdrop', C.backdrop, { roughness: 1 }), 0, 26, -36, 170, 58, 2)
  back.castShadow = false
}

function buildBeaker(slot: 0 | 1): THREE.Group {
  const g = new THREE.Group()
  g.position.set(SLOT_X[slot], 0, BEAKER_Z)
  g.userData.slot = slot
  const wall = new THREE.Mesh(beakerGeo, glassMat())
  wall.position.y = 0.9 + BENCH_DIMS.beaker.h / 2
  wall.castShadow = false
  wall.renderOrder = 3
  g.add(wall)
  cyl(g, glassMat(), 0, 0.45, 0, BENCH_DIMS.beaker.rBase, 0.9, beakerBaseGeo).renderOrder = 3
  const rim = new THREE.Mesh(rimGeo, glassMat())
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.9 + BENCH_DIMS.beaker.h
  rim.renderOrder = 3
  g.add(rim)
  const liquid = cyl(g, electrolyteMat(), 0, 0.9 + BENCH_DIMS.electrolyteH / 2, 0, 7.0, BENCH_DIMS.electrolyteH)
  liquid.renderOrder = 1
  liquid.castShadow = false
  for (const y of [7, 10.5, 14]) {
    const tick = new THREE.Mesh(tickGeo, mat('tick', C.tick, { roughness: 0.6 }))
    tick.rotation.x = Math.PI / 2
    tick.position.y = y
    tick.renderOrder = 4
    g.add(tick)
  }
  return g
}

/** A sample strip standing on its own base (origin at the foot, +y up). */
function buildStrip(metal: MetalId): THREE.Group {
  const g = new THREE.Group()
  g.userData.itemId = metal
  const { w, d, h } = BENCH_DIMS.strip
  box(g, metalMat(metal), 0, h / 2, 0, w, h, d)
  box(g, metalTopMat(metal), 0, h + 0.7, 0, w + 0.5, 1.4, d + 0.5) // cap in the top tone
  box(g, mat('strip-grip', C.ink, { roughness: 0.6 }), 0, h - 3.4, 0, w + 0.24, 1.1, d + 0.24) // grip band near the top
  return g
}

function buildVoltmeter(): { group: THREE.Group; screen: THREE.Mesh; jackLocal: Record<'left' | 'right', THREE.Vector3> } {
  const g = new THREE.Group()
  g.position.set(0, 0, -18)
  const { w, h, d } = BENCH_DIMS.voltmeter
  for (const [fx, fz] of [[-14, -8], [14, -8], [-14, 8], [14, 8]] as const) box(g, mat('ink', C.ink, { roughness: 0.6 }), fx, 1, fz, 5, 2, 5)
  box(g, mat('body', C.tableEdge, { roughness: 0.5, metalness: 0.35 }), 0, 2 + h / 2, 0, w, h, d)
  box(g, mat('body-panel', C.bodyPanel, { roughness: 0.55 }), 0, 2 + h / 2, d / 2 + 0.3, w - 4, h - 2.4, 0.8)
  // Sloped top carrying the digital screen.
  const slope = new THREE.Group()
  slope.position.set(0, 2 + h + 0.6, 2)
  slope.rotation.x = -0.46
  g.add(slope)
  box(slope, mat('body-panel', C.bodyPanel, { roughness: 0.55 }), 0, 0, 0, w - 6, 1.4, 16)
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(23, 9.5),
    new THREE.MeshBasicMaterial({ color: C.screenDark }),
  )
  screen.rotation.x = -Math.PI / 2
  screen.position.y = 0.74
  screen.name = 'voltmeter-screen'
  slope.add(screen)
  // Terminal jacks on the front face: black left, red right.
  const jackLocal = {} as Record<'left' | 'right', THREE.Vector3>
  for (const side of ['left', 'right'] as const) {
    const x = side === 'left' ? -9 : 9
    const ringM = new THREE.Mesh(jackRingGeo, mat(`jack-${side}`, side === 'right' ? C.leadRed : C.ink, { roughness: 0.5 }))
    ringM.position.set(x, 5.2, d / 2 + 0.9)
    g.add(ringM)
    const post = cyl(g, mat('jack-post', C.steelTop, { roughness: 0.35, metalness: 0.7 }), x, 5.2, d / 2 + 1.1, 0.85, 2.4)
    post.rotation.x = Math.PI / 2
    jackLocal[side] = new THREE.Vector3(x, 5.2, d / 2 + 2.2)
  }
  // Maker's plate (blank: the reading carries the meaning, in HTML).
  box(g, mat('plate', C.paper, { roughness: 0.7 }), 0, 9.4, d / 2 + 0.75, 13, 2, 0.3)
  return { group: g, screen, jackLocal }
}

function buildBattery(): THREE.Group {
  const g = new THREE.Group()
  g.userData.itemId = 'battery'
  const { r, h } = BENCH_DIMS.battery
  cyl(g, mat('battery-body', C.paper, { roughness: 0.6 }), 0, h / 2 + 0.8, 0, r, h)
  cyl(g, mat('battery-band', C.violet, { roughness: 0.55 }), 0, h / 2 + 0.8, 0, r + 0.16, 5.2)
  cyl(g, mat('battery-base', C.ink, { roughness: 0.55 }), 0, 0.5, 0, r + 0.1, 1)
  cyl(g, mat('zinc-top', C.zincTop, { roughness: 0.35, metalness: 0.6 }), 0, h + 1.2, 0, 3.1, 1)
  cyl(g, metalTopMat('Fe'), 0, h + 2.2, 0, 1.25, 1.4)
  return g
}

/** The layered coated sample: steel / zinc coating / violet paint, stepped so the
 *  layers read, with one honest scratch of rust at the paint's edge. */
function buildCoatedSample(): THREE.Group {
  const g = new THREE.Group()
  g.userData.itemId = 'coated'
  const { w, d } = BENCH_DIMS.coated
  box(g, metalMat('Fe'), 0, 0.9, 0, w, 1.8, d)
  box(g, mat('coating-zinc', C.zincTop, { roughness: 0.5, metalness: 0.5 }), 0, 2.25, 0, w, 0.9, d)
  const paint = box(g, mat('paint-violet', C.violet, { roughness: 0.6 }), -1, 3.15, 0, w - 2, 0.9, d - 0.6)
  paint.castShadow = true
  const scratch = box(g, mat('rust3', C.rust3, { roughness: 1 }), 5.4, 3.7, 1.8, 3.2, 0.5, 2)
  scratch.rotation.y = 0.4
  return g
}

function buildLead(side: 0 | 1, jack: THREE.Vector3): { tube: THREE.Mesh; jaw: THREE.Group } {
  const name = side === 0 ? 'left' : 'right'
  const sx = SLOT_X[side]
  const sgn = side === 0 ? -1 : 1
  const pts = [
    jack.clone(),
    new THREE.Vector3(sgn * 13, 2.6, -1),
    new THREE.Vector3(sgn * 19, 7.5, 2),
    new THREE.Vector3(sx - sgn * 1.5, 16.5, BEAKER_Z),
    new THREE.Vector3(sx, 21.6, BEAKER_Z),
  ]
  const curve = new THREE.CatmullRomCurve3(pts)
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.45, 6), leadMat(name))
  tube.castShadow = true
  tube.userData.baseMat = leadMat(name)
  const jaw = new THREE.Group()
  jaw.position.set(sx, 22.4, BEAKER_Z)
  for (const zs of [-1, 1] as const) {
    const plate = box(jaw, mat('jaw', C.ink, { roughness: 0.5 }), 0, 0, zs * 1.15, 1.1, 4.4, 0.55)
    plate.rotation.x = zs * -0.14
  }
  const tip = box(jaw, leadMat(name), 0, -1.8, 0, 1.3, 1.2, 3.1)
  tip.userData.liveTip = true
  const bridge = box(jaw, mat('jaw', C.ink, { roughness: 0.5 }), 0, 2.1, 0, 1.2, 0.8, 3)
  void bridge
  return { tube, jaw }
}

export interface LabBenchStats {
  geometries: number
  materials: number
  meshes: number
}

export interface LabBenchBuild {
  scene: THREE.Scene
  items: Map<BenchItemId, THREE.Group>
  leads: Record<'left' | 'right', THREE.Mesh>
  jaws: Record<'left' | 'right', THREE.Group>
  ring: THREE.Mesh
  screenMesh: THREE.Mesh
  stats: LabBenchStats
  setState: (state: BenchState, inspectId: BenchItemId | null) => void
  /** Ease every item toward its socket (the snap). `instant` jumps — reduced motion. */
  update: (dt: number, instant?: boolean) => void
  dispose: () => void
}

interface Target {
  pos: THREE.Vector3
  quat: THREE.Quaternion
}
const quatFromEuler = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))

function trayTarget(id: BenchItemId): Target {
  if (id === 'battery') return { pos: new THREE.Vector3(46, 0, TRAY_Z), quat: quatFromEuler(0, 0.4, 0) }
  if (id === 'coated') return { pos: new THREE.Vector3(41, 0, 12), quat: quatFromEuler(0, 0.5, 0) }
  const i = BENCH_METALS.indexOf(id)
  return { pos: new THREE.Vector3(-36 + i * 12, 2.2, TRAY_Z), quat: quatFromEuler(0, 0, 0) }
}

/**
 * Builds the bench once; call setState() whenever the model changes and update(dt)
 * every frame. `screenTexture` (a CanvasTexture drawn by the renderer component)
 * replaces the blank screen material when supplied.
 */
export function buildLabBench(opts: { screenTexture?: THREE.Texture | null } = {}): LabBenchBuild {
  matCache.clear()
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(C.backdrop)

  buildTable(scene)

  const beakers = [buildBeaker(0), buildBeaker(1)]
  beakers.forEach((b) => scene.add(b))

  const { group: meter, screen, jackLocal } = buildVoltmeter()
  scene.add(meter)
  if (opts.screenTexture) {
    screen.material = new THREE.MeshBasicMaterial({ map: opts.screenTexture })
  }
  // Jack world positions (the meter group sits at z = -18, unrotated).
  const jackWorld = {
    left: jackLocal.left.clone().add(new THREE.Vector3(0, 0, -18)),
    right: jackLocal.right.clone().add(new THREE.Vector3(0, 0, -18)),
  }

  // Tray rack the strips stand in when not in use.
  box(scene, mat('rack', C.tableEdge, { roughness: 0.8 }), 0, 1.1, TRAY_Z, 82, 2.2, 9)
  BENCH_METALS.forEach((_m, i) => {
    box(scene, mat('rack-slot', C.ink, { roughness: 0.8 }), -36 + i * 12, 2.3, TRAY_Z, 6.4, 0.5, 3)
  })

  const items = new Map<BenchItemId, THREE.Group>()
  for (const m of BENCH_METALS) {
    const strip = buildStrip(m)
    items.set(m, strip)
    scene.add(strip)
  }
  const battery = buildBattery()
  items.set('battery', battery)
  scene.add(battery)
  const coated = buildCoatedSample()
  items.set('coated', coated)
  scene.add(coated)

  const leadL = buildLead(0, jackWorld.left)
  const leadR = buildLead(1, jackWorld.right)
  scene.add(leadL.tube, leadL.jaw, leadR.tube, leadR.jaw)

  // Clip snap-in: when a jaw (re)appears it pops from small to full size over ~0.18 s.
  let sceneClock = 0
  const clipSnapStart: [number, number] = [-1, -1]

  const ring = new THREE.Mesh(ringGeo, mat('ring', C.zinc, { roughness: 0.4, emissive: C.zinc, emissiveIntensity: 0.55 }))
  ring.rotation.x = Math.PI / 2
  ring.position.set(0, 0.35, INSPECT_POS.z)
  ring.visible = false
  scene.add(ring)

  const targets = new Map<BenchItemId, Target>()

  function setState(state: BenchState, inspectId: BenchItemId | null): void {
    for (const id of items.keys()) {
      let target: Target
      if (inspectId === id && (id === 'battery' || id === 'coated')) {
        target = id === 'battery'
          ? { pos: INSPECT_POS.clone().setY(0.4), quat: quatFromEuler(0, 0.3, 0) }
          : { pos: INSPECT_POS.clone().setY(0.4), quat: quatFromEuler(0, 0.15, 0) }
      } else if (id !== 'battery' && id !== 'coated') {
        const slot = slotOfMetal(state, id)
        if (slot !== null) {
          target = { pos: new THREE.Vector3(SLOT_X[slot], 1.0, BEAKER_Z), quat: quatFromEuler(0, 0, 0) }
        } else if (state.held === id) {
          target = { pos: HELD_POS.clone(), quat: quatFromEuler(-0.42, 0, 0) }
        } else {
          target = trayTarget(id)
        }
      } else {
        target = trayTarget(id)
      }
      targets.set(id, target)
    }

    // Leads, jaws, valid-contact glow.
    const closed = circuitClosed(state)
    for (const slot of [0, 1] as const) {
      const built = slot === 0 ? leadL : leadR
      const contact = contactFor(state, slot)
      if (!built.jaw.visible && contact !== 'none') clipSnapStart[slot] = sceneClock
      if (contact === 'none') clipSnapStart[slot] = -1
      built.tube.visible = contact !== 'none'
      built.jaw.visible = contact !== 'none'
      // Reversed leads (lab fruit cell): this side carries the other side's colour.
      const baseMat = state.reversed === true ? leadMat(slot === 0 ? 'right' : 'left') : built.tube.userData.baseMat
      built.tube.material = contact === 'valid' ? leadLiveMat() : baseMat
      built.jaw.traverse((o) => {
        if (o instanceof THREE.Mesh && o.userData.liveTip && contact !== 'none') {
          o.material = contact === 'valid' ? leadLiveMat() : baseMat
        }
      })
      const metal = state.slots[slot]
      if (metal !== null) metalMat(metal).emissiveIntensity = closed ? 0.16 : 0
    }

    // Selection ring sits under the held metal or the inspected item.
    const focusId = inspectId ?? (state.held as BenchItemId | null)
    if (focusId !== null && targets.has(focusId)) {
      const t = targets.get(focusId)!
      ring.position.set(t.pos.x, 0.35, t.pos.z)
      ring.visible = true
    } else {
      ring.visible = false
    }
  }

  function update(dt: number, instant = false): void {
    sceneClock += Math.max(dt, 0)
    const k = instant ? 1 : 1 - Math.exp(-9 * Math.max(dt, 0))
    for (const [id, group] of items) {
      const t = targets.get(id)
      if (!t) continue
      group.position.lerp(t.pos, k)
      group.quaternion.slerp(t.quat, k)
    }
    // Jaw snap-in pop (skipped entirely for reduced-motion/instant updates).
    for (const [slot, built] of [[0, leadL], [1, leadR]] as const) {
      const started = clipSnapStart[slot]
      if (started < 0 || instant) {
        built.jaw.scale.setScalar(1)
        clipSnapStart[slot] = -1
      } else {
        const t = (sceneClock - started) / 0.18
        if (t >= 1) {
          built.jaw.scale.setScalar(1)
          clipSnapStart[slot] = -1
        } else {
          const ease = 1 - (1 - t) * (1 - t)
          built.jaw.scale.setScalar(0.6 + 0.4 * ease)
        }
      }
    }
  }

  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  let meshes = 0
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      meshes++
      geometries.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
    }
  })

  const dispose = () => {
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    matCache.clear()
  }

  return {
    scene,
    items,
    leads: { left: leadL.tube, right: leadR.tube },
    jaws: { left: leadL.jaw, right: leadR.jaw },
    ring,
    screenMesh: screen,
    stats: { geometries: geometries.size, materials: materials.size, meshes },
    setState,
    update,
    dispose,
  }
}
