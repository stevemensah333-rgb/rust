// The salt-water drop (design §9): the atom view moving inside a circular mask,
// with a glossy rim, a curved highlight and a soft edge. A few kilobytes, no
// video. The animation here is a placeholder for the real atom view.
import { useEffect, useRef } from 'react'
import './drop.css'

interface Props {
  size: number
  /** Accessible description of what the drop shows. */
  label: string
  layers?: { rim: boolean; highlight: boolean; softEdge: boolean }
}

const ALL_LAYERS = { rim: true, highlight: true, softEdge: true }

export function Drop({ size, label, layers = ALL_LAYERS }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = size * dpr
    c.height = size * dpr
    ctx.scale(dpr, dpr)
    const css = getComputedStyle(c)
    const colour = (name: string) => css.getPropertyValue(name).trim()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const s = size
    const atoms: { x: number; y: number }[] = []
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 9; col++) {
        atoms.push({ x: s * (0.1 + col * 0.1) + (row % 2) * s * 0.05, y: s * (0.72 + row * 0.08) })
      }
    }

    const draw = (t: number) => {
      // Water
      const g = ctx.createLinearGradient(0, 0, 0, s)
      g.addColorStop(0, colour('--spray'))
      g.addColorStop(1, colour('--harbour'))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, s, s)
      // Dissolved oxygen and chloride, drifting (placeholder particles)
      ctx.fillStyle = colour('--paper')
      for (let i = 0; i < 14; i++) {
        const x = ((i * 53 + t * 0.012 * (1 + (i % 3))) % (s * 1.1)) - s * 0.05
        const y = s * 0.12 + ((i * 37) % (s * 0.5)) + Math.sin(t / 900 + i) * 4
        ctx.globalAlpha = 0.55
        ctx.beginPath()
        ctx.arc(x, y, s * 0.012, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      // The metal: a lattice of iron atoms
      for (const a of atoms) {
        ctx.fillStyle = colour('--steel-left')
        ctx.beginPath()
        ctx.arc(a.x, a.y, s * 0.042, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = colour('--steel-top')
        ctx.beginPath()
        ctx.arc(a.x - s * 0.012, a.y - s * 0.012, s * 0.018, 0, Math.PI * 2)
        ctx.fill()
      }
      // An iron ion leaving the metal (Fe → Fe²⁺): this is corrosion, so it is rust-coloured
      const phase = (t / 2600) % 1
      const ion = atoms[4]!
      ctx.fillStyle = colour('--rust-2')
      ctx.beginPath()
      ctx.arc(ion.x, ion.y - phase * s * 0.4, s * 0.036, 0, Math.PI * 2)
      ctx.fill()
      // Electrons running through the metal: zinc spark (design §9)
      ctx.fillStyle = colour('--zinc-spark')
      for (let i = 0; i < 5; i++) {
        const x = (ion.x + ((t * 0.05 + i * s * 0.18) % (s * 0.55))) % s
        ctx.beginPath()
        ctx.arc(x, s * 0.76 + Math.sin(i * 2 + t / 300) * 2, s * 0.014, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (reduce) {
      draw(1200)
      return
    }
    let frame = 0
    const loop = (t: number) => {
      draw(t)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [size])

  return (
    <figure className={`drop${layers.softEdge ? ' drop--soft' : ''}`} style={{ width: size, height: size }}>
      <canvas ref={canvas} className="drop__view" style={{ width: size, height: size }} role="img" aria-label={label} />
      <svg className="drop__glass" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="drop-rim" cx="50%" cy="50%" r="50%">
            <stop offset="78%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="94%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#102a3c" stopOpacity="0.45" />
          </radialGradient>
        </defs>
        {layers.rim && <circle cx="50" cy="50" r="50" fill="url(#drop-rim)" />}
        {layers.highlight && (
          <>
            <path d="M22 30 Q32 14 52 11" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
            <circle cx="64" cy="12" r="2.4" fill="#ffffff" opacity="0.7" />
          </>
        )}
      </svg>
    </figure>
  )
}
