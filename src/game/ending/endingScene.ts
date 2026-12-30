// The harbour at the end of the summer: six engineers, the learner, flags for
// the welcome and goodbye, and a board with a picture for each job.
import type { KAPLAYCtx } from 'kaplay'
import type { JobId } from '../../content/ending'
import { kobena } from '../plating/platingArt'
import { C } from '../voyage/art'
import { jobArt } from './endingArt'
import { ENDING_LAYOUTS } from './endingLayout'

export interface EndingView {
  scene: 'ending'
  layout: 'wide' | 'tall'
  still: boolean
  /** The job on the board, or null for the welcome and the goodbye. */
  job: JobId | null
  /** Engineers whose lab belongs to this job, by lab position (0 to 5). */
  near: readonly number[]
}
/** The other five, the learner and the town are pictures the games already load. */
const CAST = ['person-0', 'afua', 'kwesi', 'kwabena', 'nanah', 'ending-kobena', 'intern'] as const

export function loadEndingArt(k: KAPLAYCtx): void {
  k.loadSprite('ending-kobena', kobena)
  for (const [id, src] of Object.entries(jobArt)) k.loadSprite(`job-${id}`, src)
}

export function endingPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>) {
  const v2 = (x: number, y: number) => k.vec2(x, y)
  const ink = (width: number) => ({ width, color: col(C.ink) })
  return (v: EndingView, clock: number) => {
    const l = ENDING_LAYOUTS[v.layout]
    const t = v.still ? 1 : clock
    const u = l.id === 'wide' ? 1 : 0.62
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    const sea = l.quay - 120 * u
    k.drawRect({ pos: v2(0, 0), width: l.w, height: sea + 20, gradient: [col('#6fb1d3'), col('#f8e3b8')] })
    k.drawCircle({ pos: v2(l.w * 0.2, sea - 40 * u), radius: 46 * u, color: col(C.sand), outline: ink(3) })
    k.drawSprite({ sprite: 'town', pos: v2(l.w, sea + 12), anchor: 'botright', width: 420 * u * 1.2, height: 170 * u * 1.2 })
    ;['#4f9cc4', '#2f82b4', '#1e6fa8'].forEach((tone, i) => {
      for (let x = 0; x < l.w; x += 8) k.drawRect({ pos: v2(x, sea + i * 34 * u + Math.sin(x * 0.03 + t * (1 + i * 0.3) + i) * 4), width: 9, height: l.h, color: col(tone) })
    })
    k.drawSprite({ sprite: 'ship', pos: v2(((l.w * 0.3 + t * 9) % (l.w * 1.4)) - l.w * 0.2, sea + 52 * u + Math.sin(t * 1.4) * 3), anchor: 'bot', width: 250 * u, height: 137 * u })
    k.drawRect({ pos: v2(-6, l.quay), width: l.w + 12, height: l.h, color: col('#c9b283'), outline: ink(4) })
    for (let y = l.quay + 34; y < l.h; y += 34) k.drawLine({ p1: v2(0, y), p2: v2(l.w, y), width: 3, color: col(C.sandDark) })
    if (v.job === null) {
      // Flags across the harbour.
      const n = l.id === 'wide' ? 22 : 11
      const at = (p: number) => v2(p * l.w, 34 * u + Math.sin(p * Math.PI) * 74 * u + Math.sin(t * 1.6 + p * 9) * 3)
      k.drawLines({ pts: Array.from({ length: 41 }, (_, i) => at(i / 40)), width: 4, color: col(C.ink) })
      for (let i = 0; i < n; i++) {
        const a = at((i + 0.2) / n)
        const b = at((i + 0.8) / n)
        k.drawPolygon({ pts: [a, b, v2((a.x + b.x) / 2, (a.y + b.y) / 2 + 44 * u)], color: col([C.sand, C.harbour, C.paper, C.spark][i % 4]!), outline: ink(3) })
      }
    } else {
      const { x, y, w, h } = l.board
      for (const d of [-1, 1]) k.drawRect({ pos: v2(x + d * w * 0.36, y), anchor: 'top', width: 16 * u, height: l.quay - y + 8, color: col(C.sandDark), outline: ink(3) })
      k.drawRect({ pos: v2(x, y), anchor: 'center', width: w, height: h, radius: 16, color: col(C.steelTop), outline: ink(5) })
      k.drawRect({ pos: v2(x, y), anchor: 'center', width: w - 36 * u, height: h - 36 * u, radius: 8, color: col(C.notebook), outline: ink(3) })
      const s = Math.min((w - 60 * u) / 240, (h - 60 * u) / 160)
      k.drawSprite({ sprite: `job-${v.job}`, pos: v2(x, y), anchor: 'center', width: 240 * s, height: 160 * s })
    }
    CAST.forEach((name, i) => {
      const at = l.feet[i]!
      const near = v.job === null || i === 6 || v.near.includes(i)
      const hop = v.still || !near || (v.job !== null && i === 6) ? 0 : Math.abs(Math.sin(t * 3 + i * 0.9)) * 10
      k.drawEllipse({ pos: v2(at.x, at.y), radiusX: 26 * l.size, radiusY: 4 * l.size, color: col(C.ink), opacity: 0.25 })
      k.drawSprite({ sprite: name, pos: v2(at.x, at.y - hop), anchor: 'bot', width: 60 * l.size, height: 110 * l.size, color: col(near ? '#ffffff' : '#8d9aa2') })
    })
    k.popTransform()
  }
}
