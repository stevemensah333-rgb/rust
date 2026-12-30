// Original pictures for the market stall, drawn in code from the design tokens.
import { C, S, person, uri } from '../voyage/art'
import type { MarketLayout } from './marketLayout'

export const KWABENA_SKIN = '#5D4037'
export const AWNING = { red: '#b5485a', white: C.warm }
const FRUIT = { lemon: '#f0cf4a', orange: '#f29a2e', leaf: '#6fa56a' }

const awning = (x: number, y: number, w: number, h: number, n: number, tone: string) => {
  const s = w / n
  return Array.from({ length: n }, (_, i) => `<path d="M${x + i * s} ${y}h${s}v${h}a${s / 2} ${s * 0.32} 0 0 1 -${s} 0z" fill="${i % 2 ? AWNING.white : tone}" ${S}/>`).join('')
}
const crate = (x: number, y: number, w: number, fill: 'lemon' | 'orange' | 'cans', s = 1) => {
  const n = Math.floor(w / 24)
  const goods = Array.from({ length: n }, (_, i) => {
    const gx = 14 + i * ((w - 28) / Math.max(1, n - 1))
    return fill === 'cans'
      ? `<g transform="translate(${gx - 9} -26)"><rect width="18" height="34" rx="4" fill="${[C.harbour, '#6fa56a', C.sandMid][i % 3]}" ${S}/><path d="M2 3h14" stroke="${C.steelTop}" stroke-width="4"/></g>`
      : `<circle cx="${gx}" cy="${i % 2 ? -3 : -8}" r="13" fill="${FRUIT[fill]}" ${S}/>`
  }).join('')
  return `<g transform="translate(${x} ${y}) scale(${s})">${goods}<rect width="${w}" height="44" rx="4" fill="${C.sandMid}" ${S}/><path d="M4 15h${w - 8}M4 29h${w - 8}" stroke="${C.sandDark}" stroke-width="4"/></g>`
}

