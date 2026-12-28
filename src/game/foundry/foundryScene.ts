// The foundry pictures, drawn on the voyage's shared engine: the test bench,
// the chalkboard dance, one reaction jar and payday. Drawing only.
// What each tube does comes in as the domain's display traits.
import type { KAPLAYCtx } from 'kaplay'
import type { MetalId } from '../../content/types'
import type { ReactionCard, SpecimenId } from '../../content/exp2Foundry'
import type { DisplacementTraits } from '../../ui/labframe/displacementView'
import { C, S, eyes, legs, person, rivet, roundRect, smile, uri } from '../voyage/art'
import { FOUNDRY_LAYOUTS, STRIP_H, STRIP_W, TUBE_H, TUBE_W, type FoundryLayout } from './foundryLayout'

export interface FoundryView {
  scene: 'foundry'
  mode: 'bench' | 'story' | 'card' | 'pay'
  layout: 'wide' | 'tall'
  still: boolean
  /** Oxide skin scrubbed off. */
  clean: boolean
  tubes: readonly (SpecimenId | null)[]
  traits: readonly (DisplacementTraits | undefined)[]
  /** Strips to leave out of the tray: in a tube, or in the learner's hand. */
  gone: readonly SpecimenId[]
  held: SpecimenId | null
  /** Timer state. 'done' shows the end without playing it. */
  react: 'off' | 'play' | 'done'
  run: number
  focus: number | null
  beat: number
  card: ReactionCard | null
  /** The card has been answered, so the result plays. */
  shown: boolean
}

/** Seconds of picture time for ten simulated minutes. */
export const REACT_SECONDS = 10

/** Freshly deposited copper: a darker, browner copper than the bright metal, and never a rust colour. */
const COAT = { top: '#c8838d', mid: '#a35f66', dark: '#74404a' }
/** The app's bright copper. */
const COPPER = { top: '#e4b0b8', mid: '#c8838d', dark: '#8c4a58' }
const BLUE = '#3f8fd6'
const METAL: Readonly<Record<MetalId, string>> = { Mg: '#dde3e7', Al: '#c6ced4', Zn: '#a7b4c0', Fe: '#8b98a2', Sn: '#bcc3c6', Pb: '#69737b', Cu: COPPER.mid }
/** When each change starts, as a share of the timer. Only the order is meaningful: aluminium is held back, tin is slow. */
const STARTS: Readonly<Record<SpecimenId, [number, number]>> = { Mg: [0, 0.35], Zn: [0.1, 0.55], Fe: [0.18, 0.7], Al: [0.42, 0.85], Sn: [0.45, 1], Pb: [0, 1] }

