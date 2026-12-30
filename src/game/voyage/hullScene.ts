// The close-up of the hull: bare steel, paint, zinc and impressed current.
// A teaching picture of who gives up electrons, not to scale and not a rate.
import type { KAPLAYCtx } from 'kaplay'
import { C } from './art'
import type { StageLayout } from './layout'

export type Guard = 'bare' | 'paint' | 'zinc' | 'current'

/** Heights of the layers as a share of the scene, shared with the HTML labels. */
export const HULL = { surface: 0.1, steel: 0.6, inside: 0.76 } as const

/** Where the parts sit, in scene units. The HTML labels read the same numbers. */
export function hullPlaces(l: StageLayout) {
  const wide = l.id === 'wide'
  const steel = l.h * HULL.steel
  const inside = l.h * HULL.inside
  return {
    // On tall screens the anode moves right, clear of the layer names.
    anode: { x: l.w * (wide ? 0.3 : 0.5), y: steel },
    cathode: { x: l.w * (wide ? 0.72 : 0.83), y: steel },
    bar: { x: l.w * (wide ? 0.2 : 0.41), y: steel - (wide ? 120 : 96) },
    power: { x: l.w * (wide ? 0.5 : 0.62), y: inside + (l.h - inside) * (wide ? 0.56 : 0.44) },
  }
}