/** The market square by the sea, seen from behind the counter. `tray` adds the jar shelf. */
export function stall(l: MarketLayout, tray: boolean): string {
  const { w, h, table } = l
  const wide = l.id === 'wide'
  const u = wide ? 1 : 0.72
  const shop = (x: number, tone: string, goods: string) => `<g transform="translate(${x} ${table - 26}) scale(${u})">
    <path d="M10 0V-206M190 0V-206" stroke="${C.ink}" stroke-width="13"/><path d="M10 0V-206M190 0V-206" stroke="${C.sandDark}" stroke-width="7"/>
    <rect x="0" y="-74" width="200" height="84" fill="${C.sandDark}" ${S}/><path d="M0-46h200M0-20h200" stroke="${C.ink}" stroke-width="2" opacity=".4"/>${goods}${awning(-10, -226, 220, 40, 6, tone)}</g>`
  const goods = (a: 'lemon' | 'orange' | 'cans', b: 'lemon' | 'orange' | 'cans') => crate(8, -112, 88, a) + crate(104, -112, 88, b)
  const shops = wide
    ? shop(36, C.harbour, goods('orange', 'lemon')) + shop(300, '#6fa56a', goods('cans', 'cans')) + shop(1030, C.harbour, goods('lemon', 'orange'))
    : shop(14, C.harbour, goods('lemon', 'orange')) + shop(270, '#6fa56a', goods('cans', 'cans'))
  const t = l.trayBox
  const top = wide ? 54 : 40
  const hill = table * 0.52
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc3dc"/><stop offset="1" stop-color="#e4eff2"/></linearGradient>
    <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pale}"/><stop offset="1" stop-color="${C.steelTop}"/></linearGradient></defs>
    <rect width="${w}" height="${table}" fill="url(#s)"/>
    ${[[0.24, 0.32, 1], [0.6, 0.25, 0.8], [0.84, 0.34, 0.9]].map(([x, y, s]) => `<g transform="translate(${w * x!} ${table * y!}) scale(${s! * u})" fill="${C.paper}" opacity=".9"><ellipse rx="42" ry="13"/><ellipse cx="-14" cy="-10" rx="20" ry="13"/><ellipse cx="14" cy="-8" rx="17" ry="11"/></g>`).join('')}
    <path d="M0 ${hill}Q${w * 0.2} ${hill - 40 * u} ${w * 0.42} ${hill + 14}H0z" fill="#9dbf98" ${S}/>
    <path d="M0 ${hill + 12}H${w}V${table}H0z" fill="#4f9cc4"/><path d="M${w * 0.3} ${hill + 28}h40M${w * 0.55} ${hill + 40}h54M${w * 0.68} ${hill + 24}h30" stroke="${C.paper}" stroke-width="3" opacity=".7"/>
    <g transform="translate(${w * (wide ? 0.6 : 0.5)} ${hill + 22}) scale(${u})" ${S}><path d="M0 0h84l-12 18H12z" fill="#b5485a"/><path d="M40 0V-56l34 44z" fill="${C.warm}"/></g>
    <path d="M0 ${table - 74 * u}H${w}V${table}H0z" fill="${C.sand}" ${S}/>
    ${shops}
    ${awning(0, 0, w, top, wide ? 16 : 8, AWNING.red)}
    ${[wide ? 14 : 8, w - (wide ? 14 : 8)].map((x) => `<path d="M${x} 0V${table}" stroke="${C.ink}" stroke-width="${wide ? 22 : 14}"/><path d="M${x} 0V${table}" stroke="${C.sandDark}" stroke-width="${wide ? 15 : 9}"/>`).join('')}
    <path d="M0 ${h}V${table}H${w}V${h}z" fill="url(#t)" ${S}/><path d="M0 ${table + 8}H${w}" stroke="${C.paper}" stroke-width="4" opacity=".7"/>
    ${!tray ? '' : `<rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="16" fill="${C.sandDark}" ${S}/><rect x="${t.x + 8}" y="${t.y + 8}" width="${t.w - 16}" height="${t.h - 16}" rx="10" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2"/>`}`)
}

export const jar = uri(60, 80, 2, `<rect x="9" y="17" width="42" height="58" rx="9" fill="#ffffff" fill-opacity=".95" ${S}/><rect x="13" y="5" width="34" height="13" rx="4" fill="${C.steelDark}" ${S}/>`)
export const bareCan = (paint: boolean, open: boolean) => uri(140, 230, 2, `
  <path d="M14 40Q14 26 28 20H112Q126 26 126 40V196Q126 208 112 214H28Q14 208 14 196z" fill="${paint ? C.harbour : C.steelTop}" ${S}/>
  ${paint ? `<path d="M14 120q28-26 56 0t56 0v38q-28 26-56 0t-56 0z" fill="${C.sand}" ${S}/><circle cx="70" cy="76" r="20" fill="${FRUIT.orange}" ${S}/><path d="M70 56q4-12 18-10q-4 12-18 10z" fill="${FRUIT.leaf}" ${S}/>` : `${[52, 80, 108, 140, 172].map((y, i) => `<path d="M${24 + (i % 2) * 18} ${y}h${56 - i * 4}" stroke="${C.paper}" stroke-width="3" opacity=".8"/><path d="M${44 + (i % 3) * 12} ${y + 12}h40" stroke="${C.steel}" stroke-width="2.5"/>`).join('')}`}
  <path d="M26 34V200" stroke="${C.paper}" stroke-width="6" stroke-linecap="round" opacity=".55"/>
  <ellipse cx="70" cy="20" rx="44" ry="10" fill="${C.pale}" ${S}/>${open ? `<ellipse cx="60" cy="20" rx="14" ry="4.5" fill="${C.ink}"/>` : `<ellipse cx="60" cy="19" rx="13" ry="4" fill="${C.steelTop}" stroke="${C.ink}" stroke-width="2"/><ellipse cx="80" cy="18" rx="11" ry="3.4" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`}`)
/** What is left: a limp, clear film full of water, hanging from the can's top. */
export const liner = uri(140, 230, 2, `
  <path d="M22 30Q17 80 21 120Q25 160 19 190Q22 210 46 213Q72 219 96 212Q121 210 120 190Q115 152 120 118Q124 74 118 30z" fill="#eaf6fa" fill-opacity=".5" stroke="${C.ink}" stroke-width="2.5" stroke-dasharray="9 5"/>
  <path d="M22 48Q70 56 118 48Q123 80 119 118Q114 152 119 190Q120 208 96 211Q72 217 46 212Q23 208 20 190Q26 160 22 120Q18 84 22 48z" fill="#7cc7e6" fill-opacity=".55"/>
  <path d="M34 62Q30 120 36 180M104 70Q110 120 102 176" fill="none" stroke="${C.paper}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
  <ellipse cx="70" cy="20" rx="44" ry="10" fill="${C.pale}" ${S}/><path d="M26 22v10q44 14 88 0V22" fill="${C.steelTop}" ${S}/><ellipse cx="60" cy="20" rx="14" ry="4.5" fill="${C.ink}"/>`)

const hat = (tone: string) => `<path d="M14 26q2-18 16-18t16 18z" fill="${tone}" stroke="${C.ink}" stroke-width="2.5"/><path d="M11 26h38" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>`
const apron = (tone: string) => `<path d="M20 58h20l4 23H16z" fill="${tone}" stroke="${C.ink}" stroke-width="2"/>`
export const folk = {
  kwabena: person(KWABENA_SKIN, C.harbour, `${hat(C.sand)}<rect x="32" y="62" width="11" height="13" rx="2" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2"/>`),
  sellerA: person('#7A4A2B', '#b5485a', `<path d="M13 27Q12 7 30 9Q48 7 47 27Q30 15 13 27z" fill="${C.sandMid}" stroke="${C.ink}" stroke-width="2.5"/><path d="M44 14l11-7l-1 13z" fill="${C.sandMid}" stroke="${C.ink}" stroke-width="2.5"/>${apron(C.warm)}`),
  sellerB: person('#3B2A22', '#6fa56a', `<path d="M15 23q15-20 30 0z" fill="${C.warm}" stroke="${C.ink}" stroke-width="2.5"/>${apron(C.sandMid)}`),
  you: person('#6A4532', '#6a4fa3', `<path d="M15 27q0-16 15-16t15 16q-7-6-15-6t-15 6z" fill="${C.ink}"/><rect x="21" y="62" width="18" height="12" rx="2" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/>`),
}

