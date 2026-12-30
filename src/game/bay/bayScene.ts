// The electrical bay pictures, drawn on the shared engine: the workbench with
// its orange cell, the introductions, the series row, two real cases and
// payday. Drawing only. The composition follows a Gemini-generated reference
// image supplied by the team (see CREDITS.md); no part of it is included.
import type { KAPLAYCtx } from 'kaplay'
import type { SampleId } from '../../content/exp3Bay'
import { STRIP_H, STRIP_W } from '../foundry/foundryLayout'
import { C, S, eyes, legs, person, rivet, roundRect, smile, uri } from '../voyage/art'
import { drawPay } from '../voyage/payScene'
import { BAY_LAYOUTS, type BayLayout } from './bayLayout'

export interface BayView {
  scene: 'bay'
  mode: 'story' | 'bench' | 'series' | 'case' | 'pay'
  layout: 'wide' | 'tall'
  still: boolean
  beat: number
  /** The juice is flowing and the copper strip is in. */
  rolled: boolean
  strip: SampleId | null
  /** Strips to leave out of the tray. */
  gone: readonly SampleId[]
  reversed: boolean
  /** The meter has a reading to respond to, so electrons may move. */
  live: boolean
  oranges: number
  beacon: 'off' | 'lit' | 'bright'
  site: 'ship' | 'statue'
  /** The case question has been answered, so the corrosion plays. */
  shown: boolean
  /** The ship has been repaired: barrier and zinc anode in place. */
  fixed: boolean
}

const FRUIT = { base: '#f29a2e', light: '#ffc061', dark: '#c9721a' }
const COPPER = { mid: '#c8838d', top: '#e4b0b8', dark: '#8c4a58' }
const PATINA = { mid: '#7fb8a4', dark: '#4f8a78', top: '#b4dccd' }
const LEAD = { red: '#c0392b', black: '#2b3036' }
const LAMP = { off: '#8c4b4b', on: '#ff5a4d', glow: '#ffb3a6' }
export const KWESI = { skin: '#50362a', shirt: C.harbour }

/** Cranes, quay and a ship in dry dock, seen through the window. */
function dockyard(l: BayLayout): string {
  const { w, h } = l.win
  const u = h / 232
  const crane = (x: number, s: number, flip: 1 | -1) => `<g transform="translate(${x} ${h * 0.78}) scale(${s * u * flip} ${s * u})" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M-24 0L-13-84M24 0L13-84M-20-30L18-58M20-30L-18-58" fill="none" stroke="${C.sandDark}" stroke-width="8"/><path d="M-26 0h12M14 0h12" stroke-width="8"/>
    <rect x="-24" y="-116" width="50" height="34" rx="4" fill="${C.sandMid}"/><rect x="4" y="-110" width="16" height="14" rx="2" fill="${C.spray}"/>
    <path d="M-8-116L96-190L102-180L18-108z" fill="${C.sandMid}"/><path d="M12-124l14-3M34-140l14-3M56-156l14-3M78-172l14-3" fill="none"/></g>`
  const ship = `<g transform="translate(${w * 0.56} ${h * 0.44}) scale(${u * 1.08})" ${S}>
    <path d="M0 26H214L250-6L236 78Q232 92 214 92H34Q10 92 6 70z" fill="${C.deep}"/><path d="M5 62H240L236 78Q232 92 214 92H34Q10 92 6 70z" fill="#a4494a"/>
    <path d="M30 26V-8H128V26z" fill="${C.warm}"/><path d="M52-8V-36H112V-8z" fill="${C.warm}"/><path d="M58-26h48" stroke="${C.harbourDark}" stroke-width="8" stroke-linecap="butt"/><path d="M80-36V-76M66-58h28M72-68h16" fill="none"/>
    <path d="M14 26V-20h14V26z" fill="${C.sandMid}"/><path d="M42 10h70" stroke="${C.steelDark}" stroke-width="5" stroke-dasharray="8 8" fill="none"/></g>
    <g stroke="${C.ink}" stroke-width="2.5" fill="none">${[0.6, 0.73, 0.86].map((x) => `<path d="M${w * x} ${h * 0.92}v${-h * 0.2}m${16 * u} ${h * 0.2}v${-h * 0.2}m${-16 * u} ${h * 0.14}h${16 * u}m${-16 * u} ${-h * 0.07}h${16 * u}"/>`).join('')}</g>`
  return uri(w, h, l.id === 'wide' ? 1.6 : 2.5, `
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc3dc"/><stop offset="1" stop-color="#e4eff2"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#s)"/>
    ${[[0.16, 0.16, 1], [0.42, 0.24, 0.7], [0.86, 0.14, 0.9]].map(([x, y, s]) => `<g transform="translate(${w * x!} ${h * y!}) scale(${s! * u})" fill="${C.paper}" opacity=".85"><ellipse rx="42" ry="13"/><ellipse cx="-14" cy="-10" rx="20" ry="13"/><ellipse cx="14" cy="-8" rx="17" ry="11"/></g>`).join('')}
    <path d="M0 ${h * 0.62}H${w}V${h}H0z" fill="#6fb1cc"/><path d="M0 ${h * 0.74}H${w}V${h}H0z" fill="#4f9cc4"/>
    <path d="M0 ${h * 0.5}h${w * 0.13}v-${h * 0.08}h${w * 0.07}v${h * 0.3}H0z" fill="#9aa8b1" ${S}/>${[0.03, 0.08, 0.15].map((x) => `<rect x="${w * x}" y="${h * 0.55}" width="${w * 0.025}" height="${h * 0.05}" fill="${C.sand}" stroke="${C.ink}" stroke-width="2"/>`).join('')}
    <path d="M0 ${h * 0.76}H${w * 0.42}L${w * 0.36} ${h}H0z" fill="${C.steelTop}" ${S}/><path d="M0 ${h * 0.84}H${w * 0.4}" stroke="${C.steelDark}" stroke-width="2.5"/>
    ${crane(w * 0.31, 0.72, 1)}${crane(w * 0.13, 1, 1)}${ship}
    <path d="M${w * 0.52} ${h * 0.9}H${w}V${h}H${w * 0.49}z" fill="${C.steelTop}" ${S}/>`)
}

