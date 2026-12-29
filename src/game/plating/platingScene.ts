// The plating floor pictures, drawn on the shared engine: the floor, the
// plating bath with its battery, stray current up close, the buried pipe and
// the sign-off. Drawing only: what lands on the penny is decided by the lab.
import type { KAPLAYCtx } from 'kaplay'
import type { SightId } from '../../content/exp6Plating'
import { C } from '../voyage/art'
import { COPPER, ama, battery, clip, coatBright, coatDuller, floor, kobena, penny, ring, ringCoat, spoon, zincStrip } from './platingArt'
import { PLATING_LAYOUTS, type PlatingLayout } from './platingLayout'

export interface PlatingView {
  scene: 'plating'
  mode: 'story' | 'bench' | 'stray' | 'pipe' | 'done'
  layout: 'wide' | 'tall'
  still: boolean
  beat: number
  /** A name for what is on the bench, so each run plays from its start. */
  play: string
  wired: 'correct' | 'reversed' | null
  /** The red clip is being dragged. */
  held: boolean
  power: boolean
  running: boolean
  object: 'penny' | 'ring'
  /** What the lab says forms, once running. */
  sight: SightId
  /** The coat already there when the run starts. */
  coated: boolean
  /** The coat has already finished growing. */
  settled: boolean
  flip: boolean
  lifted: boolean
  /** Stray current and the pipe: the answer may be shown. */
  shown: boolean
}

/** Seconds a run plays for; the screen waits as long before asking. */
export const RUN_SECONDS = 4.5
const LEAD = { red: '#c0392b', black: '#2b3036' }
const BATH = '#a8d8e6'
const CURRENT = '#f0c23c'

export function loadPlatingArt(k: KAPLAYCtx): void {
  for (const l of Object.values(PLATING_LAYOUTS)) k.loadSprite(`plating-${l.id}`, floor(l))
  const art = { penny, 'penny-bright': coatBright, 'penny-duller': coatDuller, ring, 'ring-coat': ringCoat, 'aa-battery': battery, 'zinc-strip': zincStrip(240), 'plating-spoon': spoon, 'lead-red': clip(LEAD.red), 'lead-black': clip(LEAD.black), kobena, ama }
  for (const [name, src] of Object.entries(art)) k.loadSprite(name, src)
}

