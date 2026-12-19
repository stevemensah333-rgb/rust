// The 3D samples presentation: a tilted board of surface plates (6 families ×
// 4 coverage states from surfaceState), a glass beaker of electrolyte with sparse
// bubbles, and a shallow bath of stylised water — every effect driven by the
// quality tier and the visibility-gated ticker. Fixed camera; the canvas is
// aria-hidden decoration (the labelled legend in MaterialsShowcase carries the
// observation meaning). WebGL failure calls onFail → flat samples.
import { useEffect, useRef } from 'react'
import type * as THREE from 'three'
import { createSurfaceMaterial, createVertexTintedMaterial, disposeSurfaceMaterials, tintedPlateGeometry } from './materialFactory'
import { surfaceParams, type SurfaceParams } from './surfaceState'
import { QUALITY, createBubbles, createEffectsTicker, createStylizedWater, type SceneQuality } from './effects'

export interface MaterialsStats {
  geometries: number
  materials: number
  meshes: number
}

interface Props {
  grid: readonly (readonly SurfaceParams[])[]
  quality: SceneQuality
  /** Static/reduced-motion freeze: the ticker receives dt=0, effects hold still. */
  frozen: boolean
  onFail: () => void
  onStats?: (stats: MaterialsStats) => void
}

const TABLE_COL = '#d9d0ba'
const BACKDROP = '#ece5d3'

function buildShowcase(
  THREE: typeof import('three'),
  grid: readonly (readonly SurfaceParams[])[],
  quality: SceneQuality,
  ticker: ReturnType<typeof createEffectsTicker>,
): { scene: THREE.Scene; dispose: () => void; stats: MaterialsStats } {
  const tier = QUALITY[quality]
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(BACKDROP)

  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  const matCache = new Map<string, THREE.MeshStandardMaterial>()
  const std = (key: string, color: string, roughness = 0.9) => {
    const found = matCache.get(key)
    if (found) return found
    const m = new THREE.MeshStandardMaterial({ color, roughness })
    matCache.set(key, m)
    return m
  }
  const box = (parent: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new THREE.Mesh(unitBox, m)
    mesh.position.set(x, y, z)
    mesh.scale.set(sx, sy, sz)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  // Table and backdrop.
  box(scene, std('table', TABLE_COL, 0.95), 0, -2, 10, 156, 4, 84)
  const back = box(scene, std('backdrop', BACKDROP, 1), 0, 36, -34, 210, 84, 2)
  back.castShadow = false

  // The tilted sample board: 4 coverage states across, 6 families down.
  const board = new THREE.Group()
  board.position.set(-6, 34, -14)
  board.rotation.x = -0.16
  scene.add(board)
  box(board, std('board', '#637885', 0.8), 0, 0, 0, 98, 88, 2)
  const plateGeoShared = new THREE.BoxGeometry(20, 12, 1.2)
  grid.forEach((row, r) => {
    row.forEach((params, c) => {
      const x = -36 + c * 24
      const y = 32 - r * 14.6
      let plate: THREE.Mesh
      if (tier.plateMode === 'mask') {
        plate = new THREE.Mesh(plateGeoShared, createSurfaceMaterial(params, { maskSize: tier.maskSize }))
      } else {
        plate = new THREE.Mesh(tintedPlateGeometry(20, 12, 1.2, 10, params), createVertexTintedMaterial(params))
      }
      plate.position.set(x, y, 1.8)
      plate.castShadow = true
      plate.receiveShadow = true
      board.add(plate)
    })
  })

  // Glass beaker of electrolyte with sparse bubbles (front right).
  const beaker = new THREE.Group()
  beaker.position.set(54, 0, 20)
  scene.add(beaker)
  const glassMat = createSurfaceMaterial(surfaceParams({ kind: 'glass' }))
  const liquidMat = createSurfaceMaterial(surfaceParams({ kind: 'electrolyte', fill: 0.75 }))
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6, 13, 24, 1, true), glassMat)
  wall.position.y = 7.2
  wall.renderOrder = 3
  beaker.add(wall)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.8, 24), glassMat)
  base.position.y = 0.4
  base.renderOrder = 3
  beaker.add(base)
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.5, 8.6, 24), liquidMat)
  liquid.position.y = 5
  liquid.renderOrder = 1
  beaker.add(liquid)
  const bubbles = createBubbles({
    count: tier.bubbleCount,
    quality,
    bounds: { x0: 51, x1: 57, y0: 1.4, y1: 9.2, z0: 17, z1: 23 },
    seed: 99,
  })
  scene.add(bubbles.points)
  ticker.add((dt) => bubbles.update(dt))

  // Shallow bath of stylised water (front left) with a foam edge.
  box(scene, std('basin', '#637885', 0.8), -40, 1.7, 20, 46, 3.4, 20)
  const water = createStylizedWater({ width: 42, depth: 16, segments: tier.waterSegments, color: '#1e6fa8' })
  water.mesh.position.set(-40, 3.5, 19)
  scene.add(water.mesh)
  ticker.add((_dt, now) => water.update(now))
  const foam = box(scene, std('foam', '#bfe6ee', 0.7), -40, 3.6, 28.6, 42, 0.5, 1.6)
  foam.castShadow = false

  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  let meshes = 0
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
      meshes++
      geometries.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
    }
  })

  const dispose = () => {
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    disposeSurfaceMaterials()
    matCache.clear()
  }

  return { scene, dispose, stats: { geometries: geometries.size, materials: materials.size, meshes } }
}