/** Brick walls, shelves, window and bench. `tray` adds the strip tray. */
function bay(l: BayLayout, tray: boolean): string {
  const { w, h, win, table } = l
  const wide = l.id === 'wide'
  const [bw, bh] = wide ? [66, 24] : [50, 20]
  const hole = roundRect(win.x, win.y, win.w, win.h, 6)
  let bricks = ''
  for (let y = 0, r = 0; y < table; y += bh, r++) for (let x = r % 2 ? -bw / 2 : 0, c = 0; x < w; x += bw, c++) {
    const tone = ['#8d6a62', '#97736a', '#836158', '#8d6a62', '#9d7a70'][(r * 7 + c * 3) % 5]
    bricks += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${bw - 3}" height="${bh - 3}" rx="2.5" fill="${tone}"/>`
  }
  const bars = [
    ...Array.from({ length: wide ? 7 : 4 }, (_, i) => `<path d="M${win.x + ((i + 1) * win.w) / (wide ? 8 : 5)} ${win.y}v${win.h}"/>`),
    ...[0.34, 0.67].map((f) => `<path d="M${win.x} ${win.y + win.h * f}h${win.w}"/>`),
  ].join('')
  const bottle = (x: number, y: number, tone: string, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" ${S}><rect x="-15" y="-46" width="30" height="46" rx="6" fill="${tone}"/><rect x="-10" y="-58" width="20" height="13" rx="3" fill="${C.sandDark}"/><rect x="-10" y="-32" width="20" height="16" fill="${C.notebook}" stroke-width="2"/></g>`
  const flask = (x: number, y: number, tone: string, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" ${S}><path d="M-7-54h14v20L25-6q3 6-4 6h-42q-7 0-4-6L-7-34z" fill="${C.pale}"/><path d="M-15-18h30L23-5q2 4-3 4h-40q-5 0-3-4z" fill="${tone}" stroke-width="2"/><path d="M-10-54h20" stroke-width="5"/></g>`
  const gauge = (x: number, y: number, r: number, a: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.sandMid}" ${S}/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2"/><path d="M${x} ${y}l${Math.cos(a) * r * 0.55} ${Math.sin(a) * r * 0.55}" ${S}/>`
  const pipe = (d: string) => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="24"/><path d="${d}" fill="none" stroke="${C.steel}" stroke-width="17"/><path d="${d}" fill="none" stroke="${C.steelTop}" stroke-width="4" opacity=".8"/>`
  const props = wide
    ? `<path d="M34 128H262" stroke="${C.ink}" stroke-width="17"/><path d="M34 128H262" stroke="${C.sandDark}" stroke-width="11"/><path d="M60 136v18l22-18M236 136v18l-22-18" fill="none" ${S}/>
       ${bottle(62, 120, '#8b7a9e')}${bottle(104, 120, C.sandMid, 0.82)}${bottle(146, 120, C.spray)}${flask(196, 120, '#b59ad0')}${flask(242, 120, '#7fb6e0', 0.9)}
       ${gauge(258, 190, 20, -0.8)}${gauge(214, 190, 20, -2.2)}
       ${pipe('M1006 0V60q0 18 18 18H1280')}${pipe('M1180 0V30')}<circle cx="1006" cy="34" r="15" fill="${C.steelTop}" ${S}/><circle cx="1150" cy="78" r="15" fill="${C.steelTop}" ${S}/>`
    : ''
  const plate = (x: number, y: number, sx: number, sy: number) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 0H64L46 18H18V46L0 64z" fill="${C.steelTop}" ${S}/>${rivet(13, 13, 5)}${rivet(44, 9, 3.5)}${rivet(9, 44, 3.5)}</g>`
  const cupboard = wide
    ? `<rect x="0" y="292" width="${w}" height="104" fill="${C.steelDark}" ${S}/><path d="M0 278H${w}V298H0z" fill="${C.sandDark}" ${S}/>${[130, 330, 530, 950, 1150].map((x) => `<rect x="${x - 88}" y="312" width="176" height="66" rx="5" fill="${C.steel}" ${S}/><path d="M${x - 24} 344q24 12 48 0" fill="none" ${S}/>`).join('')}`
    : `<rect x="0" y="236" width="${w}" height="94" fill="${C.steelDark}" ${S}/><path d="M0 224H${w}V240H0z" fill="${C.sandDark}" ${S}/>${[74, 220, 366].map((x) => `<rect x="${x - 62}" y="252" width="124" height="60" rx="5" fill="${C.steel}" ${S}/><path d="M${x - 18} 280q18 10 36 0" fill="none" ${S}/>`).join('')}`
  const t = l.trayBox
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pale}"/><stop offset="1" stop-color="${C.steelTop}"/></linearGradient>
    <clipPath id="c"><path clip-rule="evenodd" d="M0 0H${w}V${h}H0z${hole}"/></clipPath></defs>
    <g clip-path="url(#c)"><rect width="${w}" height="${table}" fill="#5c4a45"/>${bricks}</g>
    <g stroke="${C.ink}" stroke-width="${wide ? 7 : 5}">${bars}</g>
    <path d="${roundRect(win.x - 6, win.y - 6, win.w + 12, win.h + 12, 10)}" fill="none" stroke="${C.ink}" stroke-width="18"/><path d="${roundRect(win.x - 6, win.y - 6, win.w + 12, win.h + 12, 10)}" fill="none" stroke="${C.steelDark}" stroke-width="11"/>
    ${props}${cupboard}
    <path d="M0 ${h}V${table}H${w}V${h}z" fill="url(#t)" ${S}/><path d="M0 ${table + 8}H${w}" stroke="${C.paper}" stroke-width="4" opacity=".7"/>
    ${!tray ? '' : `<rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="16" fill="${C.steel}" ${S}/><rect x="${t.x + 8}" y="${t.y + 8}" width="${t.w - 16}" height="${t.h - 16}" rx="10" fill="${C.pale}" stroke="${C.ink}" stroke-width="2"/>`}
    <path d="${roundRect(4, 4, w - 8, h - 8, 8)}" fill="none" stroke="${C.ink}" stroke-width="12"/><path d="${roundRect(4, 4, w - 8, h - 8, 8)}" fill="none" stroke="${C.steel}" stroke-width="7"/>
    ${plate(0, 0, wide ? 1 : 0.6, wide ? 1 : 0.6)}${plate(w, 0, wide ? -1 : -0.6, wide ? 1 : 0.6)}${plate(0, h, wide ? 1 : 0.6, wide ? -1 : -0.6)}${plate(w, h, wide ? -1 : -0.6, wide ? -1 : -0.6)}`)
}

const orange = uri(200, 200, 2, `
  <circle cx="100" cy="104" r="88" fill="${FRUIT.base}" ${S}/><path d="M24 128a80 80 0 0 0 152 0a88 88 0 0 1-152 0z" fill="${FRUIT.dark}" opacity=".45"/>
  <ellipse cx="66" cy="66" rx="26" ry="17" transform="rotate(-34 66 66)" fill="${FRUIT.light}"/>
  ${[[60, 118], [88, 142], [122, 122], [146, 96], [104, 92], [132, 154], [72, 160], [40, 96], [156, 128]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${FRUIT.dark}" opacity=".7"/>`).join('')}`)
const glass = uri(STRIP_W + 12, STRIP_H + 2, 2.5, `<rect x="14" y="5" width="14" height="96" rx="7" fill="${C.spray}" ${S}/><path d="M18 14v76" stroke="${C.paper}" stroke-width="3" stroke-linecap="round"/>`)
const meter = uri(132, 224, 2.4, `
  <rect x="4" y="4" width="124" height="216" rx="20" fill="#e9b93f" ${S}/><rect x="13" y="13" width="106" height="198" rx="13" fill="#3d444b" ${S}/>
  <rect x="22" y="24" width="88" height="44" rx="6" fill="#cfe0d2" ${S}/>${[0, 1, 2].map((i) => `<rect x="${24 + i * 30}" y="78" width="24" height="10" rx="4" fill="${[C.harbour, C.steelDark, C.sandMid][i]}" stroke="${C.ink}" stroke-width="2"/>`).join('')}
  ${Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.75 + (i * 1.5) / 10); return `<circle cx="${66 + Math.cos(a) * 41}" cy="${134 + Math.sin(a) * 41}" r="2" fill="${C.pale}"/>` }).join('')}
  <circle cx="66" cy="134" r="30" fill="#23282d" ${S}/><path d="M66 134L46 114" stroke="${C.pale}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="42" cy="194" r="9" fill="${LEAD.black}" stroke="${C.pale}" stroke-width="2.5"/><circle cx="90" cy="194" r="9" fill="${LEAD.red}" stroke="${C.pale}" stroke-width="2.5"/>`)
const clip = (tone: string) => uri(34, 60, 2.5, `<path d="M9 4h16l3 24h-22z" fill="${tone}" ${S}/><path d="M9 28l3 28l4-6V28zM25 28l-3 28l-4-6V28z" fill="${C.steelTop}" ${S}/>`)
const lampBase = uri(120, 70, 2, `<path d="M8 66V52q0-12 14-12h76q14 0 14 12v14z" fill="${C.steelTop}" ${S}/><path d="M28 40V24h64v16z" fill="${C.steel}" ${S}/>${rivet(22, 54, 4)}${rivet(98, 54, 4)}`)
const dome = uri(80, 100, 2, `<path d="M6 96V42a34 34 0 0 1 68 0V96z" fill="${C.paper}" ${S}/>`)

const pale = '#f3f1e6'
const chalk = `stroke="${pale}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
const chalkLegs = legs.replaceAll(C.ink, pale)
const cast = {
  battery: uri(160, 180, 2, `${chalkLegs}<rect x="64" y="16" width="32" height="16" rx="4" fill="${C.sandMid}" ${chalk}/><rect x="36" y="30" width="88" height="122" rx="14" fill="${C.harbour}" ${chalk}/><path d="M36 62h88V44q0-14-14-14H50q-14 0-14 14z" fill="${C.sandMid}" ${chalk}/><path d="M80 38v16M72 46h16" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>${eyes(80, 88)}${smile(80, 108, 14)}<path d="M71 136h18" stroke="${pale}" stroke-width="5" stroke-linecap="round"/>`),
  orange: uri(160, 180, 2, `${chalkLegs}<circle cx="80" cy="92" r="58" fill="${FRUIT.base}" ${chalk}/><path d="M46 62q14-18 34-18" stroke="${FRUIT.light}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M80 36q-2-12 6-18" ${chalk} fill="none"/><path d="M84 28q18-16 34-4q-16 14-34 4z" fill="#6fa56a" ${chalk}/>${eyes(80, 86)}${smile(80, 106, 15)}`),
}

/** A rough figure of the statue: an old public landmark, drawn simply. */
const statue = uri(200, 330, 2, `
  <path d="M52 326V276h96v50z" fill="${C.steelTop}" ${S}/><path d="M64 276v-20h72v20z" fill="${C.pale}" ${S}/>
  <path d="M70 256Q66 180 82 132Q100 118 120 132Q134 180 130 256z" fill="${PATINA.mid}" ${S}/><path d="M86 150Q78 200 82 252M102 146Q98 200 102 252M116 152Q120 200 118 252" fill="none" stroke="${PATINA.dark}" stroke-width="4"/>
  <path d="M116 140L144 62L156 66L134 152z" fill="${PATINA.mid}" ${S}/><path d="M136 62h28l-6-14h-16z" fill="${PATINA.dark}" ${S}/><path d="M150 48q-14-14 0-34q14 20 0 34z" fill="${C.sand}" ${S}/>
  <rect x="62" y="150" width="26" height="36" rx="3" transform="rotate(-14 75 168)" fill="${PATINA.top}" ${S}/>
  <circle cx="100" cy="104" r="20" fill="${PATINA.top}" ${S}/><path d="M78 98Q100 80 122 98" fill="none" stroke="${PATINA.dark}" stroke-width="8"/>
  <path d="M80 92L66 78M88 86L80 66M100 83V60M112 86L120 66M120 92L134 78" ${S} fill="none"/>
  <circle cx="93" cy="106" r="2.5" fill="${C.ink}"/><circle cx="107" cy="106" r="2.5" fill="${C.ink}"/><path d="M94 114h12" ${S}/>`)
/** An aluminium ship with one steel housing, nobody's real vessel plan. */
const warship = uri(330, 240, 2, `
  <path d="M10 170H300L322 134L306 206Q302 220 286 220H44Q26 220 22 204z" fill="${C.pale}" ${S}/><path d="M20 196H309L306 206Q302 220 286 220H44Q26 220 22 204z" fill="${C.steelTop}" ${S}/>
  <path d="M96 170L112 118H226L250 170z" fill="${C.warm}" ${S}/><path d="M132 118L142 88H198L206 118z" fill="${C.warm}" ${S}/><path d="M124 136h92" stroke="${C.harbourDark}" stroke-width="10"/><path d="M168 88V44M150 62h36M156 52h24" fill="none" ${S}/>
  <path d="M22 178h52v34H30z" fill="${C.steelDark}" ${S}/>${rivet(34, 188)}${rivet(62, 188)}${rivet(40, 203)}${rivet(62, 203)}`)
const kwesi = person(KWESI.skin, KWESI.shirt, `<path d="M14 26q2-18 16-18t16 18z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2.5"/><path d="M11 26h38" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><path d="M32 12l-6 8h7l-5 7" fill="none" stroke="${C.ink}" stroke-width="2.5"/><path d="M24 40q6 5 12 0v3q-6 5-12 0z" fill="${C.ink}"/>`)

export function loadBayArt(k: KAPLAYCtx): void {
  for (const l of Object.values(BAY_LAYOUTS)) {
    k.loadSprite(`dock-${l.id}`, dockyard(l))
    k.loadSprite(`bay-${l.id}`, bay(l, true))
    k.loadSprite(`bay-clear-${l.id}`, bay(l, false))
  }
  const art = { orange, 'strip-glass': glass, meter, 'clip-red': clip(LEAD.red), 'clip-black': clip(LEAD.black), 'lamp-base': lampBase, 'lamp-dome': dome, 'cast-battery': cast.battery, 'cast-orange': cast.orange, statue, warship, kwesi }
  for (const [name, src] of Object.entries(art)) k.loadSprite(name, src)
}

export function bayPainter(k: KAPLAYCtx, col: (h: string) => ReturnType<KAPLAYCtx['rgb']>, mix: (a: string, b: string, t: number) => ReturnType<KAPLAYCtx['rgb']>) {
  type P = { x: number; y: number }
  const v2 = (x: number, y: number) => k.vec2(x, y)
  let playId = ''
  let age = 0
  let roll = 0
  let wasRolled: boolean | null = null
  let glow = 0
  const since = (id: string, dt: number) => {
    if (playId !== id) {
      playId = id
      age = 0
    }
    age += dt
  }

  const room = (l: BayLayout, tray: boolean, t: number) => {
    const { x, y, w, h } = l.win
    k.drawSprite({ sprite: `dock-${l.id}`, pos: v2(x, y), width: w, height: h })
    // The tall crane's hook swings, and the water glints.
    const u = h / 232
    const hx = x + w * 0.13 + 98 * u
    const hy = y + h * 0.78 - 184 * u
    const swing = Math.sin(t * 0.9) * 7 * u
    k.drawLine({ p1: v2(hx, hy), p2: v2(hx + swing, hy + 66 * u), width: 2, color: col(C.ink) })
    k.drawRect({ pos: v2(hx + swing, hy + 66 * u), anchor: 'top', width: 12 * u, height: 12 * u, radius: 3, color: col(C.sandDark), outline: { width: 2, color: col(C.ink) } })
    for (let j = 0; j < 7; j++) k.drawRect({ pos: v2(x + w * (0.42 + ((j * 0.137) % 0.14)) + Math.sin(t + j) * 5, y + h * (0.66 + (j % 5) * 0.055)), width: (14 + (j % 3) * 8) * u, height: 2.5, radius: 1, color: col(C.paper), opacity: 0.35 + Math.sin(t * 2 + j) * 0.25 })
    k.drawSprite({ sprite: `bay-${tray ? '' : 'clear-'}${l.id}`, pos: v2(0, 0), width: l.w, height: l.h })
  }

  /** Points along a hanging wire. */
  const wirePts = (a: P, b: P, sag: number) => Array.from({ length: 21 }, (_, i) => {
    const p = i / 20
    return v2(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p + Math.sin(p * Math.PI) * sag)
  })
  const wire = (pts: ReturnType<typeof wirePts>, tone: string, s = 1) => {
    k.drawLines({ pts, width: 10 * s, color: col(C.ink), join: 'round', cap: 'round' })
    k.drawLines({ pts, width: 5.5 * s, color: col(tone), join: 'round', cap: 'round' })
  }
  const electron = (p: P, s: number) => {
    k.drawCircle({ pos: v2(p.x, p.y), radius: 9 * s, color: col(C.spark), outline: { width: 2, color: col(C.ink) } })
    k.drawRect({ pos: v2(p.x, p.y), anchor: 'center', width: 8 * s, height: 2.6 * s, color: col(C.ink) })
  }
  const flow = (pts: ReturnType<typeof wirePts>, n: number, t: number, still: boolean, s: number, speed = 0.3) => {
    for (let j = 0; j < n; j++) {
      const p = (still ? (j + 0.5) / n : (t * speed + j / n) % 1) * (pts.length - 1)
      const i = Math.min(pts.length - 2, Math.floor(p))
      const at = pts[i]!.lerp(pts[i + 1]!, p - i)
      electron(at, s)
    }
  }
  const strip = (m: SampleId, x: number, y: number, s: number) => k.drawSprite({ sprite: `strip-${m}`, pos: v2(x, y), anchor: 'bot', width: (STRIP_W + 12) * s, height: (STRIP_H + 2) * s })
  const clipOn = (tone: 'red' | 'black', x: number, y: number, s: number) => k.drawSprite({ sprite: `clip-${tone}`, pos: v2(x, y), anchor: 'bot', width: 34 * s, height: 60 * s })
  const fruit = (x: number, y: number, r: number, angle = 0, squash = 0) => {
    k.drawEllipse({ pos: v2(x, y + r * 0.92), radiusX: r * 0.95, radiusY: r * 0.15, color: col(C.ink), opacity: 0.28 })
    k.drawSprite({ sprite: 'orange', pos: v2(x, y), anchor: 'center', width: r * 2.27 * (1 + squash), height: r * 2.27 * (1 - squash), angle })
  }
  /** The cut showing the juice, with ions drifting between the strips. */
  const juice = (x: number, y: number, r: number, t: number, still: boolean, live: boolean) => {
    k.drawEllipse({ pos: v2(x, y + r * 0.24), radiusX: r * 0.66, radiusY: r * 0.44, color: col('#ffd487'), outline: { width: 3, color: col(FRUIT.dark) } })
    for (let j = 0; j < 7; j++) {
      const p = still || !live ? (j * 0.31) % 1 : (t * 0.12 + j * 0.31) % 1
      const plus = j % 2 === 0
      const c = v2(x + (plus ? 1 - 2 * p : 2 * p - 1) * r * 0.46, y + r * (0.24 + (((j * 0.47) % 1) - 0.5) * 0.5))
      k.drawCircle({ pos: c, radius: r * 0.075, color: col(plus ? C.spray : C.paper), outline: { width: 1.8, color: col(C.ocean) } })
      k.drawRect({ pos: c, anchor: 'center', width: r * 0.075, height: 1.8, color: col(C.ink) })
      if (plus) k.drawRect({ pos: c, anchor: 'center', width: 1.8, height: r * 0.075, color: col(C.ink) })
    }
  }
  const lamp = (at: P & { s: number }, state: BayView['beacon'], t: number, dt: number, still: boolean) => {
    const goal = state === 'lit' ? 0.7 : state === 'bright' ? 1 : 0
    glow = still ? goal : glow + (goal - glow) * Math.min(1, dt * 4)
    const pulse = glow * (still ? 1 : 0.86 + Math.sin(t * 5) * 0.14)
    const top = at.y - 52 * at.s
    if (pulse > 0.02) {
      for (const [r, o] of [[120, 0.16], [86, 0.24], [58, 0.34]] as const) k.drawCircle({ pos: v2(at.x, top - 34 * at.s), radius: r * at.s * (0.7 + pulse * 0.4), color: col(LAMP.glow), opacity: o * pulse })
      for (let j = 0; j < 9; j++) {
        const a = Math.PI * (1.02 + (j * 0.96) / 8)
        const [r1, r2] = [64 * at.s, (64 + 26 * pulse) * at.s]
        k.drawLine({ p1: v2(at.x + Math.cos(a) * r1, top - 30 * at.s + Math.sin(a) * r1), p2: v2(at.x + Math.cos(a) * r2, top - 30 * at.s + Math.sin(a) * r2), width: 5 * at.s, color: col(LAMP.on), opacity: pulse })
      }
    }
    k.drawSprite({ sprite: 'lamp-dome', pos: v2(at.x, top + 8 * at.s), anchor: 'bot', width: 64 * at.s, height: 80 * at.s, color: mix(LAMP.off, LAMP.on, pulse) })
    k.drawRect({ pos: v2(at.x - 16 * at.s, top - 56 * at.s), width: 7 * at.s, height: 34 * at.s, radius: 4 * at.s, color: col(C.paper), opacity: 0.55 })
    k.drawSprite({ sprite: 'lamp-base', pos: v2(at.x, at.y), anchor: 'bot', width: 120 * at.s, height: 70 * at.s })
  }
  const meterAt = (m: P & { w: number; h: number }) => {
    k.drawSprite({ sprite: 'meter', pos: v2(m.x, m.y), width: m.w, height: m.h })
    return { black: { x: m.x + m.w * 0.318, y: m.y + m.h * 0.866 }, red: { x: m.x + m.w * 0.682, y: m.y + m.h * 0.866 } }
  }

  const bench = (v: BayView, l: BayLayout, dt: number, t: number) => {
    room(l, true, t)
    if (wasRolled === false && v.rolled && !v.still) roll = 1.6
    wasRolled = v.rolled
    roll = Math.max(0, roll - dt)
    const o = l.orange
    const wide = l.id === 'wide'
    lamp(l.beacon, v.beacon, t, dt, v.still)
    const jacks = meterAt(l.meter)
    const s = o.r / 84
    const cu = { x: o.x - o.r * 0.42, y: o.y - o.r * 0.1 }
    const me = { x: o.x + o.r * 0.42, y: o.y - o.r * 0.1 }
    const ready = v.rolled && roll === 0
    if (ready) {
      strip('Cu', cu.x, cu.y, 1.15 * s)
      if (v.strip) strip(v.strip, me.x, me.y, 1.15 * s)
    }
    const swing = roll > 0 ? Math.sin(roll * 7.8) * o.r * 0.7 : 0
    fruit(o.x + swing, o.y, o.r, swing * 1.6, roll > 0 ? 0.05 : 0)
    if (roll > 0) for (let j = 0; j < 6; j++) {
      const p = (t * 1.6 + j / 6) % 1
      k.drawCircle({ pos: v2(o.x + swing + (j - 2.5) * 22 * s, o.y - o.r * 0.7 - Math.sin(p * Math.PI) * 44 * s), radius: 5 * s, color: col(FRUIT.light), outline: { width: 2, color: col(FRUIT.dark) }, opacity: 1 - p })
    }
    if (!ready) return
    juice(o.x, o.y, o.r, t, v.still, v.live)
    const top = 106 * 1.15 * s - 16 * s
    // Clips sit on the strips; which colour goes where depends on the leads.
    const cuTop = { x: cu.x, y: cu.y - top }
    const meTop = v.strip ? { x: me.x, y: me.y - top } : { x: o.x + o.r * 1.05, y: l.table + (wide ? 66 : 40) }
    const [cuTone, meTone] = v.reversed ? (['black', 'red'] as const) : (['red', 'black'] as const)
    const up = -54 * s
    const cuWire = wirePts({ x: cuTop.x, y: cuTop.y + up + 6 }, jacks[cuTone], wide ? -46 : -34)
    const meWire = wirePts({ x: meTop.x, y: meTop.y + up + 6 }, jacks[meTone], wide ? 46 : 30)
    wire(cuWire, LEAD[cuTone], s)
    wire(meWire, LEAD[meTone], s)
    clipOn(cuTone, cuTop.x, cuTop.y + 8 * s, s)
    clipOn(meTone, meTop.x, meTop.y + 8 * s, s)
    // Electrons leave the test metal and arrive at the copper, whichever way the leads are.
    if (v.live) {
      // Slowly: a voltmeter lets only a trickle through.
      flow(meWire, 2, t, v.still, s, 0.1)
      flow([...cuWire].reverse(), 2, t, v.still, s, 0.1)
    }
    for (const [m, at] of Object.entries(l.tray) as [SampleId, P][]) if (!v.gone.includes(m) && m !== v.strip) strip(m, at.x, at.y, l.stripScale)
  }
  const trayOnly = (v: BayView, l: BayLayout) => {
    for (const [m, at] of Object.entries(l.tray) as [SampleId, P][]) if (!v.gone.includes(m) && m !== v.strip) strip(m, at.x, at.y, l.stripScale)
  }

  const series = (v: BayView, l: BayLayout, dt: number, t: number) => {
    room(l, false, t)
    const { at, r, meter: m, beacon: b } = l.row
    const s = r / 66
    since(`series:${v.oranges}`, dt)
    const jacks = meterAt(m)
    const n = v.oranges
    const reach = 106 * s - 14 * s
    const tops = at.slice(0, n).map((o) => ({ cu: { x: o.x - r * 0.42, y: o.y - r * 0.1 - reach }, mg: { x: o.x + r * 0.42, y: o.y - r * 0.1 - reach } }))
    const lift = -50 * s
    const on = v.beacon === 'lit' || v.beacon === 'bright'
    at.slice(0, n).forEach((o, i) => {
      const drop = i === n - 1 && n > 1 && !v.still ? Math.max(0, 1 - age / 0.5) : 0
      strip('Cu', o.x - r * 0.42, o.y - r * 0.1 - drop * 160, s)
      strip('Mg', o.x + r * 0.42, o.y - r * 0.1 - drop * 160, s)
      fruit(o.x, o.y - drop * 160, r)
      if (drop === 0) juice(o.x, o.y, r, t + i, v.still, on)
    })
    lamp(b, v.beacon, t, dt, v.still)
    // Copper of each orange joins the magnesium of the one before it.
    const paths: { pts: ReturnType<typeof wirePts>; rev: boolean }[] = []
    const link = (a: P, c: P, sag: number, tone: string) => {
      const pts = wirePts({ x: a.x, y: a.y + lift + 6 }, { x: c.x, y: c.y + lift + 6 }, sag)
      wire(pts, tone, s)
      paths.push({ pts, rev: false })
    }
    for (let i = 0; i < n - 1; i++) link(tops[i]!.mg, tops[i + 1]!.cu, -34 * s, i % 2 ? LEAD.red : LEAD.black)
    const first = { x: tops[0]!.cu.x, y: tops[0]!.cu.y + lift + 6 }
    const last = { x: tops[n - 1]!.mg.x, y: tops[n - 1]!.mg.y + lift + 6 }
    wire(wirePts(first, jacks.red, l.id === 'wide' ? -76 : -20), LEAD.red, s)
    wire(wirePts(last, jacks.black, l.id === 'wide' ? 26 : 34), LEAD.black, s)
    if (on) {
      // The beacon's two wires run along the bench, clear of the fruit.
      const low = Math.max(...at.map((o) => o.y)) + r * 1.16
      const around = (a: P, side: number, c: P) => [v2(a.x, a.y), v2(a.x + side, a.y + 26 * s), v2(a.x + side, low), v2(c.x, low), v2(c.x, c.y)]
      const plus = around(first, -r * 0.86, { x: b.x - 44 * b.s, y: b.y - 12 * b.s })
      const minus = wirePts(last, { x: b.x + (l.id === 'wide' ? -36 : 44) * b.s, y: b.y - 30 * b.s }, 60 * s)
      wire(plus as ReturnType<typeof wirePts>, LEAD.red, s)
      wire(minus, LEAD.black, s)
      flow(minus, 3, t, v.still, s)
      flow(([...plus].reverse()) as ReturnType<typeof wirePts>, 5, t, v.still, s, 0.16)
    }
    tops.forEach((p, i) => {
      clipOn(i === 0 ? 'red' : (i - 1) % 2 ? 'red' : 'black', p.cu.x, p.cu.y + 6 * s, s)
      clipOn(i === n - 1 ? 'black' : i % 2 ? 'red' : 'black', p.mg.x, p.mg.y + 6 * s, s)
    })
    if (on) for (const { pts } of paths) flow([...pts].reverse(), 2, t, v.still, s)
  }

  const story = (v: BayView, l: BayLayout, dt: number, t: number) => {
    const wide = l.id === 'wide'
    if (v.beat === 0) {
      room(l, false, t)
      const size = wide ? 3.3 : 2.9
      const [x, y] = [l.w * (wide ? 0.4 : 0.36), l.h * 0.96]
      k.drawEllipse({ pos: v2(x, y), radiusX: 26 * size, radiusY: 4 * size, color: col(C.ink), opacity: 0.3 })
      k.drawSprite({ sprite: 'kwesi', pos: v2(x, y), anchor: 'bot', width: 60 * size, height: 110 * size })
      lamp({ x: l.w * (wide ? 0.72 : 0.78), y: l.h * 0.92, s: wide ? 1.5 : 1 }, 'off', t, dt, v.still)
      const cr = wide ? 30 : 22
      const cx = l.w * (wide ? 0.17 : 0.2)
      if (wide) {
        for (const [dx, dy] of [[-1.1, -1], [0, -1.15], [1.1, -1], [-0.55, -1.8], [0.6, -1.75]] as const) k.drawSprite({ sprite: 'orange', pos: v2(cx + dx * cr * 1.7, l.h * 0.85 + dy * cr), anchor: 'center', width: cr * 2.2, height: cr * 2.2 })
        for (let j = 0; j < 3; j++) k.drawRect({ pos: v2(cx - cr * 3.4, l.h * 0.835 + j * 24), width: cr * 6.8, height: 21, radius: 4, color: col(C.sandMid), outline: { width: 3, color: col(C.ink) } })
      }
      return
    }
    k.drawRect({ pos: v2(0, 0), width: l.w, height: l.h, color: col(C.sandDark) })
    k.drawRect({ pos: v2(16, 16), width: l.w - 32, height: l.h - 32, radius: 10, color: col('#2f3f3d'), outline: { width: 4, color: col(C.ink) } })
    for (let i = 0; i < 7; i++) k.drawLine({ p1: v2(40, 70 + i * (l.h / 7)), p2: v2(l.w - 40, 60 + i * (l.h / 7)), width: 16, color: col('#ffffff'), opacity: 0.025 })
    const hop = v.still ? 0 : Math.abs(Math.sin(t * 3)) * 9
    const size = wide ? 1.7 : 1
    const loop = (cx: number, cy: number, w: number, h: number, inner = w / 2) => {
      const side = [v2(cx + w / 2, cy), v2(cx + w / 2, cy - h), v2(cx - w / 2, cy - h), v2(cx - w / 2, cy)]
      const pts = inner < w / 2 ? [v2(cx + inner, cy), ...side, v2(cx - inner, cy)] : side
      k.drawLines({ pts, width: 7, color: col(pale), join: 'round', cap: 'round' })
      flow(pts as ReturnType<typeof wirePts>, 7, t, v.still, wide ? 1.4 : 1, 0.14)
      const bulb = v2(cx, cy - h)
      k.drawCircle({ pos: bulb, radius: 46 * (wide ? 1 : 0.7), color: col(C.sand), opacity: 0.25 + (v.still ? 0.1 : Math.sin(t * 5) * 0.1) })
      k.drawCircle({ pos: bulb, radius: 25 * (wide ? 1 : 0.7), color: col(C.sand), outline: { width: 4, color: col(pale) } })
    }
    const y = l.h * (wide ? 0.66 : 0.62)
    if (v.beat === 1) {
      loop(l.w / 2, y + 6, wide ? 420 : 300, l.h * (wide ? 0.43 : 0.32), 42 * size)
      k.drawSprite({ sprite: 'cast-battery', pos: v2(l.w / 2, y - hop), anchor: 'center', width: 160 * size, height: 180 * size })
    } else if (v.beat === 2) {
      const gap = wide ? 190 : 96
      k.drawSprite({ sprite: 'cast-battery', pos: v2(l.w / 2 - gap, y), anchor: 'center', width: 160 * size, height: 180 * size })
      k.drawSprite({ sprite: 'cast-orange', pos: v2(l.w / 2 + gap, y - hop), anchor: 'center', width: 160 * size, height: 180 * size })
      for (let j = 0; j < 5; j++) {
        const p = v.still ? 0.4 : (t * 0.5 + j / 5) % 1
        k.drawCircle({ pos: v2(l.w / 2 + gap + (j - 2) * 34 * size * 0.7, y - 70 * size - Math.sin(p * Math.PI) * 60), radius: 7, color: col(FRUIT.light), opacity: 1 - p * 0.7 })
      }
    } else {
      const r = wide ? 118 : 92
      const cy = l.h * 0.68
      const [ax, bx] = [l.w / 2 + r * 0.45, l.w / 2 - r * 0.45]
      strip('Mg', ax, cy - r * 0.1, r / 62)
      strip('Cu', bx, cy - r * 0.1, r / 62)
      loop(l.w / 2, cy - r * 1.6, r * 0.9, l.h * 0.2)
      fruit(l.w / 2, cy, r)
      juice(l.w / 2, cy, r, t, v.still, true)
    }
  }

  /** Two metals touching under water, with a picture of the real thing beside them. */
  const site = (v: BayView, l: BayLayout, dt: number, t: number) => {
    const wide = l.id === 'wide'
    since(`${v.site}:${v.shown}:${v.fixed}`, dt)
    const g = !v.shown ? 0 : v.still ? 1 : Math.min(1, age / 7)
    const ship = v.site === 'ship'
    const view = wide ? { x: 0, y: 0, w: 500, h: l.h } : { x: 0, y: 0, w: l.w, h: 296 }
    const close = wide ? { x: 500, y: 0, w: 780, h: l.h } : { x: 0, y: 296, w: l.w, h: l.h - 296 }
    // The real thing.
    k.drawRect({ pos: v2(view.x, view.y), width: view.w, height: view.h, gradient: [col('#8cc3dc'), col('#e4eff2')] })
    const sea = view.y + view.h * (ship ? 0.68 : 0.8)
    const [iw, ih] = ship ? [330, 240] : [200, 330]
    const s = Math.min((view.w * 0.86) / iw, (view.h * (ship ? 0.7 : 0.86)) / ih)
    const bob = v.still || !ship ? 0 : Math.sin(t * 1.4) * 4
    if (!ship) k.drawEllipse({ pos: v2(view.x + view.w / 2, sea + 8), radiusX: view.w * 0.34, radiusY: view.h * 0.06, color: col('#8aa66b'), outline: { width: 3, color: col(C.ink) } })
    k.drawSprite({ sprite: ship ? 'warship' : 'statue', pos: v2(view.x + view.w / 2, sea + (ship ? 46 * s : 12) + bob), anchor: 'bot', width: iw * s, height: ih * s })
    for (let i = 0; i < 2; i++) {
      const base = sea + (ship ? 6 : 20) + i * 22
      for (let x = view.x; x < view.x + view.w; x += 10) k.drawRect({ pos: v2(x, base + Math.sin(x * 0.03 + t * 1.5 + i * 2) * 4), width: 11, height: view.y + view.h - base + 6, color: col(['#4f9cc4', '#2f82b4'][i]!), opacity: 0.92 })
    }
    if (!wide) k.drawRect({ pos: v2(0, view.h - 2), width: l.w, height: l.h - view.h + 2, color: col('#4f8fb0') })
    // The close-up.
    const steel = close.y + close.h * 0.56
    const under = close.y + close.h
    k.drawRect({ pos: v2(close.x, close.y), width: close.w, height: close.h, gradient: [col('#4f8fb0'), col('#2c5f7c')] })
    const mid = close.x + close.w / 2
    const [A, B] = ship ? ['#dfe4e8', '#7d8f9b'] : ['#8b98a2', COPPER.mid]
    const u = wide ? 1 : 0.62
    k.drawRect({ pos: v2(close.x, steel), width: close.w / 2, height: under - steel, color: col(A), outline: { width: 4, color: col(C.ink) } })
    k.drawRect({ pos: v2(mid, steel), width: close.w / 2, height: under - steel, color: col(B), outline: { width: 4, color: col(C.ink) } })
    if (!ship) {
      k.drawRect({ pos: v2(mid + 2, steel), width: close.w / 2, height: 12 * u, color: col(PATINA.mid) })
      // What is left of the old barrier.
      for (let j = 0; j < 4; j++) k.drawRect({ pos: v2(mid, steel + 14 + j * (under - steel) * 0.25), anchor: 'top', width: 20 * u, height: (under - steel) * (0.17 - (j % 2) * 0.05), radius: 5, color: col(C.sandDark), outline: { width: 3, color: col(C.ink) }, angle: j % 2 ? 7 : -5 })
    } else for (const f of [0.2, 0.55]) k.drawCircle({ pos: v2(mid + close.w * f * 0.7, steel + 34 * u), radius: 13 * u, color: col(C.steelTop), outline: { width: 3, color: col(C.ink) } })
    for (let j = 0; j < (wide ? 12 : 8); j++) {
      const c = v2(close.x + ((j * 137 + (v.still ? 0 : t) * (8 + (j % 3) * 4)) % close.w), close.y + close.h * (0.1 + ((j * 0.37) % 1) * 0.36))
      k.drawCircle({ pos: c, radius: 8 * u, color: col(C.spray), outline: { width: 2, color: col(C.ocean) } })
      k.drawRect({ pos: c, anchor: 'center', width: 8 * u, height: 2, color: col(C.ink) })
      if (j % 2) k.drawRect({ pos: c, anchor: 'center', width: 2, height: 8 * u, color: col(C.ink) })
    }
    if (v.fixed) {
      // The barrier parts the metals, and a zinc block gives its electrons to the aluminium.
      k.drawRect({ pos: v2(mid, steel - 14 * u), anchor: 'top', width: 34 * u, height: under - steel + 14 * u, color: col(C.sandDark), outline: { width: 4, color: col(C.ink) } })
      const zx = close.x + close.w * 0.22
      const zh = 86 * u * (1 - 0.35 * g)
      k.drawRect({ pos: v2(zx, steel), anchor: 'bot', width: 150 * u, height: zh, radius: 8, color: col(C.zinc), outline: { width: 4, color: col(C.ink) } })
      for (let j = 0; j < 6; j++) k.drawCircle({ pos: v2(zx + (j - 2.5) * 25 * u, steel - zh), radius: (6 + (j % 3) * 3) * u * g, color: col(C.pale), outline: { width: 1.5, color: col(C.steelDark) } })
      flow(wirePts({ x: zx, y: steel - 6 }, { x: mid - 50 * u, y: steel + 40 * u }, 60 * u), 4, t, v.still, 1.2 * u, 0.2)
      return
    }
    if (g <= 0) return
    // The anode (left) is eaten away; its electrons run into the cathode (right).
    const ax = close.x + close.w * 0.26
    const cx = close.x + close.w * 0.76
    const rx = 96 * u * (0.35 + g * 0.75)
    const ry = (under - steel) * 0.58 * (0.3 + g * 0.7)
    k.drawPolygon({ pts: Array.from({ length: 19 }, (_, j) => v2(ax + Math.cos((Math.PI * j) / 18) * rx, steel - 3 + Math.sin((Math.PI * j) / 18) * ry)), color: col('#2c5f7c') })
    // Iron makes rust; aluminium makes a white powder.
    const crust = ship ? [C.paper, C.pale, '#c3ccd3'] : [C.rust1, C.rust2, C.rust3]
    for (let j = 0; j < 17; j++) {
      const a = (Math.PI * j) / 16
      k.drawCircle({ pos: v2(ax + Math.cos(a) * rx, steel + Math.sin(a) * ry), radius: (8 + (j % 4) * 3) * u * (0.5 + g * 0.5), color: col(crust[j % 3]!), outline: ship ? { width: 1.5, color: col(C.steelDark) } : undefined } as Parameters<KAPLAYCtx['drawCircle']>[0])
    }
    const path = wirePts({ x: ax + rx + 14 * u, y: steel + (under - steel) * 0.5 }, { x: cx, y: steel + 22 * u }, 34 * u)
    flow(path, wide ? 7 : 5, t, v.still, 1.2 * u)
    for (let j = 0; j < 3; j++) {
      const p = v.still ? 0.5 + j * 0.2 : (t * 0.22 + j / 3) % 1
      const [x, y] = [cx + (j - 1) * 66 * u, steel - 18 * u - (1 - p) * close.h * 0.36]
      for (const d of [-8, 8]) k.drawCircle({ pos: v2(x + d * u, y), radius: 11 * u, color: col(C.paper), outline: { width: 2.5, color: col(C.harbourDark) }, opacity: p > 0.86 ? (1 - p) / 0.14 : 1 })
    }
  }

  return (v: BayView, dt: number, clock: number) => {
    const l = BAY_LAYOUTS[v.layout]
    const t = v.still ? 1 : clock
    k.pushTransform()
    k.pushScale(v2(Math.max(k.width() / l.w, k.height() / l.h), Math.max(k.width() / l.w, k.height() / l.h)))
    if (v.mode === 'bench') {
      bench(v, l, dt, t)
      if (!v.rolled || roll > 0) trayOnly(v, l)
    } else if (v.mode === 'series') series(v, l, dt, t)
    else if (v.mode === 'story') story(v, l, dt, t)
    else if (v.mode === 'case') site(v, l, dt, t)
    else {
      room(l, false, t)
      since('pay', dt)
      drawPay(k, col, l, { who: 'kwesi', ...KWESI }, age, t, v.still)
    }
    k.popTransform()
  }
}

