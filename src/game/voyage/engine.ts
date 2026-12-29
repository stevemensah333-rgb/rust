// The moving picture of the voyage, drawn with KAPLAY. It only draws what the
// view object says: no rules, text or input live here. Taps and labels are real
// HTML on top (Stage.tsx), so the picture can be missing and the game still works.
// One engine is kept for the page and moved between mounts, because starting
// several WebGL contexts is slow and browsers limit them.
import kaplay, { type KAPLAYCtx } from 'kaplay'
import { steelWoolTraits } from '../../ui/labframe/steelWoolView'
import { C, beaker, cabin, clipboard, crewArt, flask, people, rack, ship, town, wool } from './art'
import { drawHull, type Guard } from './hullScene'
import { foundryPainter, loadFoundryArt, type FoundryView } from '../foundry/foundryScene'
import { loadPlatingArt, platingPainter, type PlatingView } from '../plating/platingScene'
import { endingPainter, loadEndingArt, type EndingView } from '../ending/endingScene'
import { loadStudioArt, studioPainter, type StudioView } from '../studio/studioScene'
import { loadMarketArt, marketPainter, type MarketView } from '../market/marketScene'
import { bayPainter, loadBayArt, type BayView } from '../bay/bayScene'
import { CREW_ORDER, CUP_H, CUP_W, LAYOUTS, type StageLayout } from './layout'

export interface StageView {
  scene: 'crew' | 'bench' | 'hull' | 'dock'
  layout: StageLayout['id']
  met: readonly string[]
  /** Which liquid family each cup holds, for its tint. */
  salty: readonly boolean[]
  poured: readonly boolean[]
  codes: readonly (string | undefined)[]
  /** Cup to point at, or null. */
  focus: number | null
  fix: string | null
  /** The close-up shows this protection; run changes to play it again. */
  guard: Guard
  run: number
  still: boolean
  onDocked?: () => void
}

/** Anything the one shared engine can draw. */
export type AnyView = StageView | FoundryView | BayView | MarketView | StudioView | PlatingView | EndingView

interface CupLook {
  level: number
  rust: number
  dark: number
  murk: number
  brown: number
  broken: number
  pour: number
}

interface Engine {
  host: HTMLDivElement
  k: KAPLAYCtx
  view: AnyView | null
}

let engine: Engine | null = null
const CREW = CREW_ORDER

const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]