export function Materials3D({ grid, quality, frozen, onFail, onStats }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frozenRef = useRef(frozen)
  frozenRef.current = frozen
  const gridRef = useRef(grid)
  gridRef.current = grid
  const onFailRef = useRef(onFail)
  onFailRef.current = onFail
  const onStatsRef = useRef(onStats)
  onStatsRef.current = onStats

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    void import('three')
      .then((THREE) => {
        if (cancelled) return
        const host = hostRef.current
        const canvas = canvasRef.current
        if (!host || !canvas) return

        let renderer: THREE.WebGLRenderer
        try {
          renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
        } catch {
          onFailRef.current()
          return
        }
        const tier = QUALITY[quality]
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.pixelRatioCap))
        renderer.shadowMap.enabled = tier.shadows
        renderer.shadowMap.type = THREE.PCFSoftShadowMap
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.12

        const ticker = createEffectsTicker()
        const build = buildShowcase(THREE, gridRef.current, quality, ticker)
        onStatsRef.current?.(build.stats)
        const scene = build.scene

        scene.add(new THREE.HemisphereLight(0xd6f0f7, 0xf2d7a0, 0.9))
        const sun = new THREE.DirectionalLight(0xfff1da, 2.2)
        sun.position.set(-55, 95, 65)
        sun.castShadow = tier.shadows
        sun.shadow.mapSize.set(tier.shadowMapSize, tier.shadowMapSize)
        Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -75, near: 10, far: 330 })
        sun.shadow.camera.updateProjectionMatrix()
        sun.shadow.bias = -0.0004
        sun.target.position.set(0, 10, 0)
        scene.add(sun, sun.target)

        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 800)
        const target = new THREE.Vector3(0, 17, 0)
        const dir = new THREE.Vector3(0.1, 0.6, 1).normalize()
        camera.position.copy(target).addScaledVector(dir, 300)
        camera.lookAt(target)

        function resize() {
          const w = host!.clientWidth || 1
          const h = host!.clientHeight || 1
          renderer.setSize(w, h, false)
          const aspect = w / h
          const halfH = Math.max(36, 82 / aspect)
          camera.left = -halfH * aspect
          camera.right = halfH * aspect
          camera.top = halfH
          camera.bottom = -halfH
          camera.updateProjectionMatrix()
        }
        const ro = new ResizeObserver(resize)
        ro.observe(host)
        resize()

        const clock = new THREE.Clock()
        let raf = 0
        let running = false
        function frame() {
          raf = requestAnimationFrame(frame)
          const dt = Math.min(clock.getDelta(), 0.05)
          // Hidden or frozen: the ticker does not advance, effects hold still.
          ticker.tick(frozenRef.current ? 0 : dt)
          renderer.render(scene, camera)
        }
        const start = () => {
          if (running) return
          running = true
          ticker.setVisible(true)
          clock.getDelta()
          cancelAnimationFrame(raf)
          raf = requestAnimationFrame(frame)
        }
        const stop = () => {
          running = false
          ticker.setVisible(false)
          cancelAnimationFrame(raf)
        }
        const io = new IntersectionObserver(
          (entries) => (entries.some((e) => e.isIntersecting) ? start() : stop()),
          { threshold: 0.02 },
        )
        io.observe(host)
        const onVisibility = () => (document.hidden ? stop() : start())
        document.addEventListener('visibilitychange', onVisibility)

        cleanup = () => {
          stop()
          ro.disconnect()
          io.disconnect()
          document.removeEventListener('visibilitychange', onVisibility)
          renderer.dispose()
          build.dispose()
        }
      })
      .catch(() => {
        if (!cancelled) onFailRef.current()
      })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [quality])

  return (
    <div className="materials-3d" ref={hostRef} data-testid="materials-3d" aria-hidden="true">
      <canvas ref={canvasRef} className="materials-3d-canvas" />
    </div>
  )
}