/** The room; `bench` adds the test tube rack and the metal tray. */
function workshop(l: FoundryLayout, bench: boolean): string {
  const { w, h, win } = l
  const wide = l.id === 'wide'
  const bh = wide ? 26 : 22
  const bw = wide ? 74 : 56
  let bricks = ''
  for (let y = 0, r = 0; y < h; y += bh, r++) for (let x = r % 2 ? -bw / 2 : 0; x < w; x += bw) if ((r * 7 + Math.round(x / bw) * 5) % 6 === 0) bricks += `<rect x="${x + 2}" y="${y + 2}" width="${bw - 4}" height="${bh - 4}" rx="3" fill="${(r + Math.round(x / bw)) % 4 ? '#706a6d' : '#5d585b'}"/>`
  const lines = Array.from({ length: Math.ceil(h / bh) }, (_, r) => `<path d="M0 ${r * bh}H${w}" />${Array.from({ length: Math.ceil(w / bw) + 1 }, (_x, c) => `<path d="M${c * bw + (r % 2 ? bw / 2 : 0)} ${r * bh}v${bh}"/>`).join('')}`).join('')
  const table = wide ? 446 : 556
  const pipe = wide
    ? `<path d="M1010 0V54q0 16 16 16H1280" fill="none" stroke="${C.ink}" stroke-width="22"/><path d="M1010 0V54q0 16 16 16H1280" fill="none" stroke="${C.steelTop}" stroke-width="15"/>${[[1010, 26], [1150, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="${C.steel}" ${S}/>`).join('')}`
    : ''
  const bars = Array.from({ length: wide ? 5 : 3 }, (_, i) => `<path d="M${win.x + ((i + 1) * win.w) / (wide ? 6 : 4)} ${win.y}v${win.h}" stroke="${C.ink}" stroke-width="6"/>`).join('')
  const rackY = l.tubes.filter((_, i) => i % (wide ? 6 : 3) === 0).map((p) => p.y)
  const x0 = l.tubes[0]!.x - (wide ? 66 : 62)
  const x1 = l.tubes.at(-1)!.x + (wide ? 66 : 62)
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pale}"/><stop offset="1" stop-color="${C.steelTop}"/></linearGradient></defs>
    <path fill="#67625f" fill-rule="evenodd" d="M0 0H${w}V${h}H0z${roundRect(win.x, win.y, win.w, win.h, 8)}"/>
    <clipPath id="c"><path clip-rule="evenodd" d="M0 0H${w}V${h}H0z${roundRect(win.x, win.y, win.w, win.h, 8)}"/></clipPath>
    <g clip-path="url(#c)">${bricks}<g stroke="#4d4947" stroke-width="2.5" fill="none">${lines}</g></g>
    ${bars}<path d="M${win.x} ${win.y + win.h * 0.45}h${win.w}" stroke="${C.ink}" stroke-width="6"/>
    <path d="${roundRect(win.x - 6, win.y - 6, win.w + 12, win.h + 12, 12)}" fill="none" stroke="${C.ink}" stroke-width="17"/><path d="${roundRect(win.x - 6, win.y - 6, win.w + 12, win.h + 12, 12)}" fill="none" stroke="${C.steelTop}" stroke-width="10"/>
    ${pipe}
    <path d="M0 ${h}V${table}H${w}V${h}z" fill="url(#t)" ${S}/>
    ${!bench ? '' : rackY.map((y) => `<rect x="${x0}" y="${y - TUBE_H * l.tubeScale * 0.72}" width="${x1 - x0}" height="${16 * l.tubeScale + 4}" rx="5" fill="${C.steel}" ${S}/><rect x="${x0}" y="${y - 6}" width="${x1 - x0}" height="${20 * l.tubeScale + 4}" rx="5" fill="${C.steel}" ${S}/>${[x0 + 14, x1 - 14].map((x) => `<path d="M${x} ${y - TUBE_H * l.tubeScale * 0.72 + 16}V${y - 6}" stroke="${C.ink}" stroke-width="12"/><path d="M${x} ${y - TUBE_H * l.tubeScale * 0.72 + 16}V${y - 6}" stroke="${C.steelTop}" stroke-width="6"/>${rivet(x, y + 4)}`).join('')}`).join('')}
${!bench ? '' : `<rect x="${l.trayBox.x}" y="${l.trayBox.y}" width="${l.trayBox.w}" height="${l.trayBox.h}" rx="12" fill="${C.sandDark}" ${S}/><rect x="${l.trayBox.x + 8}" y="${l.trayBox.y + 8}" width="${l.trayBox.w - 16}" height="${l.trayBox.h - 16}" rx="8" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2"/>`}
  `)
}

const stripArt: Readonly<Record<MetalId, string>> = Object.fromEntries(
  (Object.keys(METAL) as MetalId[]).map((m) => {
    const [cx, w] = [STRIP_W / 2 + 6, m === 'Mg' ? 16 : m === 'Al' ? 26 : 30]
    const body = m === 'Fe'
      ? `<path d="M${cx - 12} 5h24v8h-7v72l-5 16l-5-16V13h-7z" fill="${METAL.Fe}" ${S}/><path d="M${cx - 2} 16v64" stroke="${C.paper}" stroke-width="2.5" opacity=".6"/>`
      : m === 'Mg'
        ? `<path d="M${cx - 8} 5q9 12 2 26t2 26t-2 26t2 18h15q-7-8-1-18t-1-26t1-26t-2-26z" fill="${METAL.Mg}" ${S}/>`
        : `<rect x="${cx - w / 2}" y="5" width="${w}" height="96" rx="3" fill="${METAL[m]}" ${S}/><path d="M${cx - w / 2 + 6} 12v80" stroke="${C.paper}" stroke-width="3" opacity=".55"/>`
    return [m, uri(STRIP_W + 12, STRIP_H + 2, 2.5, body)]
  }),
) as Record<MetalId, string>

const tubeGlass = uri(TUBE_W + 16, TUBE_H + 10, 2, `
  <path d="M14 10V206a31 31 0 0 0 62 0V10" fill="${C.paper}" fill-opacity=".10" ${S}/><path d="M8 9H82" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><path d="M10 9H80" stroke="${C.pale}" stroke-width="4" stroke-linecap="round"/>
  <path d="M24 26V196" stroke="${C.paper}" stroke-width="5" stroke-linecap="round" opacity=".6"/>`)
const jarGlass = uri(300, 300, 2, `<path d="M24 14V262q0 26 26 26H250q26 0 26-26V14" fill="${C.paper}" fill-opacity=".10" stroke="${C.ink}" stroke-width="5"/><path d="M12 12H288" stroke="${C.ink}" stroke-width="13" stroke-linecap="round"/><path d="M14 12H286" stroke="${C.pale}" stroke-width="6" stroke-linecap="round"/><path d="M46 40V240" stroke="${C.paper}" stroke-width="9" stroke-linecap="round" opacity=".6"/>`)

const chalk = `stroke="#f3f1e6" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
const dancers = {
  Cu: uri(160, 180, 2, `${legs.replaceAll(C.ink, '#f3f1e6')}<circle cx="80" cy="92" r="56" fill="${COPPER.mid}" ${chalk}/><path d="M44 64q14-20 38-20" stroke="${COPPER.top}" stroke-width="7" fill="none" stroke-linecap="round"/>${eyes(80, 84)}${smile(80, 104, 14)}<path d="M80 136l-18-10v20zM80 136l18-10v20z" fill="${C.ink}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>`),
  Fe: uri(160, 180, 2, `${legs.replaceAll(C.ink, '#f3f1e6')}<rect x="28" y="40" width="104" height="110" rx="16" fill="${C.steel}" ${chalk}/><path d="M40 52H120" stroke="${C.pale}" stroke-width="6" stroke-linecap="round"/>${eyes(80, 84)}${smile(80, 104, 14)}<path d="M80 136l-18-10v20zM80 136l18-10v20z" fill="${C.harbourDark}" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/>`),
  SO4: uri(160, 180, 2, `${legs.replaceAll(C.ink, '#f3f1e6')}${[[80, 34], [80, 142], [30, 88], [130, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="${C.spray}" ${chalk}/>`).join('')}<circle cx="80" cy="88" r="42" fill="${C.sand}" ${chalk}/>${eyes(80, 80)}${smile(80, 98)}<path d="M62 44l-16-12v22zM62 44l14-10v20z" fill="${C.harbour}" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/>`),
}

const afua = person('#8A5A3B', C.harbour, `<path d="M14 26q2-18 16-18t16 18z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2.5"/><path d="M11 26h38" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><circle cx="14.5" cy="37" r="2.2" fill="${C.sand}" stroke="${C.ink}"/><circle cx="45.5" cy="37" r="2.2" fill="${C.sand}" stroke="${C.ink}"/><path d="M24 52l6 9l6-9" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/>`)
const intern = person('#6A4532', '#6a4fa3', `<path d="M15 27q0-16 15-16t15 16q-7-6-15-6t-15 6z" fill="${C.ink}"/><rect x="21" y="62" width="18" height="12" rx="2" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/><path d="M24 68h12" stroke="${C.ink}" stroke-width="2"/>`)
const envelope = uri(120, 80, 2, `<path d="M34 6h52v30H34z" fill="${C.spray}" ${S}/><path d="M60 11v18M65 15q-10-4-10 1t10 4t-10 4" fill="none" stroke="${C.ink}" stroke-width="2.5"/><path d="M6 24h108v50H6z" fill="${C.notebook}" ${S}/><path d="M6 24l54 28l54-28" fill="none" ${S}/>`)
const coin = uri(44, 44, 2, `<circle cx="22" cy="22" r="18" fill="${C.sand}" ${S}/><circle cx="22" cy="22" r="12.5" fill="none" stroke="${C.sandDark}" stroke-width="2.5"/><path d="M22 12v20M28 16.500q-12-5-12 1t12 5t-12 5" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round"/>`)

