// Original vector art for the voyage, drawn in code from the design tokens.
// The composition follows a Gemini-generated reference image supplied by the
// team (see CREDITS.md); no part of that image is included.
import type { StageLayout } from './layout'

export const C = {
  ink: '#202326', steelTop: '#b8c7d0', steel: '#8fa3b0', steelDark: '#637885', deep: '#44545e',
  pale: '#dfe6ea', spray: '#bfe6ee', harbour: '#1e6fa8', harbourDark: '#14507b', ocean: '#245c7a',
  sand: '#f2d7a0', sandMid: '#d6b77b', sandDark: '#ad8d58', rust1: '#e8a15b', rust2: '#c8632a', rust3: '#8a3a1c', rust4: '#4a2312',
  zinc: '#a7b4c0', spark: '#3fe0c5', paper: '#ffffff', warm: '#f8f7f3', notebook: '#f9f6ed',
} as const

export const uri = (w: number, h: number, scale: number, body: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
  )}`

export const S = `stroke="${C.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
export const rivet = (x: number, y: number, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.steelTop}" stroke="${C.ink}" stroke-width="1.5"/>`
/** A rust stain running down from a seam. Rust colours only ever mean rust. */
const stain = (x: number, y: number, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0h46c-3 10-9 9-11 24c-1 9-5 9-6 0c-1-7-5-5-6 6c-1 14-6 13-7 0c0-12-5-9-8-14c-4-6-6-9-8-16z" fill="${C.rust2}" opacity=".55"/>`

export const roundRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`

/** The ship's lab: wall with an open porthole (the sea shows through), bench and table. */
export function cabin(l: StageLayout): string {
  const { w, h, win } = l
  const wide = l.id === 'wide'
  const frame = 14
  const seams = (wide ? [150, 1130] : [])
    .map((x) => `<path d="M${x} 0V${h}" stroke="${C.ink}" stroke-width="2" opacity=".5"/>${[20, 80, 140, 200].map((y) => rivet(x + 12, y) + rivet(x - 12, y)).join('')}`)
    .join('')
  const rivets = Array.from({ length: wide ? 13 : 7 }, (_, i) => rivet(win.x + ((i + 0.5) * win.w) / (wide ? 13 : 7), win.y + win.h + frame / 2 + 1, 3)).join('')
  const bench = wide ? { x: 60, y: 206, w: 1160, h: 270 } : { x: 14, y: 134, w: 412, h: 474 }
  const props = wide
    ? `<path d="M0 118h34q14 0 14 14v66" fill="none" stroke="${C.ink}" stroke-width="20"/><path d="M0 118h34q14 0 14 14v66" fill="none" stroke="${C.steelTop}" stroke-width="14"/>
       <circle cx="92" cy="70" r="34" fill="${C.steelTop}" ${S}/><circle cx="92" cy="70" r="24" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2"/><path d="M92 70l13-12" ${S}/>
       <rect x="1160" y="36" width="92" height="80" rx="8" fill="${C.steelTop}" ${S}/><rect x="1172" y="48" width="68" height="38" rx="4" fill="${C.harbourDark}" stroke="${C.ink}" stroke-width="2"/><path d="M1176 68h14l6-12l9 22l7-14l5 4h18" fill="none" stroke="${C.spark}" stroke-width="2.5"/><circle cx="1184" cy="101" r="5" fill="${C.spark}"/><circle cx="1204" cy="101" r="5" fill="${C.pale}" stroke="${C.ink}"/>
       <path d="M1280 160h-30q-14 0-14 14v32" fill="none" stroke="${C.ink}" stroke-width="20"/><path d="M1280 160h-30q-14 0-14 14v32" fill="none" stroke="${C.steelTop}" stroke-width="14"/>`
    : ''
  return uri(w, h, wide ? 1.5 : 2.5, `
    <defs>
      <linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.steel}"/><stop offset="1" stop-color="${C.steelDark}"/></linearGradient>
      <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#76899a"/><stop offset="1" stop-color="#5a6d79"/></linearGradient>
      <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pale}"/><stop offset="1" stop-color="${C.steelTop}"/></linearGradient>
    </defs>
    <path fill="url(#w)" fill-rule="evenodd" d="M0 0H${w}V${h}H0z${roundRect(win.x, win.y, win.w, win.h, 34)}"/>
    ${seams}${props}
    <path d="${roundRect(win.x - frame / 2, win.y - frame / 2, win.w + frame, win.h + frame, 40)}" fill="none" stroke="${C.ink}" stroke-width="${frame + 6}"/>
    <path d="${roundRect(win.x - frame / 2, win.y - frame / 2, win.w + frame, win.h + frame, 40)}" fill="none" stroke="${C.sandDark}" stroke-width="${frame}"/>
    <path d="${roundRect(win.x - frame, win.y - frame, win.w + 2 * frame, win.h + 2 * frame, 46)}" fill="none" stroke="${C.sandMid}" stroke-width="2"/>
    ${rivets}
    ${stain(win.x + win.w * 0.12, win.y + win.h + frame + 6, wide ? 1 : 0.6)}${stain(win.x + win.w * 0.86, win.y + win.h + frame + 6, wide ? 0.8 : 0.5)}
    <rect x="${bench.x}" y="${bench.y}" width="${bench.w}" height="${bench.h}" rx="16" fill="url(#b)" ${S}/>
    <path d="M${bench.x + 10} ${bench.y + 11}H${bench.x + bench.w - 10}" stroke="${C.steelTop}" stroke-width="4" opacity=".6"/>
    ${[bench.x + 18, bench.x + bench.w - 18].map((x) => rivet(x, bench.y + 26)).join('')}
    ${wide
      ? `<path d="M0 ${h}V${l.tableY + 40}L40 ${l.tableY}H1240L1280 ${l.tableY + 40}V${h}z" fill="url(#t)" ${S}/>${stain(1150, 556, 0.9)}`
      : `<rect x="14" y="336" width="412" height="16" rx="4" fill="${C.pale}" ${S}/><path d="M0 ${h}V${l.tableY}H${w}V${h}z" fill="url(#t)" ${S}/>`}
  `)
}

/** Glass front: rim, walls, spout, ticks and highlight. Drawn over liquid and wool. */
export const beaker = uri(200, 210, 2, `
  <path d="M22 18C6 14 4 6 24 8" fill="none" stroke="${C.ink}" stroke-width="3"/>
  <path d="M22 16V176q0 20 20 20H158q20 0 20-20V16" fill="${C.paper}" fill-opacity=".10" ${S}/>
  <ellipse cx="100" cy="16" rx="78" ry="10" fill="${C.paper}" fill-opacity=".28" ${S}/>
  <path d="M38 40V166" stroke="${C.paper}" stroke-width="7" stroke-linecap="round" opacity=".65"/>
  <path d="M52 40V92" stroke="${C.paper}" stroke-width="3" stroke-linecap="round" opacity=".5"/>
  ${[60, 84, 108, 132, 156].map((y, i) => `<path d="M${i % 2 ? 160 : 150} ${y}H172" stroke="${C.ink}" stroke-width="2" opacity=".55"/>`).join('')}`)

const CURLS = [
  'M22 52q12-22 30-10t30-6t28 4t18 16', 'M18 62q16-20 34-4t30-8t34 6t16 4', 'M20 72q18-16 30-4t34-6t30 8',
  'M26 80q14-14 30-4t30-4t32 2', 'M34 40q10-14 24-6t24-4t20 6', 'M46 86q14-12 30-4t28-4',
  'M28 56c8 16 22-6 30 10s22-8 30 6s18-4 22 4', 'M40 46c4 14 18 0 24 12s20-6 26 8', 'M58 34c-4 14 14 14 8 26s14 10 10 22', 'M88 36c-8 12 12 16 2 28s10 12 6 20',
]
/** Steel wool in light greys, so the engine can tint it from steel to rust. */
export const wool = uri(150, 110, 2, `
  <path d="M18 66C14 44 34 30 58 32C74 22 100 26 112 38C132 42 138 62 130 76C124 92 96 96 74 94C48 98 22 92 18 66z" fill="#c9cfd3" ${S}/>
  ${CURLS.map((d, i) => `<path d="${d}" fill="none" stroke="${i % 2 ? '#ffffff' : '#8b9297'}" stroke-width="3" stroke-linecap="round"/>`).join('')}`)

export const rack = (l: StageLayout) => {
  const first = l.cups[0]!.x - 118
  const width = l.cups[3]!.x + 118 - first
  return { x: first, w: width, src: uri(width, 44, 1.5, `<rect x="2" y="4" width="${width - 4}" height="26" rx="6" fill="${C.steelTop}" ${S}/><path d="M12 11H${width - 12}" stroke="${C.paper}" stroke-width="3" opacity=".7"/>${[16, width - 16].map((x) => rivet(x, 18)).join('')}`) }
}

export const clipboard = uri(190, 252, 2, `
  <rect x="6" y="20" width="178" height="226" rx="12" fill="${C.sandDark}" ${S}/>
  <path d="M20 40H170V214L148 234H20z" fill="${C.notebook}" stroke="${C.ink}" stroke-width="2.5"/><path d="M170 214H148V234z" fill="${C.sandMid}" stroke="${C.ink}" stroke-width="2"/>
  <path d="M58 44V28q0-6 8-6h12q2-14 17-14t17 14h12q8 0 8 6V44z" fill="${C.steelTop}" ${S}/><circle cx="95" cy="19" r="5" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="2"/>`)

/** A tilted flask, for the pour. */
export const flask = uri(90, 120, 2, `
  <path d="M34 6H56V44L82 100q6 14-10 14H18q-16 0-10-14L34 44z" fill="${C.paper}" fill-opacity=".35" ${S}/>
  <path d="M22 78H68L78 100q4 10-8 10H20q-12 0-8-10z" fill="${C.spray}"/><path d="M30 6H60" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>`)

export const eyes = (x: number, y: number, gap = 13) =>
  `<circle cx="${x - gap}" cy="${y}" r="8" fill="#fff" stroke="${C.ink}" stroke-width="2"/><circle cx="${x + gap}" cy="${y}" r="8" fill="#fff" stroke="${C.ink}" stroke-width="2"/><circle cx="${x - gap + 2}" cy="${y + 1}" r="3.6" fill="${C.ink}"/><circle cx="${x + gap + 2}" cy="${y + 1}" r="3.6" fill="${C.ink}"/>`
export const smile = (x: number, y: number, w = 12) => `<path d="M${x - w} ${y}q${w} ${w * 0.9} ${w * 2} 0" fill="none" ${S}/>`
const electron = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="13" fill="${C.spark}" ${S}/><path d="M${x - 6} ${y}h12" ${S}/>`
export const legs = `<path d="M62 150v18h-10M98 150v18h10" fill="none" ${S}/>`

