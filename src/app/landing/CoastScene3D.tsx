// The landing's 3D coast: a round cut of the same coast world the town's 3D
// view explores (src/ui/world, A04), shown like a museum model on the page.
// One fixed three-quarter camera (no orbit controls), staged lighting with
// soft shadows, and a capped pixel ratio keep it light. This module is
// lazy-loaded after storage has settled; the 2D illustration shows until it
// arrives, and if WebGL is unavailable the page keeps the illustration.
//
// Rust colours appear only on steel (the pier piles, the hull on the slipway,
// the bridge truss and pipeline), and the zinc spark once, on the anode.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { buildCoastWorld } from '../../ui/world/world'
import { addLights, aimCamera, FOV, isSoftwareRenderer, tuneRenderer } from '../../ui/world/stage'

export interface CoastScene3DProps {
  /** Gentle bobbing and parallax. Off under reduced motion: one still frame. */
  animated: boolean
  /** Called when WebGL is unavailable, so the page keeps the 2D illustration. */
  onFail: () => void
  /** Called once the first frame is drawn, so the page can drop the still poster underneath. */
  onReady?: () => void
}

/** The cut: centred on the town so all six places, the pier and the lighthouse sit inside. */
const CLIP = { x: 160, z: 116, r: 168 } as const

export default function CoastScene3D({ animated, onFail, onReady }: CoastScene3DProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const failRef = useRef(onFail)
  failRef.current = onFail
  const readyRef = useRef(onReady)
  readyRef.current = onReady

  useEffect(() => {
    const maybeHost = hostRef.current
    if (!maybeHost) return
    const host: HTMLDivElement = maybeHost

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      failRef.current()
      return
    }
    const finePointer = window.matchMedia('(pointer: fine)').matches
    const software = isSoftwareRenderer(renderer)
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5))
    tuneRenderer(renderer, !software)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(renderer.domElement)

    const world = buildCoastWorld({ clip: CLIP, lite: !finePointer || software })
    const scene = new THREE.Scene()
    scene.add(world.root)
    const centre = new THREE.Vector3(CLIP.x, 0, CLIP.z)
    const lights = addLights(scene, centre, CLIP.r * 1.05, finePointer ? 2048 : 1024)
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 4000)

    const onContextLost = (e: Event) => {
      e.preventDefault()
      failRef.current()
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    // Sizing: fit the whole disc in the stage at any aspect. The still poster
    // (CoastPoster, rendered from this scene by scripts/render-hero.mjs) is a
    // frame at the break-even aspect 1.2 / 0.74, so `object-fit: contain`
    // places it exactly where this camera draws the disc at any stage size.
    let disposed = false
    let half: number = CLIP.r
    const target = new THREE.Vector3(CLIP.x + 4, -6, CLIP.z + 12)
    const resize = () => {
      const w = host.clientWidth || 1
      const h = host.clientHeight || 1
      renderer.setSize(w, h)
      camera.aspect = w / h
      half = Math.max(CLIP.r * 0.74, (CLIP.r * 1.2) / camera.aspect)
      aimCamera(camera, target, half)
      if (!animated) renderFrame(0)
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
    const onPointer = (e: PointerEvent) => {
      if (!finePointer || !animated) return
      const r = host.getBoundingClientRect()
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1
    }
    host.addEventListener('pointermove', onPointer)

    const look = new THREE.Vector3()
    let drawn = false
    function renderFrame(t: number) {
      if (animated) {
        for (const f of world.floaters) {
          f.obj.position.y = f.baseY + Math.sin(t * 0.0011 + f.phase) * 0.35
          f.obj.rotation.z = Math.sin(t * 0.0009 + f.phase) * 0.04
        }
        pointer.x += (pointer.tx - pointer.x) * 0.045
        pointer.y += (pointer.ty - pointer.y) * 0.045
        // A small parallax drift: the camera leans with the pointer, never orbits.
        look.copy(target)
        look.x += pointer.x * 6
        look.z -= pointer.x * 4
        look.y += pointer.y * 3
        aimCamera(camera, look, half)
      }
      renderer.render(scene, camera)
      if (!drawn) {
        drawn = true
        host.dataset.ready = 'true'
        readyRef.current?.()
      }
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
      lights.dispose()
      world.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
    // One scene per mount; `animated` is fixed by the page's motion setting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={hostRef} className="coast-3d" data-testid="coast-3d" />
}
