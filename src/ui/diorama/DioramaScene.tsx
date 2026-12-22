// The town diorama's renderer: a lazy Three.js/WebGL2 scene with a fixed isometric
// orthographic camera. Pan by drag, zoom by wheel/pinch/buttons, reset to the home
// view. Semantics never live in the canvas: structure navigation is DOM hotspots
// projected from the 3D anchors each frame (keyboard-first, always in tab order),
// and the canvas itself is aria-hidden decoration. If WebGL fails, onFail renders
// the retained 2D town instead.
import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { strings } from '../../content/strings'
import type { StructureView } from '../../town/townState'
import { sound } from '../../audio/sound'
import { useReducedMotion } from '../sky/SkyLayer'
import { buildDiorama, WORLD, type DioramaBuild } from './dioramaScene'

export interface DioramaStats {
  geometries: number
  materials: number
  meshes: number
  rustPatches: number
}

export interface DioramaSceneProps {
  views: readonly StructureView[]
  /** Structure that just restored (zinc pulse). */
  glintId: string | null
  /** Structure to centre on (returning from its mission). */
  focusId: string | null
  onFail: () => void
  onComingSoon?: (view: StructureView) => void
  onStats?: (stats: DioramaStats) => void
}

interface DioramaApi {
  reset: () => void
  zoom: (step: number) => void
  focus: (id: string) => void
  pulse: (id: string) => void
}

/** Isometric bearing shared with the landing miniature and the 2D town. */
const CAM_DIR = { x: 1, y: 0.82, z: 1 } as const
const HOME = { x: 104, z: 78, half: 150 } as const
const MIN_HALF = 34
const MAX_HALF = 200

