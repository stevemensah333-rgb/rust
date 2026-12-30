// The market pictures, drawn on the shared engine: the stall, the strip in its
// beaker with a magnifier, the can and its hidden liner, and the friends at
// the end. Drawing only: what each liquid does is decided by the lab.
import type { KAPLAYCtx } from 'kaplay'
import type { LiquidId, SightId } from '../../content/exp4Market'
import { C, beaker } from '../voyage/art'
import { bareCan, folk, jar, liner, stall } from './marketArt'
import { MARKET_LAYOUTS, type MarketLayout } from './marketLayout'

export interface MarketView {
  scene: 'market'
  mode: 'story' | 'bench' | 'can' | 'friends'
  layout: 'wide' | 'tall'
  still: boolean
  beat: number
  sanded: boolean
  liquid: LiquidId | null
  /** What the lab says the bare half does, and whether the coated half is attacked too. */
  sight: SightId
  coatedToo: boolean
  /** Jars to leave out of the tray. */
  gone: readonly LiquidId[]
  /** Can steps done: sanded, opened, hung, poured. */
  can: number
}

/** Seconds the strip takes to show its result; the screen waits as long before asking. */
export const DIP_SECONDS = 3
export const MELT_SECONDS = 7

const LIQUID: Readonly<Record<LiquidId, string>> = { water: C.spray, cola: '#7a4a38', vinegar: '#efe2a6', strongAcid: '#dcead0', strongBase: '#d9d6ec', copperSulfateSalt: '#4aa3dc' }
const METAL = { bright: '#dfe4e8', dull: '#9ba4aa', line: '#aab4bb' }
const COAT = { mid: C.harbour, light: '#5f9fca', film: '#eaf6fa' }
/** Copper is pinkish here, so it can never be mistaken for the rust colours. */
const COPPER = ['#b8717c', '#8c4a58', '#d59aa3'] as const

export function loadMarketArt(k: KAPLAYCtx): void {
  for (const l of Object.values(MARKET_LAYOUTS)) {
    k.loadSprite(`stall-${l.id}`, stall(l, true))
    k.loadSprite(`stall-clear-${l.id}`, stall(l, false))
  }
  const art = { 'market-beaker': beaker, jar, 'can-paint': bareCan(true, false), 'can-sanded': bareCan(false, false), 'can-open': bareCan(false, true), 'can-liner': liner, kwabena: folk.kwabena, 'seller-a': folk.sellerA, 'seller-b': folk.sellerB, 'market-you': folk.you }
  for (const [name, src] of Object.entries(art)) k.loadSprite(name, src)
}