function start(): Engine {
  const host = document.createElement('div')
  host.className = 'voyage-canvas'
  const k = kaplay({
    root: host,
    global: false,
    focus: false,
    debug: false,
    background: hex(C.deep),
    pixelDensity: Math.min(window.devicePixelRatio || 1, 2),
    maxFPS: 60,
    loadingScreen: false,
  } as Parameters<typeof kaplay>[0])
  // Pure decoration: never a keyboard stop.
  host.querySelector('canvas')?.setAttribute('tabindex', '-1')
  const e: Engine = { host, k, view: null }
  const load = (name: string, src: string) => k.loadSprite(name, src)
  for (const l of Object.values(LAYOUTS)) load(`cabin-${l.id}`, cabin(l))
  const wideRack = rack(LAYOUTS.wide)
  load('rack', wideRack.src)
  load('clipboard', clipboard)
  load('beaker', beaker)
  load('wool', wool)
  load('flask', flask)
  load('ship', ship)
  load('town', town)
  people.forEach((src, i) => load(`person-${i}`, src))
  for (const [id, src] of Object.entries(crewArt)) load(`crew-${id}`, src)

  loadFoundryArt(k)
  loadBayArt(k)
  loadMarketArt(k)
  loadStudioArt(k)

  const col = (h: string) => k.rgb(...hex(h))
  const mix = (a: string, b: string, t: number) => {
    const [x, y] = [hex(a), hex(b)]
    return k.rgb(...(x.map((v, i) => v + (y[i]! - v) * t) as [number, number, number]))
  }
  const looks: CupLook[] = Array.from({ length: 4 }, () => ({ level: 0, rust: 0, dark: 0, murk: 0, brown: 0, broken: 0, pour: 0 }))
  const wasPoured = [false, false, false, false]
  const glow: Record<string, number> = {}
  let sail = 0
  let scene = ''
  let told = false
  let clock = 0
  let shown = ''
  let age = 0
  // Loaded when they are first shown, so the other games open no slower.
  let platingArt = false
  let endingArt = false

  const sea = (x: number, y: number, w: number, h: number, t: number, storm: boolean) => {
    k.drawRect({ pos: k.vec2(x, y), width: w, height: h, gradient: storm ? [col('#6d808c'), col('#a9bac3')] : [col('#8cc3dc'), col(C.spray)] })
    if (storm) for (let i = 0; i < 5; i++) k.drawEllipse({ pos: k.vec2(x + ((i * 0.23 + t * 0.006) % 1.1) * w, y + h * (0.12 + (i % 3) * 0.08)), radiusX: w * 0.13, radiusY: h * 0.12, color: col('#5c6e7a'), opacity: 0.55 })
    else k.drawCircle({ pos: k.vec2(x + w * 0.2, y + h * 0.24), radius: h * 0.09, color: col(C.sand) })
    const tones = storm ? ['#527082', '#3c5d70', '#2c4c5f'] : ['#4f9cc4', '#2f82b4', '#1e6fa8']
    const step = Math.max(4, w / 110)
    tones.forEach((tone, i) => {
      const base = y + h * (storm ? 0.5 + i * 0.15 : 0.62 + i * 0.12)
      const amp = h * (storm ? 0.055 : 0.014)
      for (let dx = 0; dx < w; dx += step) {
        const top = base + Math.sin(dx * 0.022 * (1 + i * 0.35) + t * (0.9 + i * 0.35)) * amp + Math.sin(dx * 0.05 + t * 1.7 + i) * amp * 0.4
        k.drawRect({ pos: k.vec2(x + dx, top), width: Math.min(step + 0.6, w - dx), height: Math.max(0, y + h - top), color: col(tone) })
      }
    })
    if (storm) for (let i = 0; i < 26; i++) {
      const rx = x + ((i * 97.3 + t * 40) % w)
      const ry = y + ((i * 53.7 + t * 260) % h)
      k.drawLine({ p1: k.vec2(rx, ry), p2: k.vec2(rx - 4, Math.min(y + h, ry + 13)), width: 1.4, color: col(C.paper), opacity: 0.35 })
    }
  }

  const drawCup = (i: number, l: StageLayout, v: StageView, t: number) => {
    const at = l.cups[i]!
    const s = looks[i]!
    const traits = steelWoolTraits(v.codes[i])
    const early = v.codes[i] === 'wool-extensive-early'
    k.pushTransform()
    k.pushTranslate(k.vec2(at.x, at.y))
    k.pushScale(k.vec2(l.cupScale))
    k.drawEllipse({ pos: k.vec2(0, 2), radiusX: 92, radiusY: 10, color: col(C.ink), opacity: 0.28 })
    if (v.focus === i) k.drawRect({ pos: k.vec2(0, -CUP_H / 2 + 4), anchor: 'center', width: CUP_W + 24, height: CUP_H + 34, radius: 18, fill: false, outline: { width: 5, color: col(C.paper) }, opacity: v.still ? 1 : 0.75 + Math.sin(t * 4) * 0.25 })
    const height = 136 * s.level
    if (height > 1) {
      const body = s.brown > 0.01 ? mix('#cfe4ee', C.rust2, s.brown) : mix(v.salty[i] ? '#c3e2df' : '#cfe4f2', '#c9c2a4', s.murk)
      k.drawRect({ pos: k.vec2(-73, -7 - height), width: 146, height, radius: [0, 0, 16, 16], color: body, opacity: 0.72 + s.brown * 0.16 })
      k.drawEllipse({ pos: k.vec2(0, -7 - height), radiusX: 73, radiusY: 8, color: k.lerp(body, col(C.paper), 0.45), opacity: 0.9 })
    }
    const steelToRust = s.dark > 0.01 ? mix(C.rust2, C.rust4, s.dark) : mix('#ffffff', C.rust2, s.rust)
    const sag = 1 - s.broken * 0.3
    k.drawSprite({ sprite: 'wool', pos: k.vec2(0, -9), anchor: 'bot', width: 128 + s.broken * 14, height: 94 * sag, color: steelToRust })
    if (s.broken > 0.05) for (let j = 0; j < 9; j++) k.drawCircle({ pos: k.vec2(-58 + ((j * 37) % 116), -14 - ((j * 29) % 60) * s.broken), radius: 2.4 + (j % 3), color: col(j % 2 ? C.rust3 : C.rust2), opacity: s.broken })
    if (s.murk > 0.05 && s.brown < 0.05) for (let j = 0; j < 8; j++) k.drawCircle({ pos: k.vec2(-56 + ((j * 41) % 112), -12 - ((j * 17) % 22)), radius: 2, color: col('#8a7a63'), opacity: s.murk })
    if (traits.bubbles) for (let j = 0; j < 16; j++) {
      const p = v.still ? (j * 0.13) % 1 : (t * (0.35 + (j % 5) * 0.07) + j * 0.19) % 1
      k.drawCircle({ pos: k.vec2(-58 + ((j * 43) % 116) + Math.sin(t * 3 + j) * 3, -24 - p * 116), radius: 2.5 + (j % 4) * 1.4, color: col(C.paper), opacity: 0.75 * (1 - p * 0.5), outline: { width: 1, color: col(C.steelDark) } })
    }
    k.drawSprite({ sprite: 'beaker', pos: k.vec2(0, 6), anchor: 'bot', width: 200, height: 210 })
    if (early) for (let j = 0; j < 7; j++) {
      const p = v.still ? j / 7 : (t * 0.22 + j / 7) % 1
      k.drawCircle({ pos: k.vec2(Math.sin(t * 1.2 + j * 2) * 14 + (j - 3) * 9, -CUP_H - 6 - p * 74), radius: 9 + p * 16, color: col(C.paper), opacity: 0.3 * (1 - p) })
    }
    if (s.pour > 0) {
      k.drawRect({ pos: k.vec2(4, -CUP_H - 26), width: 7, height: 90 + (1 - s.level) * 90, color: col('#cfe4f2'), opacity: 0.85, radius: 3 })
      k.drawSprite({ sprite: 'flask', pos: k.vec2(52, -CUP_H - 60), anchor: 'center', width: 72, height: 96, angle: -112 })
    }
    k.popTransform()
  }

  const paintFoundry = foundryPainter(k, col, mix)
  const paintBay = bayPainter(k, col, mix)
  const paintMarket = marketPainter(k, col, mix)
  const paintStudio = studioPainter(k, col, mix)
  const paintPlating = platingPainter(k, col)
  const paintEnding = endingPainter(k, col)

  k.onDraw(() => {
    const v = e.view
    if (!v) return
    const dt = v.still ? 1 : Math.min(k.dt(), 0.25)
    if (!v.still) clock += dt
    const t = clock
    if (v.scene === 'foundry') {
      scene = v.scene
      paintFoundry(v, dt, t)
      return
    }
    if (v.scene === 'bay') {
      scene = v.scene
      paintBay(v, dt, t)
      return
    }
    if (v.scene === 'market') {
      scene = v.scene
      paintMarket(v, dt, t)
      return
    }
    if (v.scene === 'studio') {
      scene = v.scene
      paintStudio(v, dt, t)
      return
    }
    if (v.scene === 'plating') {
      scene = v.scene
      if (!platingArt) {
        platingArt = true
        loadPlatingArt(k)
      }
      paintPlating(v, dt, t)
      return
    }
    if (v.scene === 'ending') {
      scene = v.scene
      if (!endingArt) {
        endingArt = true
        loadEndingArt(k)
      }
      paintEnding(v, t)
      return
    }
    if (scene !== v.scene) {
      scene = v.scene
      sail = 0
      told = false
    }
    const l = LAYOUTS[v.layout]
    const fit = Math.max(k.width() / l.w, k.height() / l.h)
    k.pushTransform()
    k.pushScale(k.vec2(fit))
    const ease = (from: number, to: number, speed: number) => (v.still ? to : from + (to - from) * Math.min(1, dt * speed))

    if (v.scene === 'hull') {
      const id = `${v.guard}:${v.run}`
      if (shown !== id) {
        shown = id
        age = 0
      }
      age += dt
      drawHull(k, col, l, v.guard, age, t, v.still)
    } else if (v.scene === 'dock') {
      sea(0, 0, l.w, l.h, t, false)
      const wide = l.id === 'wide'
      const horizon = l.h * 0.62
      const size = wide ? 1 : 0.56
      k.drawSprite({ sprite: 'town', pos: k.vec2(l.w, horizon + 14), anchor: 'botright', width: 420 * size * 1.2, height: 170 * size * 1.2 })
      for (let dx = 0; dx < l.w; dx += 8) k.drawRect({ pos: k.vec2(dx, horizon + 8 + Math.sin(dx * 0.03 + t) * 3), width: 9, height: l.h, color: col('#2f82b4') })
      sail = v.still ? 1 : Math.min(1, sail + dt / 4.2)
      const smooth = 1 - (1 - sail) ** 2
      const pierX = l.w - (wide ? 380 : 170)
      const x = -240 * size + (pierX - 200 * size + 230 * size) * smooth
      const y = l.h * (wide ? 0.86 : 0.8) + (v.still ? 0 : Math.sin(t * 1.6) * 4)
      k.drawSprite({ sprite: 'ship', pos: k.vec2(x, y), anchor: 'bot', width: 420 * size, height: 230 * size, angle: v.still ? 0 : Math.sin(t * 1.1) * 1.2 })
      const hullY = y - 52 * size
      if (v.fix === 'paint') k.drawRect({ pos: k.vec2(x, hullY), anchor: 'center', width: 338 * size, height: 24 * size, color: col(C.harbour), opacity: 0.95, radius: 5, outline: { width: 2, color: col(C.ink) } })
      if (v.fix === 'zinc') for (let j = -2; j <= 2; j++) k.drawRect({ pos: k.vec2(x + j * 62 * size, hullY + 22 * size), anchor: 'center', width: 36 * size, height: 14 * size, color: col(C.zinc), radius: 3, outline: { width: 2.5, color: col(C.spark) } })
      if (v.fix === 'current') for (let j = 0; j < 10; j++) k.drawCircle({ pos: k.vec2(x - 165 * size + ((j * 34 + t * 40) % 330) * size, hullY + 14 * size), radius: 5 * size + 1, color: col(C.spark), outline: { width: 1.5, color: col(C.ink) } })
      for (let dx = 0; dx < l.w; dx += 8) k.drawRect({ pos: k.vec2(dx, y - 16 * size + Math.sin(dx * 0.035 + t * 1.4) * 4), width: 9, height: l.h, color: col('#1e6fa8'), opacity: 0.94 })
      const pierY = l.h * (wide ? 0.7 : 0.68)
      for (let j = 0; j < 5; j++) k.drawRect({ pos: k.vec2(pierX + 24 + j * (wide ? 84 : 36), pierY + 10), width: 16 * size + 4, height: l.h, color: col('#8b6f43'), outline: { width: 2, color: col(C.ink) } })
      k.drawRect({ pos: k.vec2(pierX, pierY), width: l.w - pierX + 10, height: 22, color: col(C.sandDark), outline: { width: 3, color: col(C.ink) } })
      if (sail >= 1) {
        people.forEach((_, j) => k.drawSprite({ sprite: `person-${j}`, pos: k.vec2(pierX + (wide ? 60 : 24) + j * (wide ? 76 : 36), pierY + 2 - (v.still ? 0 : Math.abs(Math.sin(t * 4 + j)) * 7)), anchor: 'bot', width: 60 * (wide ? 1.05 : 0.6), height: 110 * (wide ? 1.05 : 0.6) }))
        if (!told) {
          told = true
          v.onDocked?.()
        }
      }
    } else {
      sea(l.win.x, l.win.y, l.win.w, l.win.h, t, true)
      k.drawSprite({ sprite: `cabin-${l.id}`, pos: k.vec2(0, 0), width: l.w, height: l.h })
      if (v.scene === 'crew') {
        const all = v.met.length === CREW.length
        const p = l.crew
        // The loop between them: electrons through the metal, ions through the liquid.
        const loop = [p[0]!, p[1]!, p[2]!]
        for (let j = 0; j < 2; j++) k.drawLine({ p1: k.vec2(loop[j]!.x, loop[j]!.y), p2: k.vec2(loop[j + 1]!.x, loop[j + 1]!.y), width: 10, color: col(all ? C.steelTop : C.deep) })
        const last = p[3]!
        const low = l.id === 'wide' ? 74 : 0
        const ions = [k.vec2(p[2]!.x, p[2]!.y + low), k.vec2(last.x, last.y + low)]
        k.drawLine({ p1: ions[0]!, p2: ions[1]!, width: 10, color: col(all ? C.spray : C.deep) })
        if (all) for (let j = 0; j < 8; j++) {
          const u = ((v.still ? 0 : t * 0.25) + j / 8) % 1
          const seg = Math.min(1, Math.floor(u * 2))
          const a = loop[seg]!
          const b = loop[seg + 1]!
          k.drawCircle({ pos: k.vec2(a.x + (b.x - a.x) * (u * 2 - seg), a.y + (b.y - a.y) * (u * 2 - seg)), radius: 7, color: col(C.spark), outline: { width: 2, color: col(C.ink) } })
        }
        CREW.forEach((id, j) => {
          glow[id] = ease(glow[id] ?? 0, v.met.includes(id) ? 1 : 0, 6)
          const g = glow[id]!
          const hop = v.still ? 0 : Math.abs(Math.sin(t * 2.4 + j * 1.3)) * (4 + g * 9)
          const c = p[j]!
          k.drawEllipse({ pos: k.vec2(c.x, c.y + 84 * l.crewScale), radiusX: 58 * l.crewScale, radiusY: 9, color: col(C.ink), opacity: 0.3 })
          k.drawSprite({ sprite: `crew-${id}`, pos: k.vec2(c.x, c.y - hop), anchor: 'center', width: 160 * l.crewScale, height: 180 * l.crewScale, color: mix('#6d7a83', '#ffffff', g) })
        })
      } else {
        if (l.id === 'wide') k.drawSprite({ sprite: 'clipboard', pos: k.vec2(82, 222), width: 190, height: 252 })
        for (let i = 0; i < 4; i++) {
          const s = looks[i]!
          const tr = steelWoolTraits(v.codes[i])
          const early = v.codes[i] === 'wool-extensive-early'
          if (v.poured[i] && !wasPoured[i] && !v.still) s.pour = 1.1
          wasPoured[i] = v.poured[i]!
          s.pour = Math.max(0, s.pour - dt)
          s.level = v.poured[i] ? (v.still ? 1 : Math.min(1, s.level + dt / 1.1)) : 0
          s.rust = ease(s.rust, tr.rust ? 0.85 : early ? 0.95 : 0, 1.6)
          s.dark = ease(s.dark, tr.darkened ? 0.75 : 0, 1.6)
          s.murk = ease(s.murk, tr.murk ? 0.8 : 0, 1.6)
          // Teacher guide, cup 4 at 15–20 minutes: the wool and the solution are rust-coloured.
          s.brown = ease(s.brown, early ? 0.75 : tr.darkened ? 0.6 : 0, 1.4)
          s.broken = ease(s.broken, tr.disintegrated ? 1 : 0, 1.2)
          drawCup(i, l, v, t)
        }
        if (l.id === 'wide') k.drawSprite({ sprite: 'rack', pos: k.vec2(wideRack.x, 336), width: wideRack.w, height: 44, opacity: 0.95 })
      }
    }
    k.popTransform()
  })
  return e
}

/** Puts the picture into a container. Throws when this device cannot run WebGL. */
export function mountStage(container: HTMLElement): { update: (v: AnyView) => void; release: () => void } {
  if (!engine) {
    const probe = document.createElement('canvas').getContext('webgl')
    if (!probe) throw new Error('no WebGL')
    probe.getExtension('WEBGL_lose_context')?.loseContext()
    engine = start()
  }
  const e = engine
  container.append(e.host)
  return {
    update: (v) => {
      e.view = v
    },
    release: () => {
      e.view = null
      e.host.remove()
    },
  }
}