export function platingPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>) {
  type P = { x: number; y: number }
  const v2 = (x: number, y: number) => k.vec2(x, y)
  const ink = (width: number) => ({ width, color: col(C.ink) })
  let playId = ''
  let age = 0
  const since = (id: string, dt: number) => {
    if (playId !== id) {
      playId = id
      age = 0
    }
    age += dt
  }
  const room = (l: PlatingLayout, t: number) => {
    k.drawSprite({ sprite: `plating-${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    // Freshly coated parts ride past on the hoist rail.
    const u = l.id === 'wide' ? 1 : 0.66
    for (let j = 0; j < 5; j++) {
      const x = ((t * 14 + (j * l.w * 1.2) / 5) % (l.w * 1.2)) - l.w * 0.1
      const y = 26 + 20 * u
      k.drawLine({ p1: v2(x, y), p2: v2(x, y + 26 * u), width: 4 * u, color: col(C.ink) })
      k.drawCircle({ pos: v2(x, y + 40 * u), radius: 15 * u, color: col(j % 2 ? '#dbe4ea' : C.zinc), outline: ink(3 * u) })
      k.drawCircle({ pos: v2(x, y + 40 * u), radius: 5 * u, color: col('#a5c0b4'), outline: ink(2 * u) })
    }
  }
  const curve = (a: P, b: P, sag: number) => Array.from({ length: 21 }, (_, i) => {
    const p = i / 20
    return v2(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p + Math.sin(p * Math.PI) * sag)
  })
  const wire = (pts: ReturnType<typeof curve>, tone: string, s: number) => {
    k.drawLines({ pts, width: 10 * s, color: col(C.ink), join: 'round', cap: 'round' })
    k.drawLines({ pts, width: 5.5 * s, color: col(tone), join: 'round', cap: 'round' })
  }
  const flow = (pts: ReturnType<typeof curve>, n: number, t: number, still: boolean, s: number) => {
    for (let j = 0; j < n; j++) {
      const p = (still ? (j + 0.5) / n : (t * 0.32 + j / n) % 1) * (pts.length - 1)
      const i = Math.min(pts.length - 2, Math.floor(p))
      const at = pts[i]!.lerp(pts[i + 1]!, p - i)
      k.drawCircle({ pos: at, radius: 9 * s, color: col(C.spark), outline: { width: 2, color: col(C.ink) } })
      k.drawRect({ pos: at, anchor: 'center', width: 8 * s, height: 2.6 * s, color: col(C.ink) })
    }
  }
  const ion = (x: number, y: number, r: number, opacity = 1) => {
    k.drawCircle({ pos: v2(x, y), radius: r, color: col('#c9d6de'), outline: { width: 2.5, color: col(C.ocean) }, opacity })
    k.drawRect({ pos: v2(x, y), anchor: 'center', width: r, height: 2.8, color: col(C.ink), opacity })
    k.drawRect({ pos: v2(x, y), anchor: 'center', width: 2.8, height: r, color: col(C.ink), opacity })
  }

  const bench = (v: PlatingView, l: PlatingLayout, dt: number, t: number) => {
    room(l, t)
    since(`${v.play}:${v.running}`, dt)
    const wide = l.id === 'wide'
    const s = l.penny.r / 56
    const g = v.settled ? 1 : !v.running ? 0 : v.still ? 1 : Math.max(0, Math.min(1, (age - 0.7) / (RUN_SECONDS - 1.4)))
    const live = v.running && v.power && v.wired !== null
    const { tank, zinc, battery: b } = l
    // The battery sits on its own bracket.
    k.drawRect({ pos: v2(b.x, b.y + b.h * 0.42), anchor: 'top', width: b.w * 1.24, height: 13, radius: 4, color: col(C.sandDark), outline: ink(3) })
    k.drawSprite({ sprite: 'aa-battery', pos: v2(b.x, b.y), anchor: 'center', width: b.w, height: b.h })
    if (!v.power && v.wired) {
      for (const d of [-1, 1]) k.drawLine({ p1: v2(b.x - 26 * s, b.y - 26 * s * d), p2: v2(b.x + 26 * s, b.y + 26 * s * d), width: 9 * s, color: col(C.ink) })
      for (const d of [-1, 1]) k.drawLine({ p1: v2(b.x - 25 * s, b.y - 25 * s * d), p2: v2(b.x + 25 * s, b.y + 25 * s * d), width: 5 * s, color: col(C.paper) })
    }
    // The bath, then what hangs in it.
    k.drawRect({ pos: v2(tank.x + 10, l.level), width: tank.w - 20, height: tank.y + tank.h - l.level - 10, radius: 18, color: col(BATH), opacity: 0.85 })
    k.drawSprite({ sprite: 'zinc-strip', pos: v2(zinc.x, zinc.y), anchor: 'top', width: 56 * s, height: zinc.h })
    const up = v.lifted ? (v.still ? 1 : Math.min(1, age / 0.9)) * (l.penny.y - tank.y + l.penny.r * 1.25) : 0
    const p = { x: l.penny.x, y: l.penny.y - up }
    const r = l.penny.r
    k.drawSprite({ sprite: 'plating-spoon', pos: v2(p.x, p.y + r * 0.2), anchor: 'top', width: r * 3.3, height: r * 1.35 })
    if (!v.lifted) {
      k.drawLine({ p1: v2(p.x, l.wireTop), p2: v2(p.x, p.y - r * 0.8), width: 15 * s, color: col(C.ink) })
      k.drawLine({ p1: v2(p.x, l.wireTop + 3), p2: v2(p.x, p.y - r * 0.82), width: 9 * s, color: col(COPPER.mid) })
    }
    const turn = v.flip && !v.running && !v.still ? Math.abs(Math.cos(Math.min(1, age / 0.8) * Math.PI)) : 1
    const face = (sprite: string, opacity: number) => {
      if (opacity > 0) k.drawSprite({ sprite, pos: v2(p.x, p.y), anchor: 'center', width: r * 2.18 * Math.max(0.05, turn), height: r * 2.18, opacity })
    }
    if (v.object === 'ring') {
      face('ring', 1)
      face('ring-coat', v.coated ? 1 : g)
    } else {
      face('penny', 1)
      if (v.coated) face('penny-bright', 1)
      const grow = v.sight === 'copper' ? 0 : g
      face('penny-bright', v.sight === 'duller' ? Math.min(1, grow * 2) : grow)
      if (v.sight === 'duller') face('penny-duller', Math.max(0, grow * 2 - 1))
    }
    const plating = live && v.wired === 'correct'
    if (plating) {
      // Zinc ions cross the bath to the penny, and hydrogen may bubble there.
      const n = wide ? 7 : 5
      for (let j = 0; j < n; j++) {
        const q = v.still ? (j + 0.5) / n : (t * 0.17 + j / n) % 1
        const from = zinc.x - 34 * s
        const to = p.x + r * 1.06
        ion(from + (to - from) * q, p.y - 26 * s + ((j * 0.618) % 1) * 62 * s - Math.sin(q * Math.PI) * 26 * s, 13 * s, q > 0.9 ? (1 - q) / 0.1 : 1)
      }
      for (let j = 0; j < 7; j++) {
        const q = v.still ? (j * 0.31) % 1 : (t * 0.5 + j * 0.31) % 1
        k.drawCircle({ pos: v2(p.x + (j - 3) * 17 * s, p.y - r * 0.6 - q * (p.y - r * 0.6 - l.level)), radius: (4 + (j % 3)) * s, color: col(C.paper), outline: { width: 1.8, color: col(C.harbourDark) }, opacity: 1 - q * 0.6 })
      }
    }
    k.drawRect({ pos: v2(tank.x, tank.y), width: tank.w, height: tank.h, radius: 24, color: col(C.paper), opacity: 0.16 })
    k.drawRect({ pos: v2(tank.x, tank.y), width: tank.w, height: tank.h, radius: 24, fill: false, outline: ink(6) })
    k.drawLine({ p1: v2(tank.x + 24, l.level + 24), p2: v2(tank.x + 24, tank.y + tank.h - 44), width: 6, color: col(C.paper), opacity: 0.8 })
    // Leads: + is the left end of the battery, − the right.
    const plus = { x: b.x - b.w * 0.49, y: b.y + 4 }
    const minus = { x: b.x + b.w * 0.49, y: b.y + 4 }
    const tops = { zinc: { x: zinc.x, y: zinc.y - 30 * s }, wire: { x: l.penny.x, y: l.wireTop - 34 * s } }
    if (v.lifted) return
    if (v.wired === null) {
      if (!v.held) {
        wire(curve(plus, { x: l.red.x, y: l.red.y - 26 * s }, 30), LEAD.red, s)
        k.drawSprite({ sprite: 'lead-red', pos: v2(l.red.x, l.red.y), anchor: 'center', width: 34 * s, height: 60 * s })
      }
      wire(curve(minus, { x: l.black.x, y: l.black.y - 26 * s }, 30), LEAD.black, s)
      k.drawSprite({ sprite: 'lead-black', pos: v2(l.black.x, l.black.y), anchor: 'center', width: 34 * s, height: 60 * s })
      return
    }
    const red = v.wired === 'correct' ? tops.zinc : tops.wire
    const black = v.wired === 'correct' ? tops.wire : tops.zinc
    const crossed = v.wired === 'correct'
    const redPts = curve(plus, red, crossed ? (wide ? 66 : 40) : 0)
    const blackPts = curve(minus, black, crossed ? (wide ? 30 : 16) : 0)
    wire(redPts, LEAD.red, s)
    wire(blackPts, LEAD.black, s)
    k.drawSprite({ sprite: 'lead-red', pos: v2(red.x, red.y + 20 * s), anchor: 'center', width: 34 * s, height: 60 * s })
    k.drawSprite({ sprite: 'lead-black', pos: v2(black.x, black.y + 20 * s), anchor: 'center', width: 34 * s, height: 60 * s })
    if (live) {
      // Electrons leave the anode for +, and the battery pushes them out of − to the cathode.
      flow([...redPts].reverse(), 4, t, v.still, s * 0.9)
      flow(blackPts, 4, t, v.still, s * 0.9)
    }
  }

  /** The black wire over the coated ring, very large. */
  const stray = (v: PlatingView, l: PlatingLayout, dt: number, t: number) => {
    since(`stray:${v.shown}`, dt)
    const wide = l.id === 'wide'
    const u = wide ? 1 : 0.62
    const g = !v.shown ? 0 : v.still ? 1 : Math.min(1, age / 4.5)
    k.drawRect({ pos: v2(0, 0), width: l.w, height: l.h, gradient: [col('#c4e6ef'), col('#79bdd6')] })
    const top = l.h * 0.66
    const mid = l.w / 2
    k.drawRect({ pos: v2(-6, top), width: l.w + 12, height: l.h - top + 6, color: col('#f1f4f6'), outline: ink(4) })
    for (let i = 0; i < 6; i++) k.drawLine({ p1: v2((i + 0.2) * l.w * 0.18, l.h - 24 * u), p2: v2((i + 0.42) * l.w * 0.18, l.h - 80 * u), width: 6 * u, color: col(C.steelTop) })
    // The coat is bare under the tip and a little higher on both sides.
    const n = 60
    const base = 42 * u
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const x = (l.w * i) / n
      const d = Math.abs(x - mid) / (wide ? 96 : 66)
      const dip = Math.exp(-(d ** 4))
      const heap = Math.exp(-((d - 2.05) ** 2) * 4)
      return v2(x, top - base * (1 - g * dip * 1.03 + g * heap * 0.75))
    })
    for (let i = 0; i < n; i++) k.drawPolygon({ pts: [pts[i]!, pts[i + 1]!, v2(pts[i + 1]!.x + 0.5, top), v2(pts[i]!.x, top)], color: col('#aebfca') })
    k.drawLines({ pts, width: 4, color: col(C.ink), join: 'round' })
    const tip = top - base - 104 * u
    k.drawRect({ pos: v2(mid, -10), anchor: 'top', width: 58 * u, height: tip + 10, radius: 10, color: col(COPPER.mid), outline: ink(5) })
    k.drawRect({ pos: v2(mid - 16 * u, 0), width: 8 * u, height: tip - 20, radius: 4, color: col(COPPER.light) })
    if (g <= 0) return
    // Current leaves the coat for the wire, and zinc leaves with it.
    for (let j = 0; j < 5; j++) {
      const q = v.still ? (j + 0.5) / 5 : (t * 0.6 + j / 5) % 1
      const y = top - 8 - q * (top - 8 - tip)
      const x = mid + (j - 2) * 17 * u
      k.drawPolygon({ pts: [v2(x, y - 13 * u), v2(x + 10 * u, y + 7 * u), v2(x - 10 * u, y + 7 * u)], color: col(CURRENT), outline: { width: 2, color: col(C.ink) } })
    }
    for (let j = 0; j < 8; j++) {
      const q = v.still ? (j + 0.5) / 8 : (t * 0.3 + j * 0.37) % 1
      const side = j % 2 ? 1 : -1
      ion(mid + side * (44 + q * 150) * u, top - base - Math.sin(q * Math.PI) * 84 * u, 14 * u, q > 0.88 ? (1 - q) / 0.12 : 1)
    }
  }

  /** A railway, its power house and the pipe between them. */
  const pipe = (v: PlatingView, l: PlatingLayout, dt: number, t: number) => {
    since(`pipe:${v.shown}`, dt)
    const wide = l.id === 'wide'
    const u = wide ? 1 : 0.6
    const g = !v.shown ? 0 : v.still ? 1 : Math.min(1, age / 3.5)
    const ground = l.h * 0.44
    const py = l.h * 0.73
    const [inX, outX] = [l.w * 0.26, l.w * 0.75]
    k.drawRect({ pos: v2(0, 0), width: l.w, height: ground, gradient: [col('#8cc3dc'), col('#e4eff2')] })
    k.drawRect({ pos: v2(0, ground), width: l.w, height: l.h - ground, color: col('#9c9179'), outline: ink(4) })
    for (let j = 0; j < 26; j++) k.drawEllipse({ pos: v2((j * 0.618 * l.w) % l.w, ground + 30 + ((j * j * 0.137) % 1) * (l.h - ground - 50)), radiusX: 11 * u, radiusY: 6 * u, color: col('#857a64') })
    // Rails, sleepers and a tram that rolls to and fro.
    for (let x = 10; x < l.w; x += 46 * u) k.drawRect({ pos: v2(x, ground - 7 * u), width: 24 * u, height: 12 * u, color: col(C.sandDark), outline: ink(2) })
    k.drawRect({ pos: v2(0, ground - 15 * u), width: l.w, height: 9 * u, color: col(C.steelTop), outline: ink(3) })
    const tx = inX + (v.still ? 0 : Math.sin(t * 0.7) * 46 * u)
    const ty = ground - 16 * u
    k.drawRect({ pos: v2(tx, ty - 14 * u), anchor: 'bot', width: 236 * u, height: 96 * u, radius: 14 * u, color: col(C.harbour), outline: ink(4) })
    k.drawRect({ pos: v2(tx, ty - 38 * u), anchor: 'bot', width: 236 * u, height: 12 * u, color: col(C.sand) })
    for (let j = 0; j < 5; j++) k.drawRect({ pos: v2(tx + (j - 2) * 42 * u, ty - 60 * u), anchor: 'bot', width: 30 * u, height: 34 * u, radius: 5, color: col(C.spray), outline: ink(2.5) })
    for (const d of [-76, -40, 40, 76]) k.drawCircle({ pos: v2(tx + d * u, ty - 10 * u), radius: 13 * u, color: col(C.steelDark), outline: ink(3) })
    // The power house.
    const hx = outX + 34 * u
    k.drawRect({ pos: v2(hx, ground - 18 * u), anchor: 'bot', width: 168 * u, height: 116 * u, color: col(C.warm), outline: ink(4) })
    k.drawPolygon({ pts: [v2(hx - 98 * u, ground - 134 * u), v2(hx, ground - 184 * u), v2(hx + 98 * u, ground - 134 * u)], color: col('#b5485a'), outline: ink(4) })
    k.drawPolygon({ pts: [v2(hx + 6 * u, ground - 122 * u), v2(hx - 24 * u, ground - 70 * u), v2(hx - 2 * u, ground - 70 * u), v2(hx - 12 * u, ground - 32 * u), v2(hx + 24 * u, ground - 88 * u), v2(hx + 2 * u, ground - 88 * u)], color: col(CURRENT), outline: ink(3), triangulate: true })
    // The pipe, eaten where the current comes out.
    const pr = 34 * u
    k.drawRect({ pos: v2(-10, py - pr), width: l.w + 20, height: pr * 2, color: col(C.steel), outline: ink(5) })
    k.drawRect({ pos: v2(-10, py - pr * 0.62), width: l.w + 20, height: pr * 0.24, color: col(C.steelTop) })
    if (g > 0) {
      for (let j = 0; j < 15; j++) k.drawCircle({ pos: v2(outX + (((j * 0.618) % 1) - 0.5) * 124 * u, py - pr + ((j * 0.37) % 1) * 24 * u), radius: (7 + (j % 4) * 3) * u * g, color: col([C.rust1, C.rust2, C.rust3][j % 3]!) })
      k.drawEllipse({ pos: v2(outX, py - pr), radiusX: 46 * u * g, radiusY: 21 * u * g, color: col('#9c9179') })
      for (let j = 0; j < 4; j++) k.drawCircle({ pos: v2(outX + (j - 1.5) * 26 * u, py - pr - 8 * u), radius: 5 * u * g, color: col(C.rust2) })
    }
    // Current: rail → soil → pipe → soil → power house.
    const path = [v2(inX, ground + 4), v2(inX, py), v2(outX, py), v2(outX, ground + 4)]
    const lens = path.slice(1).map((q, i) => q.dist(path[i]!))
    const total = lens.reduce((a, c) => a + c, 0)
    const count = wide ? 13 : 10
    for (let j = 0; j < count; j++) {
      let d = (v.still ? (j + 0.5) / count : (t * 0.09 + j / count) % 1) * total
      let i = 0
      while (i < lens.length - 1 && d > lens[i]!) d -= lens[i++]!
      const a = path[i]!
      const c = path[i + 1]!
      const at = a.lerp(c, d / lens[i]!)
      const [dx, dy] = [(c.x - a.x) / lens[i]!, (c.y - a.y) / lens[i]!]
      const z = 14 * u
      k.drawPolygon({ pts: [v2(at.x + dx * z, at.y + dy * z), v2(at.x - dx * z * 0.7 - dy * z * 0.8, at.y - dy * z * 0.7 + dx * z * 0.8), v2(at.x - dx * z * 0.7 + dy * z * 0.8, at.y - dy * z * 0.7 - dx * z * 0.8)], color: col(CURRENT), outline: { width: 2.5, color: col(C.ink) } })
    }
  }

  const folk = (name: string, x: number, y: number, s: number, hop = 0) => {
    k.drawEllipse({ pos: v2(x, y), radiusX: 26 * s, radiusY: 4 * s, color: col(C.ink), opacity: 0.28 })
    k.drawSprite({ sprite: name, pos: v2(x, y - hop), anchor: 'bot', width: 60 * s, height: 110 * s })
  }

  return (v: PlatingView, dt: number, clock: number) => {
    const l = PLATING_LAYOUTS[v.layout]
    const t = v.still ? 1 : clock
    const wide = l.id === 'wide'
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    if (v.mode === 'bench') bench(v, l, dt, t)
    else if (v.mode === 'stray') stray(v, l, dt, t)
    else if (v.mode === 'pipe') pipe(v, l, dt, t)
    else if (v.mode === 'story') {
      room(l, t)
      if (v.beat === 0) folk('kobena', l.w * 0.5, l.h * 0.97, wide ? 3.3 : 2.9)
      else if (v.beat === 1) {
        // The five engineers who taught the learner so far.
        const row = [['ama', 'afua', 'kwesi'], ['kwabena', 'nanah']] as const
        if (wide) [...row[0], ...row[1]].forEach((n, i) => folk(n, l.w * (0.14 + i * 0.18), l.h * 0.96, 2.7))
        else {
          row[1].forEach((n, i) => folk(n, l.w * (0.32 + i * 0.36), l.h * 0.7, 2))
          row[0].forEach((n, i) => folk(n, l.w * (0.19 + i * 0.31), l.h * 0.96, 2.1))
        }
      } else {
        const s = wide ? 1 : 0.62
        const y = l.h * (wide ? 0.7 : 0.66)
        k.drawSprite({ sprite: 'aa-battery', pos: v2(l.w * (wide ? 0.32 : 0.5), wide ? y : y - 120), anchor: 'center', width: 340 * s, height: 119 * s })
        const px = l.w * (wide ? 0.68 : 0.5)
        const py = wide ? y : y + 74
        const p = v.still ? 1 : 0.5 + Math.sin(t * 1.1) * 0.5
        for (const [sprite, o] of [['penny', 1], ['penny-bright', p]] as const) k.drawSprite({ sprite, pos: v2(px, py), anchor: 'center', width: 230 * s * 1.1, height: 230 * s * 1.1, opacity: o })
      }
    } else {
      room(l, t)
      const s = wide ? 3.4 : 2.7
      folk('kobena', l.w * (wide ? 0.34 : 0.25), l.h * 0.97, s)
      folk('intern', l.w * (wide ? 0.66 : 0.75), l.h * 0.97, s, v.still ? 0 : Math.abs(Math.sin(t * 3.6)) * 12)
      const y = l.h * (wide ? 0.6 : 0.47) + (v.still ? 0 : Math.sin(t * 2) * 5)
      const r = wide ? 150 : 104
      k.drawCircle({ pos: v2(l.w / 2, y), radius: r * 0.72, color: col(C.sand), opacity: 0.55 })
      k.drawSprite({ sprite: 'penny-bright', pos: v2(l.w / 2, y), anchor: 'center', width: r, height: r })
    }
    k.popTransform()
  }
}