export function DioramaScene({ views, glintId, focusId, onFail, onComingSoon, onStats }: DioramaSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const spotRefs = useRef(new Map<string, HTMLElement>())
  const apiRef = useRef<DioramaApi | null>(null)
  const viewsRef = useRef(views)
  viewsRef.current = views
  const onFailRef = useRef(onFail)
  onFailRef.current = onFail
  const onStatsRef = useRef(onStats)
  onStatsRef.current = onStats
  const [ready, setReady] = useState(false)
  const reduced = useReducedMotion()

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    void import('three').then((THREE) => {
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
      const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? true
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5))
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.12

      // Context loss: let the browser try to restore, but tell the town at
      // once so the flat map takes over (announced, controls untouched).
      // `dead` silences the event our own dispose fires during a mode switch.
      let dead = false
      const onContextLost = (e: Event) => {
        e.preventDefault()
        if (!dead) onFailRef.current()
      }
      canvas.addEventListener('webglcontextlost', onContextLost)

      let build: DioramaBuild | null = buildDiorama(viewsRef.current)
      onStatsRef.current?.(build.stats)
      const scene = build.scene

      scene.add(new THREE.HemisphereLight(0xd6f0f7, 0xf2d7a0, 0.88))
      const sun = new THREE.DirectionalLight(0xfff1da, 2.2)
      sun.position.set(-90, 130, 40)
      sun.castShadow = true
      sun.shadow.mapSize.set(1024, 1024)
      Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 420 })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.bias = -0.0004
      sun.target.position.set(104, 0, 80)
      scene.add(sun, sun.target)

      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1200)
      const state = { target: new THREE.Vector3(HOME.x, 0, HOME.z), half: HOME.half as number }
      const goal = { target: state.target.clone(), half: state.half }
      let glideUntil = 0
      // Set by resize/pan/zoom/api calls; consumed by the reduced-motion
      // on-demand path in frame() below. Declared here because resize()
      // runs immediately at mount.
      let dirty = true

      const clamp = () => {
        for (const t of [state.target, goal.target]) {
          t.x = Math.min(WORLD.max - 10, Math.max(WORLD.min + 10, t.x))
          t.z = Math.min(230, Math.max(6, t.z))
        }
        goal.half = Math.min(MAX_HALF, Math.max(MIN_HALF, goal.half))
      }

      function resize() {
        const w = host!.clientWidth || 1
        const h = host!.clientHeight || 1
        renderer.setSize(w, h, false)
        const aspect = w / h
        camera.left = -state.half * aspect
        camera.right = state.half * aspect
        camera.top = state.half
        camera.bottom = -state.half
        camera.updateProjectionMatrix()
        dirty = true
      }
      const ro = new ResizeObserver(resize)
      ro.observe(host)
      resize()

      const placeCamera = () => {
        const dir = new THREE.Vector3(CAM_DIR.x, CAM_DIR.y, CAM_DIR.z).normalize()
        camera.position.copy(state.target).addScaledVector(dir, 520)
        camera.lookAt(state.target)
      }

      const projected = new THREE.Vector3()
      function placeHotspots() {
        if (!build) return
        const w = host!.clientWidth
        const h = host!.clientHeight
        for (const view of viewsRef.current) {
          const el = spotRefs.current.get(view.structure.id)
          const anchor = build.anchors.get(view.structure.id)
          if (!el || !anchor) continue
          projected.copy(anchor).project(camera)
          const x = ((projected.x + 1) / 2) * w
          const y = ((1 - projected.y) / 2) * h
          el.style.transform = `translate(-50%, -135%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
          const behind = projected.z >= 1 || projected.z <= -1
          el.style.opacity = behind ? '0' : '1'
          el.style.pointerEvents = behind ? 'none' : 'auto'
        }
      }

      const clock = new THREE.Clock()
      let raf = 0
      let running = false
      const reducedNow = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      // Reduced motion renders on demand only (like the landing miniature's
      // still frame): the loop stays alive but skips drawing while nothing
      // changed, and the ambient bobbing rests. Measured idle cost of the
      // continuous loop was a full core.
      function renderFrame() {
        clamp()
        if (performance.now() < glideUntil) {
          const k = reducedNow ? 1 : 0.09
          state.target.lerp(goal.target, k)
          state.half += (goal.half - state.half) * k
          if (state.target.distanceTo(goal.target) < 0.4 && Math.abs(state.half - goal.half) < 0.4) {
            state.target.copy(goal.target)
            state.half = goal.half
            glideUntil = 0
          }
        } else {
          state.target.copy(goal.target)
          state.half = goal.half
        }
        const w = host!.clientWidth || 1
        const h = host!.clientHeight || 1
        const aspect = w / h
        camera.left = -state.half * aspect
        camera.right = state.half * aspect
        camera.top = state.half
        camera.bottom = -state.half
        camera.updateProjectionMatrix()
        placeCamera()
        const t = clock.getElapsedTime()
        if (build && !reducedNow) {
          for (const f of build.floaters) {
            if (f.mode === 'bob') {
              f.obj.position.y = f.baseY + Math.sin(t * 1.1 + f.phase) * 0.35
              f.obj.rotation.z = Math.sin(t * 0.9 + f.phase) * 0.045
            }
          }
        }
        placeHotspots()
        renderer.render(scene, camera)
      }
      function frame() {
        raf = requestAnimationFrame(frame)
        if (reducedNow) {
          if (!dirty) return
          dirty = false
        }
        renderFrame()
      }
      const start = () => {
        if (running) return
        running = true
        dirty = true
        clock.getDelta()
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(frame)
      }
      const stop = () => {
        running = false
        cancelAnimationFrame(raf)
      }
      const io = new IntersectionObserver(
        (entries) => (entries.some((e) => e.isIntersecting) ? start() : stop()),
        { threshold: 0.02 },
      )
      io.observe(host)
      const onVisibility = () => (document.hidden ? stop() : start())
      document.addEventListener('visibilitychange', onVisibility)

      // Pointer pan + pinch zoom on the canvas (the hotspots stay native controls).
      const pointers = new Map<number, { x: number; y: number }>()
      let pinchDist = 0
      const onPointerDown = (e: PointerEvent) => {
        canvas.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()] as unknown as [{ x: number; y: number }, { x: number; y: number }]
          pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
        }
        glideUntil = 0
      }
      const onPointerMove = (e: PointerEvent) => {
        const prev = pointers.get(e.pointerId)
        if (!prev) return
        const dx = e.clientX - prev.x
        const dy = e.clientY - prev.y
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()] as unknown as [{ x: number; y: number }, { x: number; y: number }]
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (pinchDist > 0 && d > 0) goal.half = (goal.half * pinchDist) / d
          pinchDist = d
          dirty = true
          return
        }
        // Screen→ground for the iso bearing: right = +x/+z diagonally, up = −x/−z.
        const w = host!.clientWidth || 1
        const scale = (state.half * 2) / w
        goal.target.x -= (dx - dy) * 0.7071 * scale
        goal.target.z -= (dx + dy) * 0.7071 * scale
        dirty = true
      }
      const onPointerUp = (e: PointerEvent) => {
        pointers.delete(e.pointerId)
        if (pointers.size < 2) pinchDist = 0
      }
      const onWheel = (e: WheelEvent) => {
        e.preventDefault()
        goal.half *= Math.exp(e.deltaY * 0.0012)
        glideUntil = 0
        dirty = true
      }
      canvas.addEventListener('pointerdown', onPointerDown)
      canvas.addEventListener('pointermove', onPointerMove)
      canvas.addEventListener('pointerup', onPointerUp)
      canvas.addEventListener('pointercancel', onPointerUp)
      canvas.addEventListener('wheel', onWheel, { passive: false })

      const pulse = (id: string) => {
        if ((window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)) return
        const anchor = build?.anchors.get(id as never)
        if (!anchor) return
        const mat = new THREE.MeshBasicMaterial({ color: 0x3fe0c5, transparent: true, opacity: 0.95, depthWrite: false })
        const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.7, 40), mat)
        ring.rotation.x = -Math.PI / 2
        ring.position.set(anchor.x, WORLD.landY + 0.5, anchor.z)
        scene.add(ring)
        const startAt = performance.now()
        const tick = () => {
          const p = (performance.now() - startAt) / 1400
          if (p >= 1) {
            scene.remove(ring)
            ring.geometry.dispose()
            mat.dispose()
            return
          }
          ring.scale.setScalar(1 + p * 3.2)
          mat.opacity = 0.95 * (1 - p)
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }

      apiRef.current = {
        reset: () => {
          goal.target.set(HOME.x, 0, HOME.z)
          goal.half = HOME.half
          glideUntil = performance.now() + 4000
          dirty = true
        },
        zoom: (step) => {
          goal.half *= step
          dirty = true
        },
        focus: (id) => {
          const anchor = build?.anchors.get(id as never)
          if (!anchor) return
          goal.target.set(anchor.x, 0, anchor.z)
          goal.half = Math.max(MIN_HALF, Math.min(goal.half, 92))
          glideUntil = performance.now() + 4000
          dirty = true
        },
        pulse,
      }
      setReady(true)

      cleanup = () => {
        dead = true
        stop()
        ro.disconnect()
        io.disconnect()
        document.removeEventListener('visibilitychange', onVisibility)
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.removeEventListener('pointermove', onPointerMove)
        canvas.removeEventListener('pointerup', onPointerUp)
        canvas.removeEventListener('pointercancel', onPointerUp)
        canvas.removeEventListener('wheel', onWheel)
        canvas.removeEventListener('webglcontextlost', onContextLost)
        renderer.dispose()
        renderer.forceContextLoss()
        build?.dispose()
        build = null
        apiRef.current = null
        setReady(false)
      }
    })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [views])

  // Glide to a restored structure when returning from its mission.
  useEffect(() => {
    if (focusId) apiRef.current?.focus(focusId)
  }, [focusId, ready])

  // Zinc pulse on the just-restored place (skipped under reduced motion).
  useEffect(() => {
    if (glintId && ready && !reduced) apiRef.current?.pulse(glintId)
  }, [glintId, ready, reduced])

  const setSpot = (id: string) => (el: HTMLElement | null) => {
    if (el) spotRefs.current.set(id, el)
    else spotRefs.current.delete(id)
  }

  return (
    <div className="town-diorama" ref={hostRef} data-testid="town-diorama" data-ready={ready || undefined}>
      <canvas ref={canvasRef} className="town-diorama-canvas" aria-hidden="true" />
      <div className="town-diorama-hotspots">
        {views.map((view) => {
          const { structure, name, status, label, href } = view
          const cls = `town-diorama-hotspot${status === 'solved' ? ' is-restored' : ''}${glintId === structure.id ? ' is-glint' : ''}`
          // The visible label is the accessible name (no aria-label override), so the
          // status line shows only the status, not "<name>. <status>" a second time.
          const statusText = status === 'solved' ? strings.town.restored(name) : label.replace(`${name}. `, '')
          const body = (
            <>
              <span className="town-diorama-hotspot-name">{name}</span>
              <span className="town-diorama-hotspot-status">{statusText}</span>
            </>
          )
          return href ? (
            <a key={structure.id} href={href} className={cls} onClick={() => sound.play('click')} ref={setSpot(structure.id)}>
              {body}
            </a>
          ) : (
            <button
              key={structure.id}
              type="button"
              className={cls}
              onClick={() => onComingSoon?.(view)}
              ref={setSpot(structure.id) as never}
            >
              {body}
            </button>
          )
        })}
      </div>
      <div className="town-diorama-controls">
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.zoom(0.8)} aria-label={strings.diorama.zoomIn}>
          +
        </button>
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.zoom(1.25)} aria-label={strings.diorama.zoomOut}>
          −
        </button>
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.reset()} aria-label={strings.diorama.resetView}>
          ⌂
        </button>
      </div>
      <p className="town-diorama-hint" aria-hidden="true">
        {strings.diorama.hint}
      </p>
    </div>
  )
}