export const crewArt: Readonly<Record<string, string>> = {
  anode: uri(160, 180, 2, `${legs}<path d="M34 60L58 34L96 28L128 58L130 112L104 146L58 150L30 116z" fill="${C.steel}" ${S}/>
    <path d="M34 60L58 34L78 31L70 58L50 72L52 96L31 112z" fill="${C.rust2}" stroke="${C.rust3}" stroke-width="2"/><circle cx="110" cy="124" r="9" fill="${C.rust2}"/><circle cx="96" cy="136" r="5" fill="${C.rust3}"/>
    ${eyes(84, 82)}${smile(84, 104)}<path d="M128 92q14-4 14-18" fill="none" ${S}/>${electron(142, 58)}`),
  cathode: uri(160, 180, 2, `${legs}<circle cx="80" cy="92" r="56" fill="${C.harbour}" ${S}/><path d="M46 62q14-18 36-18" stroke="${C.spray}" stroke-width="6" fill="none" stroke-linecap="round"/>
    ${eyes(80, 84)}${smile(80, 106, 14)}<path d="M28 108q-12 8-8 22h26M132 108q12 8 8 22h-26" fill="none" ${S}/><path d="M52 128h56l-8 20H60z" fill="${C.pale}" ${S}/>${electron(70, 124)}${electron(94, 122)}`),
  metallic: uri(160, 180, 2, `${legs}<rect x="30" y="44" width="100" height="106" rx="12" fill="${C.steelTop}" ${S}/><path d="M38 54H122M38 140H122" stroke="${C.steelDark}" stroke-width="3"/>${[42, 118].map((x) => rivet(x, 64) + rivet(x, 130)).join('')}
    ${eyes(80, 88)}${smile(80, 110)}<path d="M30 96H6M130 96h24" stroke="${C.ink}" stroke-width="12" stroke-linecap="round"/><path d="M30 96H6M130 96h24" stroke="${C.steel}" stroke-width="6" stroke-linecap="round"/>`),
  electrolyte: uri(160, 180, 2, `${legs}<path d="M80 22C98 54 130 78 130 108A50 46 0 0 1 30 108C30 78 62 54 80 22z" fill="${C.spray}" ${S}/><path d="M46 104q2-18 14-30" stroke="${C.paper}" stroke-width="7" fill="none" stroke-linecap="round"/>
    ${eyes(80, 98)}${smile(80, 118)}<circle cx="50" cy="132" r="10" fill="${C.paper}" ${S}/><path d="M45 132h10M50 127v10" stroke="${C.ink}" stroke-width="2.5"/><circle cx="110" cy="134" r="10" fill="${C.paper}" ${S}/><path d="M105 134h10" stroke="${C.ink}" stroke-width="2.5"/>`),
}

