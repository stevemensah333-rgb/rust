// The studio pictures, drawn on the shared engine: the room, three spoons in
// two dishes, the electron close-up, the practice plate and the ending.
// Drawing only: which spoon brightens is decided by the lab.
import type { KAPLAYCtx } from 'kaplay'
import type { SetupId } from '../../content/exp5Studio'
import { C } from '../voyage/art'
import { SILVER, contact, foil, nanah, relay, spoon, studio } from './studioArt'
import { STUDIO_LAYOUTS, type StudioLayout } from './studioLayout'

export interface StudioView {
  scene: 'studio'
  mode: 'story' | 'bench' | 'close' | 'plate' | 'done'
  layout: 'wide' | 'tall'
  still: boolean
  beat: number
  placed: readonly SetupId[]
  soaked: boolean
  /** The spoons the lab brightens. */
  bright: readonly SetupId[]
  /** The spoon being asked about. */
  asking: SetupId | null
  /** Spoons left on the cloth. */
  waiting: number
  /** Close-up: electrons may move. Plate: it has been restored. */
  shown: boolean
}

/** Seconds the soak plays for; the screen waits as long before asking. */
export const SOAK_SECONDS = 4.5
const WATER = '#9fd6e8'

export function loadStudioArt(k: KAPLAYCtx): void {
  for (const l of Object.values(STUDIO_LAYOUTS)) k.loadSprite(`studio-${l.id}`, studio(l))
  const art = { 'spoon-dark': spoon(true), 'spoon-bright': spoon(false), foil: foil(false), 'foil-dark': foil(true), relay, 'contact-dark': contact(true), 'contact-bright': contact(false), nanah }
  for (const [name, src] of Object.entries(art)) k.loadSprite(name, src)
}

