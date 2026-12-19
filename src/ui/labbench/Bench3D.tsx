// The 3D bench presentation: a fixed-camera close-up rendered with lazy Three.js.
// The camera never moves (no orbit) — what changes is the bench state applied to
// the reusable parts in labbenchScene, eased by the snap animation. The canvas is
// aria-hidden decoration: the inventory, slots, clips and reading are real HTML in
// BenchControls, shared with the flat presentation. WebGL failure calls onFail so
// the flat bench takes over.
import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import type { BenchState } from '../../mission/bench'
import { useReducedMotion } from '../sky/SkyLayer'
import { buildLabBench, type LabBenchBuild, type LabBenchStats } from './labbenchScene'
import type { BenchItemId } from './benchModel'

interface Props {
  state: BenchState
  inspectId: BenchItemId | null
  reading: number | null
  onFail: () => void
  onStats?: (stats: LabBenchStats) => void
}

const SCREEN_W = 512
const SCREEN_H = 212

function drawScreen(canvas: HTMLCanvasElement, reading: number | null): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0d2436'
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
  ctx.strokeStyle = 'rgba(191,230,238,0.16)'
  ctx.lineWidth = 1
  for (let x = 32; x < SCREEN_W; x += 64) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, SCREEN_H)
    ctx.stroke()
  }
  for (let y = 36; y < SCREEN_H; y += 44) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(SCREEN_W, y)
    ctx.stroke()
  }
  ctx.fillStyle = '#3fe0c5'
  ctx.font = '700 34px ui-monospace, monospace'
  ctx.textAlign = 'left'
  ctx.fillText('DC', 22, 44)
  ctx.font = '700 104px ui-monospace, monospace'
  ctx.textAlign = 'right'
  ctx.fillText(reading === null ? '—' : reading.toFixed(2), SCREEN_W - 86, SCREEN_H / 2 + 40)
  ctx.textAlign = 'left'
  ctx.font = '700 52px ui-monospace, monospace'
  ctx.fillText('V', SCREEN_W - 68, SCREEN_H / 2 + 40)
}

export function Bench3D({ state, inspectId, reading, onFail, onStats }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const buildRef = useRef<LabBenchBuild | null>(null)
  const textureRef = useRef<{ canvas: HTMLCanvasElement; texture: THREE.Texture } | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  const inspectRef = useRef(inspectId)
  inspectRef.current = inspectId
  const readingRef = useRef(reading)
  readingRef.current = reading
  const onFailRef = useRef(onFail)
  onFailRef.current = onFail
  const onStatsRef = useRef(onStats)
  onStatsRef.current = onStats
  const [ready, setReady] = useState(false)
  const reduced = useReducedMotion()
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced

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
        const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? true
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5))
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFSoftShadowMap
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.12

        const screenCanvas = document.createElement('canvas')
        screenCanvas.width = SCREEN_W
        screenCanvas.height = SCREEN_H
        drawScreen(screenCanvas, readingRef.current)
        const screenTexture = new THREE.CanvasTexture(screenCanvas)
        screenTexture.colorSpace = THREE.SRGBColorSpace
        textureRef.current = { canvas: screenCanvas, texture: screenTexture }

        const build = buildLabBench({ screenTexture })
        buildRef.current = build
        onStatsRef.current?.(build.stats)
        build.setState(stateRef.current, inspectRef.current)
        build.update(0, true)
        const scene = build.scene

        scene.add(new THREE.HemisphereLight(0xd6f0f7, 0xf2d7a0, 0.9))
        const sun = new THREE.DirectionalLight(0xfff1da, 2.2)
        sun.position.set(-45, 75, 55)
        sun.castShadow = true
        sun.shadow.mapSize.set(1024, 1024)
        Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 260 })
        sun.shadow.camera.updateProjectionMatrix()
        sun.shadow.bias = -0.0004
        scene.add(sun, sun.target)

        // Fixed close-up camera: high front, slight azimuth for depth. Never orbits.
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600)
        const target = new THREE.Vector3(0, 7, 2)
        const dir = new THREE.Vector3(0.24, 0.74, 1).normalize()
        camera.position.copy(target).addScaledVector(dir, 220)
        camera.lookAt(target)

        function resize() {
          const w = host!.clientWidth || 1
          const h = host!.clientHeight || 1
          renderer.setSize(w, h, false)
          const aspect = w / h
          const halfH = Math.max(31, 57 / aspect)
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
          build.update(dt, reducedRef.current)
          if (!reducedRef.current && build.ring.visible) {
            const s = 1 + 0.05 * Math.sin(clock.elapsedTime * 2.6)
            build.ring.scale.set(s, s, 1)
          }
          renderer.render(scene, camera)
        }
        const start = () => {
          if (running) return
          running = true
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
        setReady(true)

        cleanup = () => {
          stop()
          ro.disconnect()
          io.disconnect()
          document.removeEventListener('visibilitychange', onVisibility)
          renderer.dispose()
          build.dispose()
          screenTexture.dispose()
          buildRef.current = null
          textureRef.current = null
          setReady(false)
        }
      })
      .catch(() => {
        if (!cancelled) onFailRef.current()
      })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  // Apply model changes to the parts (positions ease in update()).
  useEffect(() => {
    buildRef.current?.setState(state, inspectId)
  }, [state, inspectId, ready])

  // Redraw the digital screen whenever the reading changes.
  useEffect(() => {
    const t = textureRef.current
    if (!t) return
    drawScreen(t.canvas, reading)
    t.texture.needsUpdate = true
  }, [reading, ready])

  return (
    <div className="labbench-3d" ref={hostRef} data-testid="labbench-3d" data-ready={ready || undefined} aria-hidden="true">
      <canvas ref={canvasRef} className="labbench-3d-canvas" />
    </div>
  )
}