export function marketPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>, mix: (a: string, b: string, t: number) => ReturnType<KAPLAYCtx['rgb']>) {
  const v2 = (x: number, y: number) => k.vec2(x, y)
  const ink = (width: number) => ({ width, color: col(C.ink) })
  let playId = ''
  let age = 0
  let sanding = 0
  let wasSanded: boolean | null = null
  const since = (id: string, dt: number) => {
    if (playId !== id) {
      playId = id
      age = 0
    }
    age += dt
  }
  const room = (l: MarketLayout, tray: boolean, t: number) => {
    k.drawSprite({ sprite: `stall-${tray ? '' : 'clear-'}${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    // Gulls over the bay.
    for (let j = 0; j < 3; j++) {
      const x = ((t * 16 + j * l.w * 0.37) % (l.w * 1.1)) - l.w * 0.05
      const y = l.table * (0.24 + j * 0.05) + Math.sin(t * 1.3 + j) * 6
      const flap = Math.sin(t * 5 + j * 2) * 5
      k.drawLines({ pts: [v2(x - 11, y - flap), v2(x, y), v2(x + 11, y - flap)], width: 3, color: col(C.ink) })
    }
  }
  const bubble = (x: number, y: number, r: number, opacity = 1) => k.drawCircle({ pos: v2(x, y), radius: r, color: col(C.paper), outline: { width: Math.max(1.5, r * 0.25), color: col(C.harbourDark) }, opacity })
  const arc = (x: number, y: number, r: number, from: number, to: number) => Array.from({ length: 25 }, (_, i) => {
    const a = from + ((to - from) * i) / 24
    return v2(x + Math.cos(a) * r, y + Math.sin(a) * r)
  })

  /** One strip: coated on the left, bare on the right. `g` is how far the change has come. */
  const strip = (cx: number, top: number, w: number, h: number, v: MarketView, g: number, split: boolean, t: number) => {
    const { sight } = v
    const strong = sight === 'bubbles'
    const half = w / 2
    // The coated half. In strong liquids its metal goes too and a thin film is left.
    const eaten = strong && v.coatedToo ? g : 0
    k.drawRect({ pos: v2(cx - half, top), width: split ? half : w, height: h, color: mix(COAT.mid, COAT.film, eaten), opacity: 1 - eaten * 0.45, outline: ink(3) })
    for (let y = top + 18; y < top + h - 10; y += 34) k.drawRect({ pos: v2(cx - half + 5, y), width: (split ? half : w) - 10, height: 7, radius: 3, color: col(COAT.light), opacity: 1 - eaten })
    if (split) {
      // The bare half, ragged where it is attacked.
      const n = 14
      const edge = Array.from({ length: n + 1 }, (_, i) => v2(cx + half - (strong ? g * half * (0.45 + ((i * 0.37) % 1) * 0.35) : 0), top + (h * i) / n))
      k.drawPolygon({ pts: [v2(cx, top), ...edge, v2(cx, top + h)], color: sight === 'none' ? col(METAL.bright) : mix(METAL.bright, METAL.dull, g * (sight === 'dull' ? 0.8 : 0.5)) })
      k.drawLines({ pts: [v2(cx, top), ...edge, v2(cx, top + h)], width: 3, color: col(C.ink), join: 'round' })
      for (let i = 0; i < 6; i++) k.drawLine({ p1: v2(cx + 5, top + h * (0.1 + i * 0.15)), p2: v2(cx + half * 0.5, top + h * (0.07 + i * 0.15)), width: 2, color: col(METAL.line), opacity: 1 - g * 0.7 * Number(sight !== 'none') })
      if (sight === 'copper') for (let i = 0; i < 46 * g; i++) k.drawCircle({ pos: v2(cx + 4 + ((i * 0.7549) % 1) * (half - 5), top + h * 0.2 + ((i * 0.5698) % 1) * h * 0.79), radius: w * (0.05 + (i % 3) * 0.018), color: col(COPPER[i % 3]!) })
    }
    if (strong) for (let i = 0; i < 16; i++) {
      const p = v.still ? (i * 0.37) % 1 : (t * 0.9 + i * 0.37) % 1
      const left = v.coatedToo && i % 4 === 0
      bubble(cx + (left ? -half - 5 : half * (0.35 + ((i * 0.53) % 1) * 0.9)) + Math.sin(t * 3 + i) * 3, top + h - p * h * 1.02, w * (0.045 + (i % 3) * 0.022), Math.min(1, g * 3) * (p > 0.85 ? (1 - p) / 0.15 : 1))
    }
  }

  const bench = (v: MarketView, l: MarketLayout, dt: number, t: number) => {
    room(l, true, t)
    if (wasSanded === false && v.sanded && !v.still) sanding = 1.8
    wasSanded = v.sanded
    sanding = Math.max(0, sanding - dt)
    since(`dip:${v.liquid}`, dt)
    const { x, y, w, h } = l.beaker
    const s = w / 186
    const sw = 78 * s
    const sh = h * 0.72
    const drop = !v.liquid || v.still ? 1 : Math.min(1, age / 0.5)
    const g = !v.liquid ? 0 : v.still ? 1 : Math.max(0, Math.min(1, (age - 0.5) / (DIP_SECONDS - 0.7)))
    const inner = w * 0.39
    const level = y - h * 0.76
    if (v.liquid) {
      // Copper leaves the solution, so the blue fades a little.
      k.drawRect({ pos: v2(x - inner, level), width: inner * 2, height: y - h * 0.07 - level, radius: 12 * s, color: v.sight === 'copper' ? mix(LIQUID[v.liquid], C.spray, g * 0.35) : col(LIQUID[v.liquid]), opacity: v.liquid === 'cola' ? 0.62 : 0.72 })
      k.drawEllipse({ pos: v2(x, level), radiusX: inner, radiusY: 7 * s, color: col(C.paper), opacity: 0.45 })
    }
    const lift = v.liquid ? (1 - drop) * 130 * s : 0
    const top = y - h * 0.12 - sh - lift
    // A clip on a rod holds the strip.
    k.drawLine({ p1: v2(x - w * 0.56, top - 12 * s), p2: v2(x + w * 0.56, top - 12 * s), width: 13 * s, color: col(C.ink) })
    k.drawLine({ p1: v2(x - w * 0.55, top - 12 * s), p2: v2(x + w * 0.55, top - 12 * s), width: 7 * s, color: col(C.sandMid) })
    k.drawRect({ pos: v2(x, top - 24 * s), anchor: 'top', width: 26 * s, height: 34 * s, radius: 4, color: col(C.steelTop), outline: ink(3) })
    const split = v.sanded && sanding < 0.9
    strip(x, top, sw, sh, v, g, split, t)
    if (sanding > 0) {
      const p = Math.sin(sanding * 14)
      k.drawRect({ pos: v2(x + sw * 0.27, top + sh * (0.5 + p * 0.38)), anchor: 'center', width: sw * 0.62, height: 40 * s, radius: 7, color: col('#6fa56a'), outline: ink(3) })
      for (let j = 0; j < 8; j++) k.drawCircle({ pos: v2(x + sw * (0.2 + ((j * 0.37) % 1) * 0.7), top + sh * 0.4 + ((t * 160 + j * 40) % (sh * 0.7))), radius: 3, color: col(COAT.mid) })
    }
    k.drawSprite({ sprite: 'market-beaker', pos: v2(x, y), anchor: 'bot', width: (w * 200) / 172, height: h * 1.05 })
    if (v.sight === 'bubbles' && v.liquid && g > 0.2) for (let j = 0; j < 3; j++) {
      const hx = x + (j - 1) * 38 * s
      k.drawLines({ pts: Array.from({ length: 9 }, (_, i) => v2(hx + Math.sin(i * 0.9 + t * 3) * 6 * s, y - h * 1.02 - 40 * s - i * 6 * s)), width: 4 * s, color: col(C.paper), opacity: 0.8 })
    }
    if (v.sanded && sanding === 0) loupe(v, l, g, t)
    for (const [m, at] of Object.entries(l.tray) as [LiquidId, { x: number; y: number }][]) if (!v.gone.includes(m)) {
      const jh = l.jar
      k.drawSprite({ sprite: 'jar', pos: v2(at.x, at.y), anchor: 'bot', width: jh * 0.75, height: jh })
      k.drawRect({ pos: v2(at.x, at.y - jh * 0.085), anchor: 'bot', width: jh * 0.46, height: jh * 0.52, radius: 4, color: col(LIQUID[m]) })
    }
  }

  /** The magnifier: the two halves side by side, up close. */
  const loupe = (v: MarketView, l: MarketLayout, g: number, t: number) => {
    const { x, y, r } = l.loupe
    const strong = v.sight === 'bubbles'
    k.drawLine({ p1: v2(x + r * 0.7, y + r * 0.7), p2: v2(x + r * 1.18, y + r * 1.2), width: r * 0.27, color: col(C.ink) })
    k.drawLine({ p1: v2(x + r * 0.72, y + r * 0.72), p2: v2(x + r * 1.16, y + r * 1.18), width: r * 0.17, color: col(C.sandDark) })
    k.drawCircle({ pos: v2(x, y), radius: r * 1.1, color: col(C.sandMid), outline: ink(4) })
    const eaten = strong && v.coatedToo ? g : 0
    k.drawPolygon({ pts: arc(x, y, r, Math.PI / 2, Math.PI * 1.5), color: mix(COAT.mid, COAT.film, eaten) })
    k.drawPolygon({ pts: arc(x, y, r, -Math.PI / 2, Math.PI / 2), color: v.sight === 'none' ? col(METAL.bright) : mix(METAL.bright, METAL.dull, g * (v.sight === 'dull' ? 0.8 : 0.4)) })
    // Points inside the right or left half, always clear of the rim.
    const spot = (i: number, side: 1 | -1, edge = 0.82) => {
      const a = (((i * 0.7549) % 1) - 0.5) * Math.PI * 0.9
      const d = r * (0.14 + Math.sqrt((i * 0.5698) % 1) * (edge - 0.14))
      return v2(x + side * Math.max(r * 0.1, Math.cos(a) * d), y + Math.sin(a) * d)
    }
    for (let i = 0; i < 4; i++) k.drawRect({ pos: v2(x - r * 0.62, y - r * 0.5 + i * r * 0.3), width: r * 0.5, height: r * 0.07, radius: 4, color: col(COAT.light), opacity: (1 - eaten) * 0.9 })
    for (let i = 0; i < 9; i++) {
      const p = spot(i + 3, 1, 0.7)
      k.drawLine({ p1: p, p2: v2(p.x + r * 0.13, p.y - r * 0.05), width: 2.5, color: col(METAL.line), opacity: v.sight === 'none' ? 1 : 1 - g })
    }
    if (v.sight === 'dull') for (let i = 0; i < 16; i++) k.drawCircle({ pos: spot(i, 1), radius: r * (0.03 + (i % 3) * 0.015), color: col('#7b858c'), opacity: g * 0.75 })
    if (v.sight === 'copper') for (let i = 0; i < 74 * g; i++) k.drawCircle({ pos: spot(i, 1, 0.9), radius: r * (0.07 + (i % 3) * 0.02), color: col(COPPER[i % 3]!) })
    if (strong) {
      for (let i = 0; i < 9; i++) k.drawEllipse({ pos: spot(i, 1, 0.76), radiusX: r * 0.15 * g, radiusY: r * 0.11 * g, color: col('#56636c') })
      for (let i = 0; i < 5; i++) k.drawEllipse({ pos: spot(i + 2, -1, 0.72), radiusX: r * 0.12 * eaten, radiusY: r * 0.09 * eaten, color: col('#b9cbd3') })
      for (let i = 0; i < 12; i++) {
        const p = spot(i * 3 + 1, i % 4 === 0 && v.coatedToo ? -1 : 1, 0.74)
        const grow = v.still ? 0.7 : (t * 0.8 + i * 0.29) % 1
        bubble(p.x, p.y, r * 0.12 * grow, Math.min(1, g * 2) * (1 - grow * 0.4))
      }
    }
    k.drawLine({ p1: v2(x, y - r), p2: v2(x, y + r), width: 3, color: col(C.ink) })
    k.drawCircle({ pos: v2(x, y), radius: r, fill: false, outline: ink(5) })
    k.drawLines({ pts: arc(x, y, r * 0.88, Math.PI * 1.12, Math.PI * 1.36), width: r * 0.06, color: col(C.paper), opacity: 0.7 })
  }

  const can = (v: MarketView, l: MarketLayout, dt: number, t: number) => {
    room(l, false, t)
    since(`can:${v.can}`, dt)
    const { x, y, w, h } = l.can
    const gone = v.can < 4 ? 0 : v.still ? 1 : Math.max(0, Math.min(1, (age - 1.1) / (MELT_SECONDS - 1.6)))
    const pour = v.can < 4 ? 0 : v.still ? 1 : Math.min(1, age / 1.1)
    const cw = w * 0.46
    const ch = (cw * 230) / 140
    const hung = v.can >= 3
    const floor = y - h * 0.09
    const canY = hung ? floor - h * 0.1 : y - 4
    const canX = hung ? x : x - (l.id === 'wide' ? 250 : 0)
    if (!hung && l.id === 'tall') {
      // On a narrow screen the can stands alone until it is hung in the beaker.
      k.drawEllipse({ pos: v2(canX, y), radiusX: cw * 0.6, radiusY: 10, color: col(C.ink), opacity: 0.25 })
    }
    const inner = w * 0.39
    const level = canY - ch * 0.86
    if (hung && pour > 0) {
      const up = floor - (floor - level) * pour
      k.drawRect({ pos: v2(x - inner, up), width: inner * 2, height: y - h * 0.07 - up, radius: 14, color: mix(LIQUID.copperSulfateSalt, '#bfe0ec', gone * 0.7), opacity: 0.6 })
      if (pour < 1) k.drawRect({ pos: v2(x + inner * 0.78, y - h * 1.25), width: 14, height: h * 1.25 - (y - up), radius: 6, color: col(LIQUID.copperSulfateSalt) })
    }
    if (hung) {
      const rod = canY - ch * 0.94
      // A wire loop goes from the rod through the opening.
      k.drawLine({ p1: v2(x, rod - 46), p2: v2(x - cw * 0.07, rod + 4), width: 5, color: col(C.ink) })
      k.drawLine({ p1: v2(x - w * 0.6, rod - 48), p2: v2(x + w * 0.6, rod - 48), width: 17, color: col(C.ink) })
      k.drawLine({ p1: v2(x - w * 0.59, rod - 48), p2: v2(x + w * 0.59, rod - 48), width: 10, color: col(C.sandMid) })
    }
    const name = v.can === 0 ? 'can-paint' : v.can === 1 ? 'can-sanded' : 'can-open'
    const sway = v.still || gone === 0 ? 0 : Math.sin(t * 1.6) * 1.6 * gone
    if (gone > 0) k.drawSprite({ sprite: 'can-liner', pos: v2(canX, canY), anchor: 'bot', width: cw, height: ch, angle: sway })
    if (gone < 1) k.drawSprite({ sprite: name, pos: v2(canX, canY), anchor: 'bot', width: cw, height: ch, opacity: 1 - gone })
    // Holes open in the metal before it goes, and copper forms where it was.
    if (gone > 0 && gone < 1) {
      for (let i = 0; i < 12; i++) k.drawCircle({ pos: v2(canX + (((i * 0.7549) % 1) - 0.5) * cw * 0.72, canY - ch * (0.08 + ((i * 0.5698) % 1) * 0.7)), radius: Math.min(1, gone * 1.7) * (10 + (i % 3) * 5), color: col('#a9d8ea'), opacity: (1 - gone) * 0.8 })
      for (let i = 0; i < 18; i++) k.drawCircle({ pos: v2(canX + (((i * 0.61) % 1) - 0.5) * cw * 0.84, canY - ch * (0.05 + ((i * 0.43) % 1) * 0.76)), radius: 5 + (i % 3) * 2, color: col(COPPER[i % 3]!), opacity: Math.min(1, gone * 4) * (1 - gone) })
    }
    if (gone > 0) {
      for (let i = 0; i < 60; i++) {
        const born = 0.05 + ((i * 0.37) % 1) * 0.8
        const p = v.still ? 1 : Math.max(0, Math.min(1, (gone - born) * 5))
        if (p <= 0) continue
        const px = x + (((i * 0.7549) % 1) - 0.5) * inner * 1.7
        const rest = floor + 6 - (1 - Math.abs(px - x) / inner) * ((i * 0.31) % 1) * 24
        k.drawCircle({ pos: v2(px, rest - (1 - p * p) * h * 0.4), radius: 6 + (i % 3) * 2, color: col(COPPER[i % 3]!), outline: { width: 1.5, color: col(COPPER[1]) } })
      }
      if (gone < 1 && !v.still) for (let i = 0; i < 10; i++) {
        const p = (t * 0.6 + i * 0.31) % 1
        bubble(x + (i % 2 ? 1 : -1) * cw * (0.5 + ((i * 0.27) % 1) * 0.12), canY - p * ch * 0.8, 5 + (i % 3) * 2, 1 - p)
      }
    }
    if (hung || l.id === 'wide') k.drawSprite({ sprite: 'market-beaker', pos: v2(x, y), anchor: 'bot', width: (w * 200) / 172, height: h * 1.05 })
  }

  const crowd = (l: MarketLayout, who: readonly (readonly [string, number, number])[], size: number, t: number, still: boolean, cheer: boolean) => {
    for (const [i, [name, at, down]] of who.entries()) {
      const y = l.h * down
      const hop = still || !cheer ? 0 : Math.abs(Math.sin(t * 3.4 + i * 1.3)) * 12
      k.drawEllipse({ pos: v2(l.w * at, y), radiusX: 26 * size, radiusY: 4 * size, color: col(C.ink), opacity: 0.28 })
      k.drawSprite({ sprite: name, pos: v2(l.w * at, y - hop), anchor: 'bot', width: 60 * size, height: 110 * size })
    }
  }

  return (v: MarketView, dt: number, clock: number) => {
    const l = MARKET_LAYOUTS[v.layout]
    const t = v.still ? 1 : clock
    const wide = l.id === 'wide'
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    if (v.mode === 'bench') bench(v, l, dt, t)
    else if (v.mode === 'can') can(v, l, dt, t)
    else if (v.mode === 'story') {
      room(l, false, t)
      if (v.beat === 0) crowd(l, wide ? [['seller-a', 0.24, 0.9], ['kwabena', 0.5, 0.97], ['seller-b', 0.74, 0.9]] : [['seller-a', 0.19, 0.86], ['seller-b', 0.81, 0.86], ['kwabena', 0.5, 0.97]], wide ? 3 : 2.3, t, v.still, false)
      else {
        const s = wide ? 1.5 : 1.25
        const [cx, cy] = [l.w * 0.5, l.h * 0.95]
        k.drawEllipse({ pos: v2(cx, cy - 6), radiusX: 84 * s, radiusY: 12 * s, color: col(C.ink), opacity: 0.25 })
        k.drawSprite({ sprite: 'can-paint', pos: v2(cx, cy + 14), anchor: 'bot', width: 140 * s, height: 230 * s })
        // A deep scratch down the side.
        k.drawLines({ pts: [v2(cx + 14 * s, cy - 150 * s), v2(cx + 34 * s, cy - 112 * s), v2(cx + 20 * s, cy - 84 * s), v2(cx + 40 * s, cy - 44 * s)], width: 9 * s, color: col(C.ink), join: 'round' })
        k.drawLines({ pts: [v2(cx + 14 * s, cy - 150 * s), v2(cx + 34 * s, cy - 112 * s), v2(cx + 20 * s, cy - 84 * s), v2(cx + 40 * s, cy - 44 * s)], width: 5 * s, color: col(C.steelTop), join: 'round' })
      }
    } else {
      room(l, false, t)
      crowd(l, wide ? [['seller-a', 0.2, 0.97], ['kwabena', 0.4, 0.97], ['market-you', 0.6, 0.97], ['seller-b', 0.8, 0.97]] : [['seller-a', 0.2, 0.84], ['seller-b', 0.8, 0.84], ['kwabena', 0.33, 0.97], ['market-you', 0.68, 0.97]], wide ? 3.2 : 2.3, t, v.still, true)
    }
    k.popTransform()
  }
}
