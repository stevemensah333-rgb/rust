// Tile-to-world projection for the town (design §5): isometric, x runs right
// and down, y runs left and down, z lifts straight up. One world px is one
// CSS px at 100% zoom. These are drawing values (Game values), never science.

export const COS30 = Math.cos(Math.PI / 6)
export const SIN30 = Math.sin(Math.PI / 6)

/** Game value: world px per tile edge before projection. */
export const TILE = 64

/**
 * Game value: where tile (0, 0) lands in the 1600×900 world. Centred
 * across, with a small top margin, so tiles 0..12 on both axes stay inside
 * (x within 800 ± 665, y from 60 to 828).
 */
export const ORIGIN: { readonly x: number; readonly y: number } = { x: 800, y: 60 }

/** Projects a tile position (fractions allowed) and a lift in px to world px. */
export function tileToWorld(tx: number, ty: number, tz = 0): { x: number; y: number } {
  return {
    x: ORIGIN.x + (tx - ty) * TILE * COS30,
    y: ORIGIN.y + (tx + ty) * TILE * SIN30 - tz,
  }
}

/** An SVG points string for tile positions, each lifted by tz px. */
export function tilePoints(pts: readonly (readonly [number, number])[], tz = 0): string {
  return pts
    .map(([tx, ty]) => {
      const p = tileToWorld(tx, ty, tz)
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
    })
    .join(' ')
}

export interface BoxFaces {
  top: string
  left: string
  right: string
}

/**
 * The three visible faces of an isometric box, as SVG points strings. The
 * footprint starts at tile (tx, ty) and spans w tiles along x and d along y;
 * h is the height in px and tz the lift of its base. Same face convention as
 * IsoBlock: the left face is the one along the far-y edge, the right face the
 * one along the far-x edge.
 */
export function boxFaces(tx: number, ty: number, w: number, d: number, h: number, tz = 0): BoxFaces {
  const x1 = tx + w
  const y1 = ty + d
  const at = (pts: readonly (readonly [number, number, number])[]) =>
    pts
      .map(([x, y, z]) => {
        const p = tileToWorld(x, y, tz + z)
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
      })
      .join(' ')
  return {
    top: at([[tx, ty, h], [x1, ty, h], [x1, y1, h], [tx, y1, h]]),
    left: at([[tx, y1, h], [x1, y1, h], [x1, y1, 0], [tx, y1, 0]]),
    right: at([[x1, ty, h], [x1, y1, h], [x1, y1, 0], [x1, ty, 0]]),
  }
}