export const ship = uri(420, 230, 2, `
  <rect x="150" y="16" width="36" height="66" rx="4" fill="${C.harbour}" ${S}/><rect x="150" y="28" width="36" height="12" fill="${C.sand}" stroke="${C.ink}" stroke-width="2"/>
  <path d="M96 82H262L276 126H84z" fill="${C.warm}" ${S}/>${[116, 152, 188, 224].map((x) => `<rect x="${x}" y="94" width="24" height="18" rx="4" fill="${C.spray}" stroke="${C.ink}" stroke-width="2.5"/>`).join('')}
  <path d="M316 126V56M316 62L280 82" fill="none" ${S}/><path d="M318 58l30 9l-30 9z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2"/>
  <path d="M10 126H410L372 214H52z" fill="${C.steel}" ${S}/><path d="M36 184H386L372 214H52z" fill="${C.steelDark}" ${S}/><path d="M18 138H404" stroke="${C.steelTop}" stroke-width="5"/>
  ${stain(120, 160, 0.9)}${stain(246, 158, 1.1)}${stain(320, 162, 0.7)}`)

export const person = (skin: string, top: string, hat: string) => uri(60, 110, 2, `
  <path d="M20 74v30M40 74v30" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><path d="M12 80q0-34 18-34t18 34z" fill="${top}" ${S}/><circle cx="30" cy="30" r="15" fill="${skin}" ${S}/>${hat}
  <circle cx="25" cy="31" r="2" fill="${C.ink}"/><circle cx="35" cy="31" r="2" fill="${C.ink}"/><path d="M25 37q5 4 10 0" fill="none" stroke="${C.ink}" stroke-width="2"/>`)
