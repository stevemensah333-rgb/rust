// The town diorama's renderer: a lazy Three.js/WebGL2 scene of the shared coast
// world (src/ui/world, A04) under a fixed three-quarter perspective camera. Pan by
// drag, zoom by wheel/pinch/buttons, reset to the home view. Semantics never live
// in the canvas: the six official locations are DOM pins (the same LocationPin
// as the illustrated map) projected from the 3D anchors each frame, always in
// tab order, and the canvas itself is aria-hidden decoration. If WebGL fails,
// onFail hands the town back to the illustrated map.
//
// A05: after it opens, the scene measures its own frame times (onPerf), so the
// hub can tell a device that merely has WebGL from one that runs it well.
import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { strings } from '../../content/strings'
import type { HubLocation } from '../../town/hub'
import type { InvestigationLocationId } from '../../content/investigations'
import { MEASURE_MAX_MS, measuredMedian } from '../../town/renderMode'
import { walkedLegs } from '../../town/route'
import { DEFAULT_TOWN_VISUAL, townVisualKey, type TownVisualState } from '../../town/townLook'
import { LocationPin } from '../townmap/LocationPin'
import type { CoastWorld } from '../world/world'

export interface DioramaStats {
  geometries: number
  materials: number
  meshes: number
  rustPatches: number
  triangles: number
}

export interface DioramaPerf {
  /** Median frame interval (ms) after warm-up; null when too few frames were seen. */
  medianMs: number | null
  frames: number
  software: boolean
  /** Time from mount to the first drawn frame (ms). */
  readyMs: number
}

export interface DioramaSceneProps {
  locations: readonly HubLocation[]
  selectedId: InvestigationLocationId | null
  onSelect: (id: InvestigationLocationId) => void
  /** Glide to this place; `focus.key` changes each time a glide is asked for. */
  focus: { id: InvestigationLocationId; key: number } | null
  /** Light mode: fewer plants, coarser ground, smaller shadow map. */
  lite: boolean
  onFail: () => void
  onStats?: (stats: DioramaStats) => void
  onPerf?: (perf: DioramaPerf) => void
  /** The town's look from the learner's evidence (V3.2 Task 8); the default town when missing. */
  town?: TownVisualState
}

interface DioramaApi {
  reset: () => void
  zoom: (step: number) => void
  focus: (id: InvestigationLocationId) => void
  /** Redraws the expedition route for this progress (one flag per leg). */
  route: (walked: readonly boolean[]) => void
  /** Rebuilds the world for a new town look (only called when the look changed). */
  town: (town: TownVisualState) => void
}

/** Game value: frames measured after the scene opens (the first ten are warm-up). */
const MEASURE_FRAMES = 70
/** Below this stage width (px) the pins show only their number until selected. */
const COMPACT_PX = 620

/** The home view: the whole town, framed from the sea. `half` is half the view height at the target. */
const HOME = { x: 146, z: 110, half: 98 } as const
const MIN_HALF = 26
const MAX_HALF = 170
const PAN = { minX: -40, maxX: 330, minZ: 10, maxZ: 230 } as const