export function loadFoundryArt(k: KAPLAYCtx): void {
  for (const l of Object.values(FOUNDRY_LAYOUTS)) {
    k.loadSprite(`foundry-${l.id}`, workshop(l, true))
    k.loadSprite(`room-${l.id}`, workshop(l, false))
  }
  k.loadSprite('afua', afua)
  k.loadSprite('intern', intern)
  k.loadSprite('envelope', envelope)
  k.loadSprite('coin', coin)
  for (const [m, src] of Object.entries(stripArt)) k.loadSprite(`strip-${m}`, src)
  for (const [m, src] of Object.entries(dancers)) k.loadSprite(`dancer-${m}`, src)
  k.loadSprite('tube', tubeGlass)
  k.loadSprite('jar', jarGlass)
}

export function foundryPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>, mix: (a: string, b: string, t: number) => ReturnType<KAPLAYCtx['rgb']>) {
  const v2 = (x: number, y: number) => k.vec2(x, y)
  let playId = ''
  let age = 0
  let scrub = 0
  let wasClean: boolean | null = null
  /** Eased places of the dancers: copper, sulfate, iron. */
  const dance = { Cu: 0, SO4: 0, Fe: 0, give: 0 }
  let danceFor = ''

  const city = (l: FoundryLayout, t: number) => {
    const { x, y, w, h } = l.win
    k.drawRect({ pos: v2(x, y), width: w, height: h, gradient: [col('#8fb4c6'), col('#d9dfdc')] })
    const u = h / 104
    const stacks = [0.12, 0.34, 0.58, 0.84]
    stacks.forEach((sx, i) => {
      const px = x + sx * w
      const top = y + h * (0.28 + (i % 2) * 0.14)
      for (let j = 0; j < 4; j++) {
        const p = (t * 0.07 + j / 4 + i * 0.17) % 1
        const dy = p * 40 * u
        if (top - 8 - dy > y + 10) k.drawCircle({ pos: v2(px + p * 46 * u + Math.sin(t + j) * 2, top - 6 - dy), radius: (6 + p * 9) * u, color: col(C.paper), opacity: 0.55 * (1 - p) })
      }
      k.drawRect({ pos: v2(px - 8 * u, top), width: 16 * u, height: y + h - top, color: col('#5e6a72') })
      k.drawRect({ pos: v2(px - 10 * u, top), width: 20 * u, height: 6 * u, color: col('#47525a') })
      const bx = px + 14 * u
      const bw = Math.min(w * 0.14, x + w - bx)
      k.drawRect({ pos: v2(bx, y + h * 0.58), width: bw, height: h * 0.42, color: col('#73808a') })
      for (let j = 0; j < 3; j++) if (bx + (14 + j * 28) * u < bx + bw - 12 * u) k.drawRect({ pos: v2(bx + (10 + j * 28) * u, y + h * 0.7), width: 12 * u, height: 10 * u, color: col(C.sand) })
    })
  }

  /** One strip standing on (x, y). `coat` is the share covered by new metal. */
  const strip = (m: MetalId, x: number, y: number, s: number, coat: number, tone: { top: string; mid: string; dark: string }, dull: number, thin = 0) => {
    const w = (STRIP_W + 12) * s * (1 - thin * 0.35)
    const h = (STRIP_H + 2) * s
    k.drawSprite({ sprite: `strip-${m}`, pos: v2(x, y), anchor: 'bot', width: w, height: h, color: mix('#ffffff', '#8f979c', dull) })
    if (coat <= 0.01) return
    // The coat is a rough crust with flecks, so it reads without colour.
    const n = Math.round(95 * coat)
    for (let j = 0; j < n; j++) {
      const cy = y - h * (0.08 + ((j * 0.5698) % 1) * 0.84)
      const cx = x + (((j * 0.7549) % 1) - 0.5) * (m === 'Fe' || m === 'Mg' ? 13 : 27) * s
      k.drawCircle({ pos: v2(cx, cy), radius: (2.6 + (j % 3) * 1.1) * s * (0.5 + coat * 0.5), color: col(j % 4 === 0 ? tone.dark : j % 3 === 0 ? tone.top : tone.mid) })
    }
  }

  const bubbles = (x: number, y: number, w: number, h: number, n: number, t: number, a: number, s: number, still: boolean) => {
    for (let j = 0; j < n; j++) {
      const p = still ? (j * 0.17) % 1 : (t * (0.4 + (j % 4) * 0.09) + j * 0.21) % 1
      k.drawCircle({ pos: v2(x + (((j * 0.37) % 1) - 0.5) * w + Math.sin(t * 3 + j) * 2, y - p * h), radius: (2.2 + (j % 3) * 1.2) * s, color: col(C.paper), opacity: a * 0.85, outline: { width: 1, color: col(C.harbourDark) } })
    }
  }

  const bench = (v: FoundryView, l: FoundryLayout, dt: number, t: number) => {
    const s = l.tubeScale
    city(l, v.still ? 1 : t)
    k.drawSprite({ sprite: `foundry-${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    if (wasClean === false && v.clean && !v.still) scrub = 1.4
    wasClean = v.clean
    scrub = Math.max(0, scrub - dt)
    const id = `${v.react}:${v.run}`
    if (playId !== id) {
      playId = id
      age = 0
    }
    if (v.react === 'play') age += dt
    const p = v.react === 'off' ? 0 : v.react === 'done' || v.still ? 1 : Math.min(1, age / REACT_SECONDS)
    v.tubes.forEach((m, i) => {
      const { x, y } = l.tubes[i]!
      const tr = v.traits[i]
      const [from, to] = m ? STARTS[m] : [0, 1]
      const g = m ? Math.max(0, Math.min(1, (p - from) / (to - from))) : 0
      if (v.focus === i) k.drawRect({ pos: v2(x, y - (TUBE_H * s) / 2), anchor: 'center', width: (TUBE_W + 34) * s, height: (TUBE_H + 26) * s, radius: 16, fill: false, outline: { width: 5, color: col(C.paper) }, opacity: v.still ? 1 : 0.75 + Math.sin(t * 4) * 0.25 })
      const lh = 150 * s
      const lw = 58 * s
      let body = col(BLUE)
      if (tr?.blueFaded) body = mix(BLUE, '#bcdcea', g * 0.8)
      if (tr?.cloudy) body = mix(BLUE, '#9db8c4', g * 0.75)
      k.drawRect({ pos: v2(x - lw / 2, y - 5 * s - lh), width: lw, height: lh, radius: [0, 0, 28 * s, 28 * s], color: body, opacity: 0.8 })
      k.drawEllipse({ pos: v2(x, y - 5 * s - lh), radiusX: lw / 2, radiusY: 5 * s, color: k.lerp(body, col(C.paper), 0.45) })
      if (m && tr) {
        const coat = tr.deposit === 'none' ? 0 : g
        const tone = tr.deposit === 'copperDark' ? { top: '#8c4a58', mid: '#6b3843', dark: '#46232c' } : COAT
        strip(m, x, y - 14 * s, s, coat, tone, 0, tr.bubbles ? g : 0)
        if (tr.bubbles && v.react !== 'off') bubbles(x, y - 24 * s, 44 * s, 124 * s, 18, t, Math.min(1, g * 4), s, v.still)
        if (tr.cloudy) for (let j = 0; j < 12; j++) k.drawCircle({ pos: v2(x + (((j * 0.41) % 1) - 0.5) * 44 * s, y - (18 + ((j * 0.29) % 1) * 122) * s + Math.sin(t + j) * 2), radius: 7 * s, color: col(C.paper), opacity: 0.2 * g })
        // Aluminium's oxide skin, shown until it is broken through.
        if (tr.film !== 'none' && v.react !== 'off' && g < 1) k.drawRect({ pos: v2(x, y - 66 * s), anchor: 'center', width: 36 * s, height: 104 * s, radius: 6, fill: false, outline: { width: 2.5, color: col(C.paper) }, opacity: 0.8 * (1 - g) })
        if (tr.bubbles && g > 0.2) for (let j = 0; j < 4; j++) {
          const q = v.still ? j / 4 : (t * 0.25 + j / 4) % 1
          k.drawCircle({ pos: v2(x + Math.sin(t + j * 2) * 8, y - (TUBE_H + 4 + q * 34) * s), radius: (6 + q * 9) * s, color: col(C.paper), opacity: 0.35 * (1 - q) })
        }
      } else if (m) strip(m, x, y - 14 * s, s, 0, COPPER, 0)
      k.drawSprite({ sprite: 'tube', pos: v2(x, y + 3 * s), anchor: 'bot', width: (TUBE_W + 16) * s, height: (TUBE_H + 10) * s })
    })
    for (const [m, at] of Object.entries(l.tray) as [SpecimenId, { x: number; y: number }][]) {
      if (v.gone.includes(m)) continue
      const up = v.held === m ? 12 : 0
      const wool = scrub > 0 ? Math.sin(t * 22) * 3 : 0
      strip(m, at.x + wool, at.y - up, l.stripScale, 0, COPPER, v.clean ? scrub / 1.4 : 1)
      if (!v.clean) for (let j = 0; j < 9; j++) k.drawCircle({ pos: v2(at.x + (((j * 0.41) % 1) - 0.5) * 18 * l.stripScale, at.y - (12 + ((j * 0.37) % 1) * 76) * l.stripScale), radius: 2.4, color: col(C.pale), opacity: 0.9 })
      if (scrub > 0) k.drawSprite({ sprite: 'wool', pos: v2(at.x + Math.sin(t * 16) * 6, at.y - (20 + (scrub / 1.4) * 60) * l.stripScale), anchor: 'center', width: 48, height: 35 })
      if (v.clean && scrub === 0 && !v.still) {
        const q = (t * 0.5 + at.x * 0.013) % 3
        if (q < 0.5) k.drawPolygon({ pts: [[0, -9], [2, -2], [9, 0], [2, 2], [0, 9], [-2, 2], [-9, 0], [-2, -2]].map(([dx, dy]) => v2(at.x + 6 + dx! * Math.sin(q * 6.28), at.y - 66 * l.stripScale + dy! * Math.sin(q * 6.28))), color: col(C.paper), triangulate: true } as Parameters<KAPLAYCtx['drawPolygon']>[0])
      }
    }
  }

  const story = (v: FoundryView, l: FoundryLayout, dt: number, t: number) => {
    const wide = l.id === 'wide'
    k.drawRect({ pos: v2(0, 0), width: l.w, height: l.h, color: col(C.sandDark) })
    k.drawRect({ pos: v2(16, 16), width: l.w - 32, height: l.h - 32, radius: 10, color: col('#2f3f3d'), outline: { width: 4, color: col(C.ink) } })
    for (let i = 0; i < 7; i++) k.drawLine({ p1: v2(40, 70 + i * (l.h / 7)), p2: v2(l.w - 40, 60 + i * (l.h / 7)), width: 16, color: col('#ffffff'), opacity: 0.025 })
    // The bottom fifth is the bottom of the tube, where solid copper lands.
    const floor = l.h * (wide ? 0.84 : 0.74)
    k.drawRect({ pos: v2(20, floor), width: l.w - 40, height: 3, color: col('#f3f1e6'), opacity: 0.7 })
    const size = wide ? 1.5 : 0.76
    const W = 160 * size
    const span = wide ? l.w * 0.78 : l.w
    const left = { x: span * (wide ? 0.18 : 0.2), y: floor - 120 * size }
    const pos = [
      { Cu: left.x, SO4: left.x + W * 0.98, Fe: span + W, give: 0 },
      { Cu: left.x, SO4: left.x + W * 0.98, Fe: span * (wide ? 0.82 : 0.84), give: 0 },
      { Cu: left.x - W * 0.1, SO4: span * (wide ? 0.82 : 0.84) - W * 0.98, Fe: span * (wide ? 0.82 : 0.84), give: 1 },
    ][Math.min(v.beat, 2)]!
    const jump = v.still || danceFor !== l.id
    danceFor = l.id
    for (const key of ['Cu', 'SO4', 'Fe', 'give'] as const) dance[key] = jump ? pos[key] : dance[key] + (pos[key] - dance[key]) * Math.min(1, dt * (key === 'give' ? 1.1 : 1.8))
    const paired = v.beat >= 2 ? 'Fe' : 'Cu'
    const sway = v.still ? 0 : Math.sin(t * 3) * 9
    const hop = v.still ? 0 : Math.abs(Math.sin(t * 3)) * 9
    // Mr. Copper settles on the floor once he has his electrons back.
    const settle = dance.give > 0.85 ? (dance.give - 0.85) / 0.15 : 0
    const at = {
      Cu: v2(dance.Cu + (paired === 'Cu' ? sway : 0), left.y - (paired === 'Cu' ? hop : 0) + settle * 38 * size),
      SO4: v2(dance.SO4 + sway, left.y - hop),
      Fe: v2(dance.Fe + (paired === 'Fe' ? sway : 0), left.y - (paired === 'Fe' ? hop : 0)),
    }
    const hand = at[paired]
    k.drawLine({ p1: v2(hand.x, hand.y + 10), p2: v2(at.SO4.x, at.SO4.y + 10), width: 9, color: col('#f3f1e6') })
    for (const m of ['Cu', 'Fe', 'SO4'] as const) k.drawSprite({ sprite: `dancer-${m}`, pos: at[m], anchor: 'center', width: W, height: 180 * size, angle: v.still ? 0 : m === 'SO4' || m === paired ? Math.sin(t * 3) * 4 : 0 })
    if (settle > 0.5) for (let j = 0; j < 9; j++) k.drawCircle({ pos: v2(dance.Cu + (j - 4) * 17 * size, floor + 10 + (j % 2) * 7), radius: (8 + (j % 3) * 2) * size, color: col(j % 3 ? COPPER.mid : COPPER.dark), outline: { width: 2, color: col('#f3f1e6') } })
    // Two electrons cross from iron to copper.
    if (v.beat >= 1) for (const j of [0, 1]) {
      const q = Math.max(0, Math.min(1, dance.give * 1.15 - j * 0.12))
      const from = v2(at.Fe.x - 20 * size + j * 40 * size, at.Fe.y - 96 * size)
      const to = v2(at.Cu.x - 20 * size + j * 40 * size, at.Cu.y - 86 * size)
      const c = v2(from.x + (to.x - from.x) * q, from.y + (to.y - from.y) * q - Math.sin(q * Math.PI) * 70 * size)
      k.drawCircle({ pos: c, radius: 15 * size, color: col(C.spark), outline: { width: 3, color: col(C.ink) } })
      k.drawRect({ pos: c, anchor: 'center', width: 14 * size, height: 4 * size, color: col(C.ink) })
    }
  }

  const card = (v: FoundryView, l: FoundryLayout, dt: number, t: number) => {
    const c = v.card
    city(l, v.still ? 1 : t)
    k.drawSprite({ sprite: `room-${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    const wide = l.id === 'wide'
    const size = wide ? 1 : 0.9
    if (!c) return
    const id = `${c.id}:${v.shown}`
    if (playId !== id) {
      playId = id
      age = 0
    }
    age += dt
    const g = v.shown && c.deposit ? (v.still ? 1 : Math.min(1, age / 3)) : 0
    const x = l.mid.x
    const y = wide ? 530 : 630
    k.drawEllipse({ pos: v2(x, y), radiusX: 160 * size, radiusY: 14, color: col(C.ink), opacity: 0.35 })
    const liquid = { clear: '#dcecf2', green: '#cfe6cf', milky: '#f2f3f1' }[c.liquid]
    k.drawRect({ pos: v2(x - 124 * size, y - 206 * size), width: 248 * size, height: 194 * size, radius: [0, 0, 22, 22], color: col(liquid), opacity: 0.9 })
    k.drawEllipse({ pos: v2(x, y - 206 * size), radiusX: 124 * size, radiusY: 9, color: col(C.paper), opacity: 0.8 })
    const drop = v.still ? 1 : Math.min(1, v.shown ? 1 : age / 0.7)
    const tone = c.deposit === 'silver' ? { top: C.paper, mid: '#dfe5ea', dark: '#8d979f' } : { top: '#8b959c', mid: '#5b656c', dark: '#3a4248' }
    strip(c.strip, x, y - 24 * size - (1 - drop) * 170, 1.9 * size, g, tone, 0)
    k.drawSprite({ sprite: 'jar', pos: v2(x, y + 2), anchor: 'bot', width: 300 * size, height: 300 * size })
  }

  /** Afua hands over the pay; coins hop from the envelope to the intern. */
  const pay = (v: FoundryView, l: FoundryLayout, dt: number, t: number) => {
    city(l, v.still ? 1 : t)
    k.drawSprite({ sprite: `room-${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
    if (playId !== 'pay') {
      playId = 'pay'
      age = 0
    }
    age += dt
    const wide = l.id === 'wide'
    const size = wide ? 3.7 : 2.7
    const base = l.h * (wide ? 0.97 : 0.95)
    const gap = wide ? 196 : 118
    const x = l.w / 2
    const cheer = v.still ? 0 : Math.abs(Math.sin(t * 4)) * 12
    const both = [['afua', x - gap, 0], ['intern', x + gap, cheer]] as const
    for (const [who, at, hop] of both) {
      k.drawEllipse({ pos: v2(at, base), radiusX: 26 * size, radiusY: 4 * size, color: col(C.ink), opacity: 0.3 })
      k.drawSprite({ sprite: who, pos: v2(at, base - hop), anchor: 'bot', width: 60 * size, height: 110 * size })
    }
    const give = v.still ? 1 : Math.min(1, age / 1.4)
    const ease = 1 - (1 - give) ** 3
    const from = x - gap + 24 * size
    const ex = from + (x + gap - 30 * size - from) * ease
    const ey = base - 46 * size - Math.sin(ease * Math.PI) * 20
    const es = wide ? 1.35 : 0.8
    // An arm for each, so the envelope is held and not floating.
    for (const [sx, tone, skin] of [[x - gap + 15 * size, C.harbour, '#8A5A3B'], [x + gap - 15 * size, '#6a4fa3', '#6A4532']] as const) {
      const hand = v2(sx < x ? Math.min(ex - 40 * es, sx + 34 * size) : Math.max(ex + 40 * es, sx - 24 * size), ey + 18 * es)
      const shoulder = v2(sx, base - 44 * size)
      k.drawLine({ p1: shoulder, p2: hand, width: 9 * size * 0.7 + 6, color: col(C.ink) })
      k.drawLine({ p1: shoulder, p2: hand, width: 9 * size * 0.7, color: col(tone) })
      k.drawCircle({ pos: hand, radius: 4.6 * size, color: col(skin), outline: { width: 3, color: col(C.ink) } })
    }
    k.drawSprite({ sprite: 'envelope', pos: v2(ex, ey), anchor: 'center', width: 120 * es, height: 80 * es })
    for (let j = 0; j < 9; j++) {
      const p = v.still ? 0.2 + (j % 5) * 0.14 : Math.max(0, age - 1.3 - j * 0.12) / 1.5
      if (p <= 0 || (p >= 1 && !v.still)) continue
      const spread = (j - 4) * (wide ? 42 : 21)
      k.drawSprite({ sprite: 'coin', pos: v2(ex + spread * p, ey - 40 * es - Math.sin(Math.min(1, p) * Math.PI) * (wide ? 170 : 130)), anchor: 'center', width: 44 * es, height: 44 * es, angle: spread * p, opacity: v.still ? 1 : Math.min(1, (1 - p) * 4) })
    }
  }

  return (v: FoundryView, dt: number, t: number) => {
    const l = FOUNDRY_LAYOUTS[v.layout]
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    if (v.mode === 'bench') bench(v, l, dt, t)
    else if (v.mode === 'story') story(v, l, dt, t)
    else if (v.mode === 'card') card(v, l, dt, t)
    else pay(v, l, dt, t)
    k.popTransform()
  }
}
