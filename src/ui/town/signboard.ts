// The signboard's layout (design §9, town redesign part 2): a plank hanging from a crossbar on two wooden posts
// that stand on the ground beside a place. Pure, so tests and the placement check can use it. All sizes are px
// at world scale (one world px is one CSS px at 1366×768): Game values.

export const SIGN = {
  name: 18, // the name, px (Bricolage, bold)
  line: 16, // "Coming soon", px
  charW: 0.58, // average glyph width of the name, in ems, for sizing the plank
  lineCharW: 0.52,
  padX: 9,
  plank: 42, // a playable plank: name and stars
  lockedPlank: 44, // a coming-soon plank: name and "Coming soon"
  rope: 6, // from the crossbar down to the plank
  bar: 4, // the crossbar's thickness
  post: 5, // each post's width
  depth: 4, // the plank's iso thickness
  starR: 6,
  starGap: 16,
} as const

export interface SignLayout {
  /** The plank's left edge, top and size. */
  x: number
  top: number
  w: number
  h: number
  /** The crossbar's top. */
  barY: number
  /** Each post's left edge; the posts run from the crossbar down to the ground. */
  postX: [number, number]
  /** The whole signboard's box, posts included. */
  box: { x: number; y: number; w: number; h: number }
}

/**
 * Where a signboard's parts go: ground point (gx, gy), the plank's bottom `clear` px above the ground. A playable
 * plank holds the name and stars; a coming-soon plank holds the name and "Coming soon".
 */
export function signLayout(name: string, locked: boolean, gx: number, gy: number, clear: number, comingSoon: string): SignLayout {
  const nameW = name.length * SIGN.name * SIGN.charW
  const lineW = locked ? comingSoon.length * SIGN.line * SIGN.lineCharW : SIGN.starGap * 3
  const w = Math.round(Math.max(nameW, lineW) + 2 * SIGN.padX)
  const h = locked ? SIGN.lockedPlank : SIGN.plank
  const top = gy - clear - h
  const barY = top - SIGN.rope - SIGN.bar
  const postX: [number, number] = [gx - w / 2 - SIGN.post - 1, gx + w / 2 + 1]
  const bx = postX[0]
  const bw = postX[1] + SIGN.post - bx + SIGN.depth
  return { x: gx - w / 2, top, w, h, barY, postX, box: { x: bx, y: barY - 3, w: bw, h: gy - (barY - 3) } }
}