export function studioPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>, mix: (a: string, b: string, t: number) => ReturnType<KAPLAYCtx['rgb']>) {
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
  const room = (l: StudioLayout, t: number) => {
    k.drawSprite({ sprite: `studio-${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    // Dust drifts in the window light.
    for (let j = 0; j < 9; j++) k.drawCircle({ pos: v2((j * 0.137 * l.w + t * 6) % l.w, l.table * (0.2 + ((j * 0.37) % 0.6)) + Math.sin(t * 0.8 + j) * 8), radius: 2.5, color: col(C.paper), opacity: 0.4 })
  }
  /** Fades from the dark picture to the bright one; `g` is how far it has gone. */
  const fade = (from: string, to: string, at: { x: number; y: number }, w: number, h: number, g: number, angle = 0) => {
    const box = { pos: v2(at.x, at.y), anchor: 'center' as const, width: w, height: h, angle }
    k.drawSprite({ sprite: from, ...box })
    if (g > 0) k.drawSprite({ sprite: to, ...box, opacity: g })
  }
  const glint = (x: number, y: number, s: number, t: number) => {
    const p = 0.6 + Math.sin(t * 4) * 0.4
    k.drawPolygon({ pts: [v2(x, y - 16 * s * p), v2(x + 4 * s, y - 4 * s), v2(x + 16 * s * p, y), v2(x + 4 * s, y + 4 * s), v2(x, y + 16 * s * p), v2(x - 4 * s, y + 4 * s), v2(x - 16 * s * p, y), v2(x - 4 * s, y - 4 * s)], color: col(C.paper), outline: { width: 2, color: col(C.harbour) } })
  }
  const electron = (x: number, y: number, s: number) => {
    k.drawCircle({ pos: v2(x, y), radius: 9 * s, color: col(C.spark), outline: { width: 2, color: col(C.ink) } })
    k.drawRect({ pos: v2(x, y), anchor: 'center', width: 8 * s, height: 2.6 * s, color: col(C.ink) })
  }

  const bench = (v: StudioView, l: StudioLayout, dt: number, t: number) => {
    room(l, t)
    since(`soak:${v.soaked}`, dt)
    const g = !v.soaked ? 0 : v.still ? 1 : Math.max(0, Math.min(1, (age - 0.6) / (SOAK_SECONDS - 1.4)))
    const s = l.spoon / 216
    const sh = (l.spoon * 60) / 220
    const cl = l.cloth
    k.drawRect({ pos: v2(cl.x, cl.y), width: cl.w, height: cl.h, radius: 12, color: col('#8fb3cc'), outline: ink(3) })
    for (let i = 1; i < 6; i++) k.drawLine({ p1: v2(cl.x + (cl.w * i) / 6, cl.y + 6), p2: v2(cl.x + (cl.w * i) / 6, cl.y + cl.h - 6), width: 2, color: col(C.paper), opacity: 0.35 })
    for (let i = 0; i < v.waiting; i++) k.drawSprite({ sprite: 'spoon-dark', pos: v2(cl.x + cl.w / 2, cl.y + cl.h * (0.24 + i * 0.26)), anchor: 'center', width: Math.min(l.spoon, cl.w * 0.86), height: (Math.min(l.spoon, cl.w * 0.86) * 60) / 220 })
    for (const [box, wet] of [[l.bath, true], [l.dry, false]] as const) {
      k.drawRect({ pos: v2(box.x, box.y), width: box.w, height: box.h, radius: 26 * s, color: col(C.paper), opacity: 0.55, outline: ink(4) })
      k.drawRect({ pos: v2(box.x + 11, box.y + 11), width: box.w - 22, height: box.h - 22, radius: 18 * s, color: col(wet ? WATER : C.pale), outline: { width: 2, color: col(C.steelDark) } })
    }
    const foilAt = (p: { x: number; y: number }, dark: number) => fade('foil', 'foil-dark', { x: p.x, y: p.y + 14 * s }, l.spoon * 1.12, (l.spoon * 1.12 * 88) / 240, dark)
    foilAt(l.rest.contact, v.bright.includes('contact') ? g : 0)
    foilAt(l.rest.dry, v.bright.includes('dry') ? g : 0)
    for (const id of ['contact', 'noncontact', 'dry'] as const) {
      const at = l.rest[id]
      if (!v.placed.includes(id)) continue
      const lift = v.asking === id && !v.still ? Math.sin(t * 5) * 2.5 : 0
      const bright = v.bright.includes(id) ? g : 0
      fade('spoon-dark', 'spoon-bright', { x: at.x, y: at.y - 6 * s + lift }, l.spoon, sh, bright)
      if (bright === 1) glint(at.x - l.spoon * 0.34, at.y - 20 * s, s, t)
    }
    // Light on the water, and steam: the bath is hot.
    for (let j = 0; j < 7; j++) k.drawRect({ pos: v2(l.bath.x + l.bath.w * (0.08 + j * 0.125) + Math.sin(t * 1.3 + j) * 7, l.bath.y + l.bath.h * (0.2 + (j % 3) * 0.28)), width: 30 * s, height: 3, radius: 2, color: col(C.paper), opacity: 0.6 })
    if (v.soaked && g < 1 && !v.still) for (let j = 0; j < 9; j++) {
      const p = (t * 0.8 + j / 9) % 1
      k.drawCircle({ pos: v2(l.rest.contact.x + (j - 4) * 22 * s, l.rest.contact.y + 14 * s - p * 40 * s), radius: (3 + (j % 3)) * s, color: col(C.paper), outline: { width: 1.5, color: col(C.harbourDark) }, opacity: 1 - p })
    }
    for (let j = 0; j < 4; j++) {
      const x = l.bath.x + l.bath.w * (0.2 + j * 0.2)
      k.drawLines({ pts: Array.from({ length: 10 }, (_, i) => v2(x + Math.sin(i * 0.8 + t * 2.4 + j) * 6 * s, l.bath.y - 6 - i * 6 * s)), width: 4 * s, color: col(C.paper), opacity: 0.55 })
    }
  }

  /** Foil and silver touching in the bath, cut through and very large. */
  const close = (v: StudioView, l: StudioLayout, dt: number, t: number) => {
    since(`close:${v.shown}`, dt)
    const wide = l.id === 'wide'
    const g = !v.shown ? 0 : v.still ? 0.75 : Math.min(1, age / 7)
    const u = wide ? 1 : 0.62
    k.drawRect({ pos: v2(0, 0), width: l.w, height: l.h, gradient: [col('#b9e2ee'), col('#6db6d2')] })
    const mid = l.w / 2
    const top = l.h * 0.56
    const under = l.h
    k.drawRect({ pos: v2(0, top), width: mid, height: under - top, color: mix('#dfe4e8', '#c3cacf', g), outline: ink(4) })
    k.drawRect({ pos: v2(mid, top), width: mid, height: under - top, color: col(SILVER.bright), outline: ink(4) })
    for (let i = 0; i < 5; i++) k.drawLine({ p1: v2(mid + 40 * u + i * mid * 0.18, under - 30 * u), p2: v2(mid + 90 * u + i * mid * 0.18, under - 90 * u), width: 6 * u, color: col(C.paper) })
    // The tarnish goes patch by patch, and nothing below it is lost.
    const n = wide ? 22 : 14
    for (let j = 0; j < n; j++) {
      const born = ((j * 0.618) % 1) * 0.8
      const left = 1 - Math.max(0, Math.min(1, (g - born) * 5))
      if (left <= 0) continue
      const x = mid + ((j + 0.5) * mid) / n
      k.drawEllipse({ pos: v2(x, top + 3), radiusX: (mid / n) * 0.75, radiusY: (17 + (j % 3) * 5) * u, color: col(j % 2 ? SILVER.dark : SILVER.darkShade), opacity: left })
    }
    // The foil darkens as it gives electrons away.
    for (let j = 0; j < 15 * g; j++) k.drawEllipse({ pos: v2(mid * (0.05 + ((j * 0.37) % 0.9)), top + (5 + (j % 3) * 7) * u), radiusX: (19 + (j % 4) * 6) * u, radiusY: (8 + (j % 2) * 4) * u, color: col('#7b858c'), opacity: 0.8 })
    // Ions in the bath, drifting whether or not the loop is closed.
    for (let j = 0; j < (wide ? 18 : 12); j++) {
      const plus = j % 2 === 0
      const x = (j * 137 * u * 1.3 + (v.still ? 0 : t) * (plus ? 14 : -14) + 4000) % l.w
      const y = l.h * (0.14 + ((j * 0.37) % 1) * 0.34)
      k.drawCircle({ pos: v2(x, y), radius: 13 * u, color: col(plus ? C.spray : C.paper), outline: { width: 2.5, color: col(C.ocean) } })
      k.drawRect({ pos: v2(x, y), anchor: 'center', width: 12 * u, height: 2.6, color: col(C.ink) })
      if (plus) k.drawRect({ pos: v2(x, y), anchor: 'center', width: 2.6, height: 12 * u, color: col(C.ink) })
    }
    if (g <= 0) return
    const count = wide ? 9 : 6
    for (let j = 0; j < count; j++) {
      const p = v.still ? (j + 0.5) / count : (t * 0.16 + j / count) % 1
      // Through the foil, across where they touch, and up to the tarnish.
      const x = l.w * (0.2 + p * 0.58)
      const y = top + (under - top) * 0.62 - (p > 0.72 ? ((p - 0.72) / 0.28) * (under - top) * 0.46 : 0)
      electron(x, y, 1.5 * u)
    }
  }

  const plate = (v: StudioView, l: StudioLayout, dt: number, t: number) => {
    room(l, t)
    since(`plate:${v.shown}`, dt)
    const wide = l.id === 'wide'
    const g = !v.shown ? 0 : v.still ? 1 : Math.max(0, Math.min(1, (age - 0.3) / 2.6))
    const s = wide ? 1.12 : 0.86
    const [x, y] = [wide ? 430 : 220, wide ? 420 : 430]
    k.drawRect({ pos: v2(x, y + 116 * s), anchor: 'center', width: 230 * s, height: 26 * s, radius: 8, color: col(C.sandDark), outline: ink(3) })
    k.drawSprite({ sprite: 'relay', pos: v2(x, y), anchor: 'center', width: 320 * s, height: 220 * s })
    for (const side of [-1, 1]) {
      const at = { x: x + side * 60 * s, y: y - 4 * s }
      fade('contact-dark', 'contact-bright', at, 90 * s, 90 * s, g)
      if (g === 1) glint(at.x - 22 * s, at.y - 24 * s, s, t + side)
    }
    // The signal through the contacts, rough or smooth.
    const box = wide ? { x: 720, y: 330, w: 320, h: 180 } : { x: 60, y: 560, w: 320, h: 104 }
    k.drawRect({ pos: v2(box.x, box.y), width: box.w, height: box.h, radius: 16, color: col(C.deep), outline: ink(4) })
    k.drawRect({ pos: v2(box.x + 14, box.y + 14), width: box.w - 28, height: box.h - 28, radius: 8, color: col('#20323a') })
    const pts = Array.from({ length: 70 }, (_, i) => {
      const noise = Math.sin(i * 12.9898 + Math.floor(t * 9) * 4.1) * (1 - g)
      return v2(box.x + 24 + (i * (box.w - 48)) / 69, box.y + box.h / 2 + (Math.sin(i * 0.28 - t * 3) * 0.6 + noise * (i % 2 ? 1.1 : -1.1)) * box.h * 0.27)
    })
    k.drawLines({ pts, width: 5, color: mix('#e0a83c', C.spark, g), join: 'round' })
  }

  const folk = (name: string, x: number, y: number, s: number, hop = 0) => {
    k.drawEllipse({ pos: v2(x, y), radiusX: 26 * s, radiusY: 4 * s, color: col(C.ink), opacity: 0.28 })
    k.drawSprite({ sprite: name, pos: v2(x, y - hop), anchor: 'bot', width: 60 * s, height: 110 * s })
  }

  return (v: StudioView, dt: number, clock: number) => {
    const l = STUDIO_LAYOUTS[v.layout]
    const t = v.still ? 1 : clock
    const wide = l.id === 'wide'
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    if (v.mode === 'bench') bench(v, l, dt, t)
    else if (v.mode === 'close') close(v, l, dt, t)
    else if (v.mode === 'plate') plate(v, l, dt, t)
    else if (v.mode === 'story') {
      room(l, t)
      if (v.beat === 0) folk('nanah', l.w * 0.5, l.h * 0.97, wide ? 3.3 : 2.9)
      else {
        const s = wide ? 620 : 390
        k.drawEllipse({ pos: v2(l.w / 2, l.h * (wide ? 0.85 : 0.73)), radiusX: s * 0.5, radiusY: s * 0.09, color: col(C.ink), opacity: 0.18 })
        k.drawSprite({ sprite: 'spoon-dark', pos: v2(l.w / 2, l.h * (wide ? 0.82 : 0.71)), anchor: 'center', width: s, height: (s * 60) / 220, angle: -6 })
      }
    } else {
      room(l, t)
      const s = wide ? 3.4 : 2.7
      const cheer = v.still ? 0 : Math.abs(Math.sin(t * 3.6)) * 12
      folk('nanah', l.w * (wide ? 0.36 : 0.26), l.h * 0.97, s)
      folk('intern', l.w * (wide ? 0.64 : 0.74), l.h * 0.97, s, cheer)
      const y = l.h * (wide ? 0.62 : 0.5) + (v.still ? 0 : Math.sin(t * 2) * 5)
      k.drawSprite({ sprite: 'spoon-bright', pos: v2(l.w / 2, y), anchor: 'center', width: wide ? 300 : 190, height: ((wide ? 300 : 190) * 60) / 220, angle: -14 })
      glint(l.w / 2 - (wide ? 100 : 62), y - 8, wide ? 1.5 : 1, t)
    }
    k.popTransform()
  }
}