export const people = [
  person('#6A4532', C.harbour, `<path d="M14 26q2-18 16-18t16 18z" fill="${C.sand}" stroke="${C.ink}" stroke-width="2.5"/>`),
  person('#3B2A22', '#6a4fa3', ''),
  person('#8A5A3B', C.sandMid, ''),
  person('#5D4037', C.ocean, `<path d="M15 24q15-14 30 0z" fill="${C.warm}" stroke="${C.ink}" stroke-width="2.5"/>`),
]

export const town = uri(420, 170, 2, `
  <path d="M0 170V120Q60 84 130 104T280 88T420 70V170z" fill="${C.sandDark}"/>
  ${[[30, 74, 60, 60, C.warm], [100, 60, 52, 80, C.pale], [164, 82, 66, 56, C.warm], [244, 50, 54, 88, C.pale], [310, 70, 80, 66, C.warm]]
    .map(([x, y, w, h, f]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${S}/><path d="M${Number(x) - 6} ${y}h${Number(w) + 12}l-10-18h-${Number(w) - 8}z" fill="${C.harbourDark}" ${S}/><rect x="${Number(x) + 12}" y="${Number(y) + 18}" width="14" height="16" fill="${C.sand}" stroke="${C.ink}" stroke-width="2"/>`)
    .join('')}`)
