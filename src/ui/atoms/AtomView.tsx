// The atom view (design §4 step 5, §9): the corrosion cell drawn on a canvas,
// with the labels as real HTML on top so they can be read and translated.
// It fills its parent. Rust colours show only metal ions leaving (corrosion).
import { useEffect, useRef } from 'react'
import type { MetalId } from '../../content/types'
import { strings } from '../../content/strings'
import { createAtomModel, ionCharge, SCENE, stepAtomModel, type AtomModel, type Particle } from './atomModel'
import './atoms.css'

interface Props {
  anode: MetalId
  cathode: MetalId | null
  reducedMotion: boolean
  /** Accessible name for the whole picture. */
  label: string
}

const STILL_SECONDS = 14

function drawScene(ctx: CanvasRenderingContext2D, w: number, h: number, m: AtomModel, css: CSSStyleDeclaration, t: number) {
  const c = (name: string) => css.getPropertyValue(name).trim()
  const u = Math.min(w, h * 1.4) // base unit for radii
  const X = (x: number) => x * w
  const Y = (y: number) => y * h
  const disc = (x: number, y: number, r: number, fill: string, stroke?: string) => {
    ctx.beginPath()
    ctx.arc(X(x), Y(y), r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.lineWidth = Math.max(1.5, u * 0.003)
      ctx.strokeStyle = stroke
      ctx.stroke()
    }
  }

  // Water
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, c('--spray'))
  g.addColorStop(1, c('--harbour'))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Metal blocks with a lattice of atoms
  const block = (x0: number, x1: number, tint: string) => {
    const metalR = Math.min(u * 0.02, ((x1 - x0) * w) / 12 / 2)
    ctx.fillStyle = tint
    ctx.fillRect(X(x0), Y(SCENE.surfaceY), X(x1) - X(x0), h - Y(SCENE.surfaceY))
    const cols = 11
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < cols; col++) {
        const x = x0 + ((col + 0.5 + (row % 2) * 0.5) / (cols + 0.5)) * (x1 - x0)
        const y = SCENE.surfaceY + 0.045 + row * 0.085
        disc(x, y, metalR, c('--steel-left'), c('--steel-right'))
        disc(x - 0.003, y - 0.006, metalR * 0.4, c('--steel-top'))
      }
    }
  }
  block(SCENE.anodeX[0], SCENE.anodeX[1], c('--steel-right'))
  if (m.cathode !== null) block(SCENE.cathodeX[0], SCENE.cathodeX[1], c('--steel-right'))

  // Wire
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = c('--ink')
  ctx.lineWidth = Math.max(5, u * 0.012)
  const wirePath = () => {
    ctx.beginPath()
    ctx.moveTo(X(0.21), Y(SCENE.surfaceY))
    ctx.lineTo(X(0.21), Y(SCENE.wireY))
    if (m.cathode === null) {
      // Open circuit: the wire stops short, leaving a visible gap.
      ctx.lineTo(X(0.42), Y(SCENE.wireY))
    } else {
      ctx.lineTo(X(0.79), Y(SCENE.wireY))
      ctx.lineTo(X(0.79), Y(SCENE.surfaceY))
    }
  }
  wirePath()
  ctx.stroke()
  ctx.strokeStyle = c('--steel-top')
  ctx.lineWidth = Math.max(2, u * 0.005)
  wirePath()
  ctx.stroke()

  // Oxygen molecules (two joined dots), drifting in the water
  const o2r = u * 0.011
  for (const o of m.oxygen) {
    const bob = Math.sin(t / 700 + o.id) * 0.004
    disc(o.x - 0.007, o.y + bob, o2r, c('--paper'), c('--ink'))
    disc(o.x + 0.007, o.y + bob, o2r, c('--paper'), c('--ink'))
  }

  const each = (ps: Particle[], life: number, draw: (p: Particle, fade: number) => void) => {
    for (const p of ps) {
      const fade = Math.min(1, (life - p.age) / 0.8, p.age / 0.2 + 0.2)
      draw(p, Math.max(0, fade))
    }
  }
  // Metal ions leaving: corrosion, so rust-coloured
  each(m.ions, 4, (p, a) => {
    ctx.globalAlpha = a
    disc(p.x, p.y, u * 0.022, c('--rust-2'), c('--rust-3'))
  })
  // Hydroxide forming at the cathode
  each(m.hydroxide, 3.5, (p, a) => {
    ctx.globalAlpha = a
    // OH⁻: one small dark-blue disc with a white ring, unlike the white O₂ pairs
    disc(p.x, p.y, u * 0.012, c('--harbour-right'), c('--paper'))
  })
  ctx.globalAlpha = 1

  // Electrons in the wire: zinc spark
  for (const e of m.electrons) {
    if (e.age < 0) continue
    disc(e.x, e.y, u * 0.011, c('--zinc-spark'), c('--ink'))
  }
}

export function AtomView({ anode, cathode, reducedMotion, label }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = canvas.current
    const box = wrap.current
    const ctx = cv?.getContext('2d')
    if (!cv || !box || !ctx) return
    const css = getComputedStyle(cv)
    let model = createAtomModel(anode, cathode, 20260101)
    let w = 0
    let h = 0
    let frame = 0

    const fit = () => {
      const r = box.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = Math.max(1, Math.round(r.width))
      h = Math.max(1, Math.round(r.height))
      cv.width = w * dpr
      cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()

    if (reducedMotion) {
      // One still frame with the particles in place.
      for (let i = 0; i < STILL_SECONDS * 20; i++) model = stepAtomModel(model, 50)
      const redraw = () => {
        fit()
        drawScene(ctx, w, h, model, css, 0)
      }
      redraw()
      const ro = new ResizeObserver(redraw)
      ro.observe(box)
      return () => ro.disconnect()
    }

    const ro = new ResizeObserver(fit)
    ro.observe(box)
    let last = performance.now()
    const loop = (now: number) => {
      model = stepAtomModel(model, now - last)
      last = now
      drawScene(ctx, w, h, model, css, now)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [anode, cathode, reducedMotion])

  const s = strings.atomView
  const metal = s.metals[anode]
  const live = cathode === null ? s.live.open(metal) : reducedMotion ? s.live.still(metal) : s.live.running(metal)
  const cx = (x: number) => `${x * 100}%`

  return (
    <div className="atom-view" ref={wrap} role="group" aria-label={label}>
      <canvas ref={canvas} className="atom-view__canvas" aria-hidden="true" />
      <div className="atom-view__label atom-view__label--anode" style={{ left: cx(0.21) }}>
        <strong>{s.anode}</strong>
        {cathode !== null && <span lang="en">{s.anodeReaction(anode, ionCharge(anode))}</span>}
      </div>
      {cathode !== null && (
        <div className="atom-view__label atom-view__label--cathode" style={{ left: cx(0.79) }}>
          <strong>{s.cathode}</strong>
          <span>{s.cathodeReaction}</span>
        </div>
      )}
      <p className="atom-view__live" role="status">
        {live}
      </p>
    </div>
  )
}
