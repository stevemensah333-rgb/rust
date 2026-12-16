// The scratch on a painted hull, in plate coordinates (0..150 along the beam, 0..60 down from the deck).
// The clip band and the line both come from SCRATCH, so they cannot drift apart.

export type Pt = readonly [number, number]

export const SCRATCH = { from: [66, 24] as Pt, to: [136, 42] as Pt }

/** How far the band reaches either side of the line, and past each end. */
const HALF_WIDTH = 12
const OVERRUN = 6

const unit = (): Pt => {
  const dx = SCRATCH.to[0] - SCRATCH.from[0]
  const dy = SCRATCH.to[1] - SCRATCH.from[1]
  const len = Math.hypot(dx, dy)
  return [dx / len, dy / len]
}

/** A parallelogram around the scratch: the only place paint is broken, so the only place rust grows. */
export function bandPolygon(): Pt[] {
  const [ux, uy] = unit()
  const a: Pt = [SCRATCH.from[0] - ux * OVERRUN, SCRATCH.from[1] - uy * OVERRUN]
  const b: Pt = [SCRATCH.to[0] + ux * OVERRUN, SCRATCH.to[1] + uy * OVERRUN]
  // Offset straight down and up the plate, so the band is a clean slanted strip.
  return [
    [a[0], a[1] - HALF_WIDTH],
    [b[0], b[1] - HALF_WIDTH],
    [b[0], b[1] + HALF_WIDTH],
    [a[0], a[1] + HALF_WIDTH],
  ]
}

export const toPoints = (poly: Pt[]) => poly.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

export interface Bleed {
  cx: number
  cy: number
  rx: number
  ry: number
}

// Fixed positions along the scratch (0 to 1) and how far each sits off the line, so the rust always bleeds in the same places.
const SPOTS: readonly (readonly [number, number])[] = [
  [0.06, 2], [0.17, -3], [0.28, 3], [0.4, -2], [0.5, 4], [0.61, -3], [0.72, 2], [0.83, -4], [0.94, 1],
]

/** Rust blobs along the scratch. Empty when clean; they swell with the level. Each centre lies on the band. */
export function scratchBleed(level: number): Bleed[] {
  const l = Math.min(1, Math.max(0, Number.isNaN(level) ? 0 : level))
  if (l === 0) return []
  return SPOTS.map(([t, off]) => ({
    cx: SCRATCH.from[0] + (SCRATCH.to[0] - SCRATCH.from[0]) * t,
    cy: SCRATCH.from[1] + (SCRATCH.to[1] - SCRATCH.from[1]) * t + off,
    rx: 3 + 8 * l,
    ry: 2.5 + 6 * l,
  }))
}