/** The small framed picture for the learner's wall. */
export const friendsPhoto = uri(360, 250, 2, `
  <rect x="3" y="3" width="354" height="244" rx="10" fill="${C.sandDark}" ${S}/><rect x="17" y="17" width="326" height="216" rx="4" fill="#bfe0ec" ${S}/>
  <path d="M19 176H341V231H19z" fill="${C.sand}"/><path d="M19 140H341V178H19z" fill="#4f9cc4"/>
  ${([['sellerA', 28, 84], ['kwabena', 102, 72], ['you', 178, 76], ['sellerB', 254, 82]] as const).map(([k, x, y]) => `<image href="${folk[k]}" x="${x}" y="${y}" width="80" height="147"/>`).join('')}
  ${awning(18, 18, 324, 32, 9, AWNING.red)}
  <rect x="17" y="17" width="326" height="216" rx="4" fill="none" ${S}/>`)
export const friendsBadge = uri(180, 200, 2, `
  <path d="M58 118L38 190L66 178L84 196L94 132zM122 118L142 190L114 178L96 196L86 132z" fill="${C.harbour}" ${S}/>
  <circle cx="90" cy="82" r="72" fill="${C.sand}" ${S}/><circle cx="90" cy="82" r="58" fill="${C.harbourDark}" ${S}/>
  ${awning(52, 50, 76, 14, 6, AWNING.red)}<rect x="76" y="70" width="28" height="46" rx="6" fill="${C.steelTop}" ${S}/><path d="M80 77h20" stroke="${C.paper}" stroke-width="4"/>
  <path d="M83 97l5 6l9-12" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46 96q-8 12 4 18M134 96q8 12 -4 18" fill="none" stroke="${C.sand}" stroke-width="5" stroke-linecap="round"/>`)
