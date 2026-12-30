// Original pictures for the restoration studio, drawn in code from the design tokens.
import { C, S, person, uri } from '../voyage/art'
import type { StudioLayout } from './studioLayout'

export const NANAH_SKIN = '#4A3228'
/** Tarnish is a cool near-black, so it can never be mistaken for rust. */
export const SILVER = { bright: '#eef2f5', shade: '#b9c4cc', dark: '#4b4a57', darkShade: '#33323d' }

/** The studio: lilac walls, arched windows to the sea, a shelf of silver and aircraft parts. */
export function studio(l: StudioLayout): string {
  const { w, table, h } = l
  const wide = l.id === 'wide'
  const u = wide ? 1 : 0.62
  const arch = (x: number) => `<g transform="translate(${x} ${wide ? 40 : 26}) scale(${u})">
    <path d="M0 250V84a75 75 0 0 1 150 0V250z" fill="#a9d6e6"/><path d="M6 190H144V250H6z" fill="#4f9cc4"/><path d="M6 206q23-10 46 0t46 0t46 0" fill="none" stroke="${C.paper}" stroke-width="3" opacity=".7"/>
    <path d="M0 250V84a75 75 0 0 1 150 0V250zM75 10V250M0 130H150" fill="none" stroke="${C.ink}" stroke-width="13"/><path d="M0 250V84a75 75 0 0 1 150 0V250zM75 10V250M0 130H150" fill="none" stroke="${C.warm}" stroke-width="7"/>
    <path d="M-14 250H164V266H-14z" fill="${C.warm}" ${S}/></g>`
  const cup = (x: number, tone: string) => `<g transform="translate(${x} 0)" ${S}><path d="M-17-46h34q0 26-13 30v8h9v8h-26v-8h9v-8q-13-4-13-30z" fill="${tone}"/><path d="M-17-40q-14 0-12 12q3 8 15 6M17-40q14 0 12 12q-3 8-15 6" fill="none"/></g>`
  const jug = (x: number, tone: string) => `<g transform="translate(${x} 0)" ${S}><path d="M-13-60h24l6-8v14q-6 8-3 18q12 24-2 36h-24q-14-12-2-36q3-10 1-24z" fill="${tone}"/><path d="M14-46q20 2 4 30" fill="none"/></g>`
  const plate = (x: number, tone: string) => `<g transform="translate(${x} -31)"><circle r="31" fill="${tone}" ${S}/><circle r="19" fill="none" stroke="${C.ink}" stroke-width="2"/></g>`
  const shelf = (x: number, y: number, body: string, width: number) => `<g transform="translate(${x} ${y}) scale(${u})">${body}<rect x="-40" y="0" width="${width}" height="14" rx="4" fill="${C.sandDark}" ${S}/><path d="M-16 14v18l20-18M${width - 64} 14v18l-20-18" fill="none" ${S}/></g>`
  const prop = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(22)" ${S}>${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M-7-14Q-26-70-10-104Q4-116 12-100Q22-62 7-14z" fill="${C.steelTop}"/><path transform="rotate(${a})" d="M-12-88Q0-98 14-88" fill="none" stroke="${C.harbour}" stroke-width="9"/>`).join('')}<circle r="19" fill="${C.harbour}"/><circle r="7" fill="${C.pale}"/></g>`
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sand}"/><stop offset="1" stop-color="${C.sandMid}"/></linearGradient></defs>
    <rect width="${w}" height="${table}" fill="#b7abc9"/>${Array.from({ length: Math.ceil(w / 80) }, (_, i) => `<path d="M${i * 80 + 40} 0V${table}" stroke="#a99bbf" stroke-width="3"/>`).join('')}
    <path d="M0 ${table - 74 * u}H${w}V${table}H0z" fill="#8d7ea8" ${S}/><path d="M0 ${table - 62 * u}H${w}" stroke="#a99bbf" stroke-width="4"/>
    ${wide ? arch(330) + arch(540) + arch(750) : arch(172)}
    ${wide ? shelf(80, 218, cup(4, SILVER.dark) + jug(70, SILVER.bright) + plate(142, SILVER.dark), 230) : shelf(38, 180, cup(4, SILVER.dark) + jug(66, SILVER.bright), 150)}
    ${wide ? prop(1096, 150, 1) : prop(360, 108, 0.62)}
    <path d="M0 ${h}V${table}H${w}V${h}z" fill="url(#t)" ${S}/><path d="M0 ${table + 8}H${w}" stroke="${C.paper}" stroke-width="4" opacity=".6"/>
    ${(wide ? [450, 520] : [420, 520, 600]).map((y) => `<path d="M0 ${y}H${w}" stroke="${C.sandDark}" stroke-width="2" opacity=".5"/>`).join('')}`)
}

/** A spoon seen from above, lying flat: bowl on the left. */
export const spoon = (dark: boolean) => {
  const [base, shade] = dark ? [SILVER.dark, SILVER.darkShade] : [SILVER.bright, SILVER.shade]
  return uri(220, 60, 2, `
  <path d="M66 24Q120 27 184 20Q212 18 214 30Q212 42 184 40Q120 33 66 36z" fill="${base}" ${S}/>
  <ellipse cx="42" cy="30" rx="36" ry="23" fill="${base}" ${S}/><ellipse cx="42" cy="31" rx="26" ry="14" fill="${shade}"/>
  ${dark ? `<path d="M24 24q10-8 22-6M100 29h40M176 28h20" stroke="#6f6d80" stroke-width="3" stroke-linecap="round" fill="none"/>` : `<path d="M22 24q8-8 22-8M96 28h50M172 26h26" stroke="${C.paper}" stroke-width="5" stroke-linecap="round" fill="none"/>`}`)
}
export const foil = (dark: boolean) => uri(240, 70, 2, `<path d="M6 44L22 22L52 30L74 12L104 26L136 10L160 28L192 16L214 34L234 42L220 62H18z" fill="${dark ? '#8b949b' : C.pale}" ${S}/>
  <path d="M22 22L44 58M52 30L74 56M74 12L88 58M104 26L122 58M136 10L140 58M160 28L176 56M192 16L198 58" stroke="${dark ? '#6b747b' : C.steel}" stroke-width="2.5" fill="none"/>${dark ? [40, 78, 118, 158, 196].map((x, i) => `<ellipse cx="${x}" cy="${40 + (i % 2) * 8}" rx="13" ry="6" fill="#5c646b" opacity=".75"/>`).join('') : ''}`)
/** Two silver contacts on an old switch plate. */
export const relay = uri(320, 220, 2, `<rect x="8" y="8" width="304" height="204" rx="18" fill="#4f7f74" ${S}/>${[[30, 30], [290, 30], [30, 190], [290, 190]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${C.steelTop}" ${S}/>`).join('')}
  <path d="M100 160V204M220 160V204M40 100H60M280 100H260" stroke="${C.ink}" stroke-width="13"/><path d="M100 160V204M220 160V204M40 100H60M280 100H260" stroke="${C.sandMid}" stroke-width="7"/>
  <circle cx="100" cy="106" r="50" fill="${C.deep}" ${S}/><circle cx="220" cy="106" r="50" fill="${C.deep}" ${S}/>`)
export const contact = (dark: boolean) => uri(90, 90, 2, `<circle cx="45" cy="45" r="40" fill="${dark ? SILVER.dark : SILVER.bright}" ${S}/><circle cx="45" cy="45" r="26" fill="${dark ? SILVER.darkShade : SILVER.shade}"/>${dark ? '' : `<path d="M20 34q8-16 26-18" stroke="${C.paper}" stroke-width="7" stroke-linecap="round" fill="none"/>`}`)

export const nanah = person(NANAH_SKIN, C.harbour, `<path d="M14 26q2-18 16-18t16 18z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2.5"/><path d="M11 26h38" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><path d="M21 60v22M39 60v22" stroke="${C.warm}" stroke-width="5"/><path d="M36 66l9-5" stroke="${C.steelTop}" stroke-width="5" stroke-linecap="round"/><path d="M27 15l3 6l3-6z" fill="${C.harbour}" stroke="${C.ink}" stroke-width="1.5"/>`)