export function drawHull(
  k: KAPLAYCtx,
  col: (h: string) => ReturnType<KAPLAYCtx['rgb']>,
  l: StageLayout,
  guard: Guard,
  /** Seconds since this protection was chosen, and the running clock. */
  age: number,
  t: number,
  still: boolean,
): void {
  const { w, h } = l
  const wide = l.id === 'wide'
  const u = wide ? 1 : 0.72
  const top = h * HULL.surface
  const steel = h * HULL.steel
  const inside = h * HULL.inside
  const v2 = (x: number, y: number) => k.vec2(x, y)
  const now = still ? 0 : t
  const grown = (from: number, secs: number) => (still ? 1 : Math.max(0, Math.min(1, (age - from) / secs)))
  const spot = hullPlaces(l)
  const anode = spot.anode.x
  const cathode = spot.cathode.x

  // Sky, sea and the ship's inside.
  k.drawRect({ pos: v2(0, 0), width: w, height: top + 12, color: col('#a9bac3') })
  k.drawRect({ pos: v2(0, top), width: w, height: steel - top, gradient: [col('#4f8fb0'), col('#2c5f7c')] })
  for (let x = 0; x < w; x += 8) k.drawRect({ pos: v2(x, top - 6 + Math.sin(x * 0.03 + now * 1.6) * 5), width: 9, height: 16, color: col('#6fa9c6') })
  k.drawRect({ pos: v2(0, inside), width: w, height: h - inside, color: col(C.deep) })
  for (let x = w * 0.08; x < w; x += w * (wide ? 0.17 : 0.3)) k.drawRect({ pos: v2(x, inside), width: 12 * u, height: h - inside, color: col('#374650') })

  // Steel plate.
  k.drawRect({ pos: v2(-6, steel), width: w + 12, height: inside - steel, color: col(C.steel), outline: { width: 4, color: col(C.ink) } })
  k.drawRect({ pos: v2(0, steel + 5), width: w, height: 5, color: col(C.steelTop) })

  const electron = (x: number, y: number) => {
    k.drawCircle({ pos: v2(x, y), radius: 11 * u, color: col(C.spark), outline: { width: 2.5, color: col(C.ink) } })
    k.drawRect({ pos: v2(x, y), anchor: 'center', width: 10 * u, height: 3 * u, color: col(C.ink) })
  }
  const oxygen = (x: number, y: number, a = 1) => {
    for (const d of [-8, 8]) k.drawCircle({ pos: v2(x + d * u, y), radius: 11 * u, color: col(C.paper), opacity: a, outline: { width: 2.5, color: col(C.harbourDark) } })
  }
  const ion = (x: number, y: number, plus: boolean) => {
    k.drawCircle({ pos: v2(x, y), radius: 9 * u, color: col(C.spray), outline: { width: 2, color: col(C.ocean) } })
    k.drawRect({ pos: v2(x, y), anchor: 'center', width: 9 * u, height: 2.5 * u, color: col(C.ink) })
    if (plus) k.drawRect({ pos: v2(x, y), anchor: 'center', width: 2.5 * u, height: 9 * u, color: col(C.ink) })
  }
  const metalIon = (x: number, y: number, fill: string, a: number) => {
    k.drawCircle({ pos: v2(x, y), radius: 13 * u, color: col(fill), opacity: a, outline: { width: 2.5, color: col(C.ink) } })
    for (const [pw, ph] of [[11, 3], [3, 11]] as const) k.drawRect({ pos: v2(x, y), anchor: 'center', width: pw * u, height: ph * u, color: col(C.paper), opacity: a })
  }

  // Salt ions drift everywhere in the water; paint holds them off the steel.
  const floor = steel - (guard === 'paint' ? 34 : 18) * u
  const span = floor - top - 40
  for (let j = 0; j < (wide ? 16 : 9); j++) {
    const x = ((j * 173 + now * (8 + (j % 4) * 4)) % (w + 40)) - 20
    ion(x, top + 34 + ((j * 0.37) % 1) * span + Math.sin(now + j) * 7, j % 2 === 0)
  }

  /** Oxygen comes down, takes electrons at the surface and is used up. */
  const reduce = (x: number, y: number) => {
    for (let j = 0; j < 3; j++) {
      const p = still ? 0.5 + j * 0.2 : (t * 0.22 + j / 3) % 1
      oxygen(x + (j - 1) * 62 * u, y - 20 * u - (1 - p) * (y - top - 60), p > 0.86 ? (1 - p) / 0.14 : 1)
    }
  }
  const run = (from: [number, number], to: [number, number], n: number, speed = 0.3) => {
    for (let j = 0; j < n; j++) {
      const p = still ? (j + 0.5) / n : (t * speed + j / n) % 1
      electron(from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p)
    }
  }
  const leave = (x: number, y: number, fill: string, n: number) => {
    for (let j = 0; j < n; j++) {
      const p = still ? (j + 0.5) / n : (t * 0.2 + j / n) % 1
      metalIon(x + Math.sin(j * 2.3 + p * 4) * 34 * u, y - p * (y - top - 50), fill, 1 - p * p)
    }
  }
  /** A growing pit with rust piled round it. */
  const rust = (x: number, size: number) => {
    if (size <= 0) return
    const pit = Array.from({ length: 19 }, (_, j) => v2(x + Math.cos((Math.PI * j) / 18) * 92 * u * size, steel - 3 + Math.sin((Math.PI * j) / 18) * (inside - steel) * 0.72 * size))
    k.drawPolygon({ pts: pit, color: col('#2c5f7c') })
    for (let j = 0; j < 15; j++) {
      const a = Math.PI * (j / 14)
      k.drawCircle({ pos: v2(x + Math.cos(a) * 92 * u * size, steel + Math.sin(a) * (inside - steel) * 0.72 * size), radius: (9 + (j % 4) * 3) * u * (0.4 + size * 0.6), color: col([C.rust1, C.rust2, C.rust3][j % 3]!) })
    }
    for (const side of [-1, 1]) for (let j = 0; j < 4; j++) k.drawCircle({ pos: v2(x + side * (92 + j * 13) * u * size, steel - 3 * u), radius: (12 - j * 2) * u * size, color: col(j % 2 ? C.rust1 : C.rust2) })
  }
  const middle = (steel + inside) / 2 + 6

  if (guard === 'bare') {
    rust(anode, 0.35 + grown(0.5, 9) * 0.65)
    run([anode + 110 * u, middle], [cathode, middle], wide ? 6 : 4)
    leave(anode, steel - 8, C.rust2, 4)
    reduce(cathode, steel)
  } else if (guard === 'paint') {
    const thick = 20 * u
    const gap = grown(5, 0.4) * 34 * u
    const at = w * 0.6
    // Oxygen bounces off.
    for (let j = 0; j < (wide ? 5 : 3); j++) {
      const p = still ? 0.8 : Math.abs(((t * 0.3 + j * 0.37) % 1) * 2 - 1)
      oxygen(w * (0.14 + j * (wide ? 0.18 : 0.32)), top + 50 + (steel - thick - top - 70) * (1 - (1 - p) ** 2))
    }
    if (gap > 0) {
      const r = grown(6, 7)
      for (let j = 0; j < 7; j++) k.drawCircle({ pos: v2(at - gap / 2 + (gap * j) / 6, steel + 3 + (j % 2) * 5 * u), radius: (4 + (j % 3) * 3) * u * r, color: col([C.rust1, C.rust2, C.rust3][j % 3]!) })
    }
    for (const [x, wd] of [[-4, at - gap / 2 + 4], [at + gap / 2, w - at - gap / 2 + 4]] as const) k.drawRect({ pos: v2(x, steel - thick), width: wd, height: thick, color: col(C.harbour), outline: { width: 3, color: col(C.ink) } })
  } else if (guard === 'zinc') {
    const used = grown(1, 14) * 0.5
    const bw = 230 * u
    const bh = 84 * u * (1 - used)
    run([anode, steel + 18 * u], [cathode, middle], wide ? 6 : 4)
    k.drawRect({ pos: v2(anode - (bw * (1 - used * 0.35)) / 2, steel - bh), width: bw * (1 - used * 0.35), height: bh, radius: [16 * u, 16 * u, 0, 0], color: col('#cdd7df'), outline: { width: 4, color: col(C.ink) } })
    for (let j = 0; j < 6; j++) k.drawCircle({ pos: v2(anode - bw * 0.36 + j * bw * 0.144, steel - bh + (6 + (j % 3) * 5) * u), radius: (3 + (j % 2) * 3) * u * (0.4 + used * 2), color: col(C.steelDark), opacity: 0.6 })
    leave(anode, steel - bh - 6, C.steelDark, 4)
    reduce(cathode, steel)
  } else {
    const box = v2(spot.power.x, spot.power.y)
    const bar = v2(spot.bar.x, spot.bar.y)
    const wire = (pts: ReturnType<typeof v2>[]) => {
      k.drawLines({ pts, width: 11 * u, color: col(C.ink), join: 'round' })
      k.drawLines({ pts, width: 5 * u, color: col(C.sandMid), join: 'round' })
    }
    const left = [bar, v2(bar.x, box.y), box]
    const right = [box, v2(cathode, box.y), v2(cathode, inside - 8)]
    wire(left)
    wire(right)
    k.drawRect({ pos: bar, anchor: 'center', width: 118 * u, height: 40 * u, radius: 8, color: col('#4b5157'), outline: { width: 4, color: col(C.ink) } })
    k.drawRect({ pos: box, anchor: 'center', width: 170 * u, height: 92 * u, radius: 12, color: col(C.steelTop), outline: { width: 4, color: col(C.ink) } })
    const bolt = [[8, -30], [-14, 6], [0, 6], [-8, 30], [16, -8], [2, -8]].map(([x, y]) => v2(box.x + x! * u * 0.8, box.y - 13 * u + y! * u * 0.8))
    k.drawPolygon({ pts: bolt, color: col(C.sand), outline: { width: 3, color: col(C.ink) }, triangulate: true } as Parameters<KAPLAYCtx['drawPolygon']>[0])
    const along = (pts: ReturnType<typeof v2>[], n: number) => {
      const seg = pts.slice(1).map((p, i) => pts[i]!.dist(p))
      const all = seg.reduce((a, b) => a + b, 0)
      for (let j = 0; j < n; j++) {
        let d = (still ? (j + 0.5) / n : (t * 0.24 + j / n) % 1) * all
        let i = 0
        while (i < seg.length - 1 && d > seg[i]!) d -= seg[i++]!
        const p = pts[i]!.lerp(pts[i + 1]!, d / seg[i]!)
        if (Math.abs(p.x - box.x) > 84 * u || Math.abs(p.y - box.y) > 46 * u) electron(p.x, p.y)
      }
    }
    along(left, 5)
    along(right, 4)
    ;[-140, 0, 100].forEach((d, j) => {
      const p = still ? 0.9 : (t * 0.4 + j / 3) % 1
      electron(cathode + d * u * p, middle + 14 - (middle - 2 - steel) * p)
    })
    reduce(cathode, steel)
  }
}