export function DioramaScene({ locations, selectedId, onSelect, focus, lite, onFail, onStats, onPerf, town = DEFAULT_TOWN_VISUAL }: DioramaSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const spotRefs = useRef(new Map<string, HTMLElement>())
  const apiRef = useRef<DioramaApi | null>(null)
  const locationsRef = useRef(locations)
  locationsRef.current = locations
  const onFailRef = useRef(onFail)
  onFailRef.current = onFail
  const onStatsRef = useRef(onStats)
  onStatsRef.current = onStats
  const onPerfRef = useRef(onPerf)
  onPerfRef.current = onPerf
  const townRef = useRef(town)
  townRef.current = town
  // The look the world was last built with, so it is rebuilt only when the look changes.
  const builtTownKey = useRef<string | null>(null)
  const [ready, setReady] = useState(false)
  // Small stages show each pin's number only, and the selected pin's name.
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    const mountedAt = performance.now()

    // Keep `import('three').then((THREE) => …)` as its own call: the bundler can
    // only drop unused parts of Three.js when it sees the namespace used this way.
    const loadWorld = Promise.all([import('../world/world'), import('../world/stage'), import('../world/routeMesh')])
    void import('three').then((THREE) => loadWorld.then(([worldMod, stageMod, routeMod]) => {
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
      const software = stageMod.isSoftwareRenderer(renderer)
      renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5))
      stageMod.tuneRenderer(renderer, !software)

      // Context loss: let the browser try to restore, but tell the town at
      // once so the flat map takes over (announced, controls untouched).
      // `dead` silences the event our own dispose fires during a mode switch.
      let dead = false
      const onContextLost = (e: Event) => {
        e.preventDefault()
        if (!dead) onFailRef.current()
      }
      canvas.addEventListener('webglcontextlost', onContextLost)

      const light = lite || !finePointer || software
      let build: CoastWorld | null = worldMod.buildCoastWorld({ lite: light, town: townRef.current })
      builtTownKey.current = townVisualKey(townRef.current)
      // The expedition route: its own few meshes beside the merged world, so progress swaps materials only.
      const route = routeMod.buildExpeditionRoute()
      route.setWalked(walkedLegs(locationsRef.current.map((l) => ({ state: l.routeState }))))
      const reportStats = (world: CoastWorld) => {
        const { stats } = world
        onStatsRef.current?.({
          geometries: stats.geometries + route.stats.geometries,
          materials: stats.materials + route.stats.materials,
          meshes: stats.meshes + route.stats.meshes,
          rustPatches: stats.rustPatches,
          triangles: stats.triangles,
        })
      }
      reportStats(build)
      let anchors = build.locations
      const scene = new THREE.Scene()
      scene.add(build.root)
      scene.add(route.group)
      const removeSky = stageMod.addSky(scene, 420, 1500)
      const lights = stageMod.addLights(scene, new THREE.Vector3(build.focus.x, 0, build.focus.z), 210, light ? 1024 : 2048)

      const camera = new THREE.PerspectiveCamera(stageMod.FOV, 1, 1, 3000)
      const state = { target: new THREE.Vector3(HOME.x, 0, HOME.z), half: HOME.half as number }
      const goal = { target: state.target.clone(), half: state.half }
      let glideUntil = 0
      // Set by resize/pan/zoom/api calls; consumed by the reduced-motion
      // on-demand path in frame() below. Declared here because resize()
      // runs immediately at mount.
      let dirty = true
      // Ground directions for panning: screen right, and screen up (into the view).
      const right = new THREE.Vector3().crossVectors(stageMod.BEARING.clone().negate(), new THREE.Vector3(0, 1, 0)).setY(0).normalize()
      const forward = stageMod.BEARING.clone().negate().setY(0).normalize()
      const elevation = Math.asin(stageMod.BEARING.y)

      const clamp = () => {
        for (const t of [state.target, goal.target]) {
          t.x = Math.min(PAN.maxX, Math.max(PAN.minX, t.x))
          t.z = Math.min(PAN.maxZ, Math.max(PAN.minZ, t.z))
        }
        goal.half = Math.min(MAX_HALF, Math.max(MIN_HALF, goal.half))
      }

      function resize() {
        const w = host!.clientWidth || 1
        const h = host!.clientHeight || 1
        renderer.setSize(w, h, false)
        setCompact(w < COMPACT_PX || h < 420)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        dirty = true
      }
      const ro = new ResizeObserver(resize)
      ro.observe(host)
      resize()

      // Narrow screens see less of the width, so they frame from a little further back.
      const fitHalf = (half: number) => {
        const aspect = (host!.clientWidth || 1) / (host!.clientHeight || 1)
        // Fit the town's width (about 300 units across the six places and their buildings) on narrow screens.
        return aspect < 1.55 ? Math.min(half * 2.4, Math.max(half, (half * 1.55) / aspect)) : half
      }
      const placeCamera = () => stageMod.aimCamera(camera, state.target, fitHalf(state.half))

      const projected = new THREE.Vector3()
      function placeHotspots() {
        if (!build) return
        const w = host!.clientWidth
        const h = host!.clientHeight
        for (const loc of locationsRef.current) {
          const el = spotRefs.current.get(loc.locationId)
          const anchor = anchors.get(loc.locationId)
          if (!el || !anchor) continue
          projected.copy(anchor).project(camera)
          const x = ((projected.x + 1) / 2) * w
          const y = ((1 - projected.y) / 2) * h
          // Keep the whole label on the stage: a pin near the edge slides inward (its stem still points down).
          const half = el.offsetWidth / 2
          const cx = Math.min(w - half - 6, Math.max(half + 6, x))
          el.style.left = `${cx.toFixed(1)}px`
          el.style.top = `${y.toFixed(1)}px`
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
        placeCamera()
        const t = clock.getElapsedTime()
        if (build && !reducedNow) {
          for (const f of build.floaters) {
            f.obj.position.y = f.baseY + Math.sin(t * 1.1 + f.phase) * 0.35
            f.obj.rotation.z = Math.sin(t * 0.9 + f.phase) * 0.045
          }
        }
        placeHotspots()
        renderer.render(scene, camera)
      }
      // Frame measurement: MEASURE_FRAMES consecutive frames once the scene
      // first draws (drawn even under reduced motion; the camera is still).
      const intervals: number[] = []
      let lastAt = 0
      let measuring = true
      let firstDrawAt = 0
      let measureFrom = 0
      function frame(now: number) {
        raf = requestAnimationFrame(frame)
        if (measuring) {
          if (lastAt > 0) intervals.push(now - lastAt)
          else measureFrom = now
          lastAt = now
          // Enough frames, or out of time: a very slow device must not keep the learner waiting to find out.
          if (intervals.length >= MEASURE_FRAMES || (intervals.length >= 3 && now - measureFrom > MEASURE_MAX_MS)) {
            measuring = false
            onPerfRef.current?.({ medianMs: measuredMedian(intervals), frames: intervals.length, software, readyMs: Math.round(firstDrawAt - mountedAt) })
          }
        } else if (reducedNow) {
          if (!dirty) return
          dirty = false
        }
        renderFrame()
        if (firstDrawAt === 0) firstDrawAt = performance.now()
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
        // A hidden tab pauses frames: start the measurement again when it returns.
        lastAt = 0
        intervals.length = 0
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
        // Screen→ground: drag right moves the land right; drag down pulls the far side closer.
        const h = host!.clientHeight || 1
        const scale = (fitHalf(state.half) * 2) / h
        goal.target.addScaledVector(right, -dx * scale)
        goal.target.addScaledVector(forward, (dy * scale) / Math.sin(elevation))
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
          const anchor = anchors.get(id)
          if (!anchor) return
          goal.target.set(anchor.x, 0, anchor.z)
          goal.half = Math.max(MIN_HALF, Math.min(goal.half, 70))
          glideUntil = performance.now() + 4000
          dirty = true
        },
        route: (walked) => {
          route.setWalked(walked)
          dirty = true
        },
        town: (next) => {
          // The learner's evidence changed the town's look: build the new world, then swap it in.
          const fresh = worldMod.buildCoastWorld({ lite: light, town: next })
          if (build) {
            scene.remove(build.root)
            build.dispose()
          }
          build = fresh
          scene.add(fresh.root)
          anchors = fresh.locations
          builtTownKey.current = townVisualKey(next)
          reportStats(fresh)
          dirty = true
        },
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
        lights.dispose()
        removeSky()
        renderer.dispose()
        renderer.forceContextLoss()
        route.dispose()
        build?.dispose()
        build = null
        apiRef.current = null
        setReady(false)
      }
    }))

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [lite])

  // Glide to a place the learner picked from the list.
  const focusId = focus?.id
  const focusKey = focus?.key
  useEffect(() => {
    if (focusId && ready) apiRef.current?.focus(focusId)
  }, [focusId, focusKey, ready])

  // The town's look changed (a new decision or lab in this learner's evidence): rebuild the world once.
  const townKey = townVisualKey(town)
  useEffect(() => {
    if (ready && builtTownKey.current !== townKey) apiRef.current?.town(townRef.current)
  }, [townKey, ready])

  // Progress changed: swap the route legs' look (walked or ahead), no rebuild.
  const walkedKey = walkedLegs(locations.map((l) => ({ state: l.routeState }))).join(',')
  useEffect(() => {
    if (ready) apiRef.current?.route(walkedKey.split(',').map((v) => v === 'true'))
  }, [walkedKey, ready])

  const setSpot = (id: string) => (el: HTMLElement | null) => {
    if (el) spotRefs.current.set(id, el)
    else spotRefs.current.delete(id)
  }

  return (
    <div className="town-diorama" ref={hostRef} data-testid="town-diorama" data-ready={ready || undefined}>
      <canvas ref={canvasRef} className="town-diorama-canvas" aria-hidden="true" />
      <div className="town-diorama-hotspots">
        {locations.map((loc) => (
          <LocationPin key={loc.locationId} ref={setSpot(loc.locationId)} location={loc} selected={loc.locationId === selectedId} compact={compact} onSelect={onSelect} />
        ))}
      </div>
      <div className="town-diorama-controls">
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.zoom(0.8)} aria-label={strings.townHub.zoomIn}>
          +
        </button>
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.zoom(1.25)} aria-label={strings.townHub.zoomOut}>
          −
        </button>
        <button type="button" className="town-diorama-btn" onClick={() => apiRef.current?.reset()} aria-label={strings.townHub.resetView}>
          ⌂
        </button>
      </div>
      <p className="town-diorama-hint" aria-hidden="true">
        {strings.townHub.hint3d}
      </p>
    </div>
  )
}
