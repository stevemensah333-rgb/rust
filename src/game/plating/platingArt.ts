// Original pictures for the plating floor, drawn in code from the design tokens.
import { characters } from '../../content/characters'
import { C, S, person, uri } from '../voyage/art'
import type { PlatingLayout } from './platingLayout'

export const KOBENA_SKIN = '#3F2C22'
/** Copper is pinkish here, so it can never be mistaken for the rust colours. */
export const COPPER = { mid: '#c8838d', light: '#e4b0b8', dark: '#8c4a58' }
export const COAT = { bright: '#dbe4ea', duller: '#9aa5ad', edge: '#7d8a93' }

/** The plating floor: panelled walls, tall windows to the sea, a hoist rail, bottles and gauges. */
export function floor(l: PlatingLayout): string {
  const { w, h, table } = l
  const wide = l.id === 'wide'
  const u = wide ? 1 : 0.66
  const pane = (x: number, pw: number) => {
    const [y, ph] = wide ? [92, 210] : [84, 128]
    return `<g transform="translate(${x} ${y})"><rect width="${pw}" height="${ph}" fill="#b7dce8"/><path d="M0 ${ph * 0.66}H${pw}V${ph}H0z" fill="#4f9cc4"/>
      <path d="M${pw * 0.52} ${ph * 0.68}h${54 * u}l-${9 * u} ${14 * u}h-${36 * u}zM${pw * 0.52 + 18 * u} ${ph * 0.68}v-${20 * u}h${16 * u}v${20 * u}" fill="${C.warm}" stroke="${C.ink}" stroke-width="2.5"/>
      ${[0, pw / 3, (pw * 2) / 3, pw].map((x2) => `<path d="M${x2} 0V${ph}" stroke="${C.ink}" stroke-width="${10 * u}"/><path d="M${x2} 0V${ph}" stroke="${C.steelDark}" stroke-width="${5 * u}"/>`).join('')}
      ${[0, ph / 2, ph].map((y2) => `<path d="M0 ${y2}H${pw}" stroke="${C.ink}" stroke-width="${10 * u}"/><path d="M0 ${y2}H${pw}" stroke="${C.steelDark}" stroke-width="${5 * u}"/>`).join('')}</g>`
  }
  const bottle = (x: number, tone: string, tall: number) => `<g transform="translate(${x} 0)" ${S}><path d="M-15 0V-${tall}q0-8 9-10v-12h12v12q9 2 9 10V0z" fill="${tone}"/><rect x="-10" y="-${tall - 12}" width="20" height="17" fill="${C.notebook}" stroke-width="2"/></g>`
  const shelf = (x: number, y: number, body: string, sw: number) => `<g transform="translate(${x} ${y}) scale(${u})">${body}<rect x="-26" y="0" width="${sw}" height="13" rx="3" fill="${C.sandDark}" ${S}/></g>`
  const gauge = (x: number, y: number, a: number) => `<g transform="translate(${x} ${y}) scale(${u})"><circle r="30" fill="${C.steelTop}" ${S}/><circle r="21" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2.5"/><path d="M0 0L${Math.cos(a) * 15} ${Math.sin(a) * 15}" ${S}/></g>`
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pale}"/><stop offset="1" stop-color="${C.steelTop}"/></linearGradient></defs>
    <rect width="${w}" height="${table}" fill="#a5c0b4"/>${Array.from({ length: Math.ceil(w / (wide ? 128 : 88)) }, (_, i) => { const x = i * (wide ? 128 : 88); return `<path d="M${x} 0V${table}" stroke="#8eac9f" stroke-width="4"/>${[70, table - 110 * u].map((y) => `<circle cx="${x + 10}" cy="${y}" r="3" fill="#7b998c"/>`).join('')}` }).join('')}
    ${wide ? pane(300, 300) + pane(640, 300) : pane(118, 204)}
    ${wide ? shelf(66, 232, bottle(4, '#8b7a9e', 46) + bottle(46, C.spray, 60) + bottle(88, C.sandMid, 40) + bottle(130, '#7fb6e0', 56), 184) : shelf(26, 176, bottle(4, '#8b7a9e', 46) + bottle(46, C.spray, 60) + bottle(88, C.sandMid, 40), 140)}
    ${wide ? gauge(1036, 214, -2.3) + gauge(1110, 214, -0.7) + gauge(1184, 214, -1.5) : gauge(362, 116, -2.3) + gauge(410, 116, -0.7)}
    <path d="M0 ${table - 62 * u}H${w}V${table}H0z" fill="#e2b84a" ${S}/>${Array.from({ length: Math.ceil(w / 56) + 1 }, (_, i) => `<path d="M${i * 56 * (wide ? 1 : 0.7) - 20} ${table - 1}l${34 * u}-${60 * u}h${20 * u}l-${34 * u} ${60 * u}z" fill="${C.ink}"/>`).join('')}
    <path d="M0 26H${w}V${26 + 20 * u}H0z" fill="${C.steelDark}" ${S}/><path d="M0 ${26 + 13 * u}H${w}" stroke="${C.steelTop}" stroke-width="3"/>
    <path d="M0 ${h}V${table}H${w}V${h}z" fill="url(#t)" ${S}/><path d="M0 ${table + 8}H${w}" stroke="${C.paper}" stroke-width="4" opacity=".7"/>`)
}

/** A plain coin with a ship on it: nobody's real money. */
export const penny = uri(140, 140, 2, `<circle cx="70" cy="70" r="64" fill="${COPPER.mid}" ${S}/><circle cx="70" cy="70" r="53" fill="none" stroke="${COPPER.dark}" stroke-width="3" stroke-dasharray="3 6"/>
  <path d="M34 78h72l-12 18H46z" fill="${COPPER.light}" stroke="${COPPER.dark}" stroke-width="3" stroke-linejoin="round"/><path d="M66 74V36l26 34z" fill="${COPPER.light}" stroke="${COPPER.dark}" stroke-width="3" stroke-linejoin="round"/><path d="M24 42q10-18 28-24" stroke="${COPPER.light}" stroke-width="7" stroke-linecap="round" fill="none"/>`)
const coat = (tone: string, shine: boolean) => uri(140, 140, 2, `<circle cx="70" cy="70" r="64" fill="${tone}" ${S}/><circle cx="70" cy="70" r="53" fill="none" stroke="${COAT.edge}" stroke-width="3" stroke-dasharray="3 6"/>
  <path d="M34 78h72l-12 18H46zM66 74V36l26 34z" fill="none" stroke="${COAT.edge}" stroke-width="3" stroke-linejoin="round"/>${shine ? `<path d="M24 42q10-18 28-24" stroke="${C.paper}" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M96 116q14-8 20-22" stroke="${C.paper}" stroke-width="5" stroke-linecap="round" fill="none"/>` : [[40, 52], [58, 34], [92, 44], [104, 68], [48, 104], [82, 108], [30, 76], [76, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#87929a" opacity=".7"/>`).join('')}`)
export const coatBright = coat(COAT.bright, true)
export const coatDuller = coat(COAT.duller, false)
const ringBody = (tone: string, light: string) => `<path fill-rule="evenodd" d="M70 6a64 64 0 1 0 0 128a64 64 0 1 0 0-128zM70 34a36 36 0 1 1 0 72a36 36 0 1 1 0-72z" fill="${tone}" ${S}/><path d="M26 46q8-16 24-24" stroke="${light}" stroke-width="8" stroke-linecap="round" fill="none"/>`
export const ring = uri(140, 140, 2, ringBody('#f1f4f6', C.paper))
export const ringCoat = uri(140, 140, 2, ringBody('#b9c8d2', '#dbe4ea') + [[24, 72], [36, 104], [70, 118], [104, 104], [116, 70], [100, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#93a5b1"/>`).join(''))

export const battery = uri(200, 70, 2, `<rect x="2" y="8" width="196" height="54" rx="12" fill="${C.deep}" ${S}/><rect x="22" y="16" width="156" height="38" rx="8" fill="${C.sandMid}" ${S}/><path d="M66 16h104q8 0 8 8v22q0 8-8 8H66z" fill="${C.harbour}" ${S}/>
  <path d="M38 35h16M46 27v16" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/><path d="M148 35h16" stroke="${C.paper}" stroke-width="5" stroke-linecap="round"/><path d="M108 22l-10 14h11l-8 13" fill="none" stroke="${C.sand}" stroke-width="4" stroke-linejoin="round"/>`)
export const zincStrip = (h: number) => uri(56, h, 2, `<rect x="4" y="4" width="48" height="${h - 8}" rx="5" fill="${C.zinc}" ${S}/><path d="M14 16V${h - 20}" stroke="${C.paper}" stroke-width="5" stroke-linecap="round" opacity=".7"/>${Array.from({ length: Math.floor(h / 46) }, (_, i) => `<path d="M26 ${26 + i * 46}l16 10" stroke="${C.steelDark}" stroke-width="2.5" opacity=".6"/>`).join('')}`)
export const spoon = uri(220, 90, 2, `<path d="M8 24Q14 78 110 80Q206 78 212 24z" fill="${C.paper}" fill-opacity=".85" ${S}/>${[52, 82, 112, 142, 172].map((x, i) => `<circle cx="${x}" cy="${48 + (i % 2) * 14}" r="5" fill="#8fc4d8" stroke="${C.ink}" stroke-width="1.5"/>`).join('')}`)
export const clip = (tone: string) => uri(34, 60, 2.5, `<path d="M9 4h16l3 24h-22z" fill="${tone}" ${S}/><path d="M9 28l3 28l4-6V28zM25 28l-3 28l-4-6V28z" fill="${C.steelTop}" ${S}/>`)

/** Ama from the harbour, for the recap of the first lab. */
export const ama = person(characters[0]!.skin, C.warm, `<path d="M13 27q1-19 17-19t17 19z" fill="${C.paper}" stroke="${C.ink}" stroke-width="2.5"/><path d="M10 27h40" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>`)
export const kobena = person(KOBENA_SKIN, C.harbour, `<path d="M14 26q2-18 16-18t16 18z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2.5"/><path d="M11 26h38" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><path d="M18 60l8 24M42 60l-8 24M18 74h24" stroke="#e2b84a" stroke-width="5" fill="none"/>`)
