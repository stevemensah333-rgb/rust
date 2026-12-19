// Cheap, capped effects for procedural scenes: quality tiers (Lite 3D / Standard),
// a visibility-gated ticker, sparse bubbles and stylised water. Nothing here runs
// while its scene is hidden — the ticker simply does not advance — and reduced
// motion is the caller's tick(0), which freezes bubbles and water in place.
// No fluid simulation, no postprocessing, no external assets.
import * as THREE from 'three'

export type SceneQuality = 'lite' | 'standard'

export interface QualitySettings {
  pixelRatioCap: number
  shadows: boolean
  shadowMapSize: number
  bubbleCount: number
  waterSegments: number
  maskSize: number
  /** 'vertex' = Lite tinted plates; 'mask' = Standard canvas masks. */
  plateMode: 'vertex' | 'mask'
}

export const QUALITY: Record<SceneQuality, QualitySettings> = {
  lite: {
    pixelRatioCap: 1,
    shadows: false,
    shadowMapSize: 512,
    bubbleCount: 26,
    waterSegments: 12,
    maskSize: 64,
    plateMode: 'vertex',
  },
  standard: {
    pixelRatioCap: 2,
    shadows: true,
    shadowMapSize: 1024,
    bubbleCount: 90,
    waterSegments: 26,
    maskSize: 128,
    plateMode: 'mask',
  },
}

export interface EffectsTicker {
  add: (fn: (dt: number, now: number) => void) => void
  setVisible: (visible: boolean) => void
  visible: () => boolean
  /** Advances effects by dt seconds. Returns false (and does nothing) while hidden. */
  tick: (dt: number) => boolean
  now: () => number
}

/**
 * The effects clock. `tick(dt)` is the only way time passes: while hidden it is a
 * no-op, so bubbles/water freeze exactly where they were — the scene-hidden stop
 * is verifiable without a browser (see effects.test.ts).
 */
export function createEffectsTicker(): EffectsTicker {
  const fns: ((dt: number, now: number) => void)[] = []
  let isVisible = true
  let now = 0
  return {
    add: (fn) => {
      fns.push(fn)
    },
    setVisible: (v) => {
      isVisible = v
    },
    visible: () => isVisible,
    tick: (dt) => {
      if (!isVisible) return false
      const step = Math.max(0, dt)
      now += step
      for (const fn of fns) fn(step, now)
      return true
    },
    now: () => now,
  }
}

export interface BubbleBounds {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
}

function bubbleSprite(): THREE.Texture | null {
  try {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
    grad.addColorStop(0, 'rgba(223,243,247,0.12)')
    grad.addColorStop(0.75, 'rgba(223,243,247,0.35)')
    grad.addColorStop(1, 'rgba(223,243,247,0.85)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(32, 32, 30, 0, Math.PI * 2)
    ctx.fill()
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  } catch {
    return null
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Sparse bubbles rising inside a volume (electrolyte, water). The count is capped
 * by the quality tier; each bubble rises at its own seeded speed and wraps to the
 * bottom. `update(dt)` only moves them when the ticker advances.
 */
export function createBubbles(opts: {
  count: number
  quality: SceneQuality
  bounds: BubbleBounds
  seed?: number
}): { points: THREE.Points; update: (dt: number) => void; readonly count: number } {
  const count = Math.max(0, Math.min(Math.round(opts.count), QUALITY[opts.quality].bubbleCount))
  const { x0, x1, y0, y1, z0, z1 } = opts.bounds
  const rnd = mulberry32(opts.seed ?? 1234)
  const positions = new Float32Array(count * 3)
  const speeds = new Float32Array(count)
  const phases = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = x0 + rnd() * (x1 - x0)
    positions[i * 3 + 1] = y0 + rnd() * (y1 - y0)
    positions[i * 3 + 2] = z0 + rnd() * (z1 - z0)
    speeds[i] = 1.2 + rnd() * 2.2
    phases[i] = rnd() * Math.PI * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage))
  const sprite = bubbleSprite()
  const mat = new THREE.PointsMaterial({
    size: 1.5,
    transparent: true,
    opacity: 0.85,
    color: '#dff3f7',
    depthWrite: false,
    ...(sprite ? { map: sprite } : {}),
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  let t = 0
  const update = (dt: number) => {
    if (dt <= 0 || count === 0) return
    t += dt
    const span = y1 - y0
    for (let i = 0; i < count; i++) {
      let y = positions[i * 3 + 1]! + speeds[i]! * dt
      if (span > 0) y = y0 + (((y - y0) % span) + span) % span
      positions[i * 3 + 1] = y
      positions[i * 3] = positions[i * 3]! + Math.sin(t * 1.7 + phases[i]!) * 0.01
    }
    geo.getAttribute('position').needsUpdate = true
  }
  return { points, update, count }
}

/**
 * Stylised water: a low-segment plane whose vertices lap gently, driven by the
 * effects clock (`setY(t)`). At t frozen (hidden/static) the surface is still.
 */
export function createStylizedWater(opts: {
  width: number
  depth: number
  segments: number
  color?: string
}): { mesh: THREE.Mesh; update: (t: number) => void } {
  const geo = new THREE.PlaneGeometry(opts.width, opts.depth, opts.segments, opts.segments)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? '#1e6fa8',
    roughness: 0.35,
    metalness: 0.05,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  const pos = geo.getAttribute('position')
  const baseX = new Float32Array(pos.count)
  const baseZ = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    baseX[i] = pos.getX(i)
    baseZ[i] = pos.getZ(i)
  }
  const update = (t: number) => {
    for (let i = 0; i < pos.count; i++) {
      const x = baseX[i]!
      const z = baseZ[i]!
      pos.setY(i, 0.14 * Math.sin(x * 0.32 + t * 1.25) + 0.1 * Math.sin(z * 0.45 - t * 0.85))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  update(0)
  return { mesh, update }
}
