// Shared geometry for the five structures (design §5, §9). Each structure is
// drawn at its own origin: local x and y are in tiles along the town's
// isometric axes (as in project.ts), z is a lift in px. All sizes here are
// drawing values (Game values), never science.
import masks from '../../../assets/rust/masks.json'
import type { RustMask } from '../../rust/rustStage'
import { COS30, SIN30, TILE } from '../project'

export interface StructureArtProps {
  /** Corrosion of the structure's steel, 0 (clean) to 1 (failed). */
  level: number
  /** A town challenge has fitted protection here (the shipyard's zinc block). The rust level is unchanged. */
  protected?: boolean
}

/** A local point: x and y in tiles, z in px. */
export type V3 = readonly [number, number, number]

/** Projects a local point to px relative to the structure's origin. */
export function iso([x, y, z]: V3): [number, number] {
  return [(x - y) * TILE * COS30, (x + y) * TILE * SIN30 - z]
}

const fmt = ([a, b]: readonly [number, number]) => `${a.toFixed(1)},${b.toFixed(1)}`

/** An SVG points string for local points. */
export function poly(...vs: V3[]): string {
  return vs.map((v) => fmt(iso(v))).join(' ')
}

/**
 * A flat parallelogram face: corner o, the corner a along its width (u) and
 * the corner b along its height (v, pointing "down" the face).
 */
export interface Face {
  o: V3
  a: V3
  b: V3
}

const len3 = (p: V3, q: V3) => Math.hypot((q[0] - p[0]) * TILE, (q[1] - p[1]) * TILE, q[2] - p[2])

/** The face's size in px before projection, and the matrix that maps face px (u, v) onto the screen. */
export function faceFrame(f: Face): { w: number; h: number; matrix: string; map: (u: number, v: number) => [number, number] } {
  const w = len3(f.o, f.a)
  const h = len3(f.o, f.b)
  const [ox, oy] = iso(f.o)
  const [ax, ay] = iso(f.a)
  const [bx, by] = iso(f.b)
  const m = [(ax - ox) / w, (ay - oy) / w, (bx - ox) / h, (by - oy) / h, ox, oy] as const
  return {
    w,
    h,
    matrix: `matrix(${m.map((n) => n.toFixed(4)).join(' ')})`,
    map: (u, v) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]],
  }
}

/** The face's four corners as an SVG points string. */
export function facePoints(f: Face): string {
  const [ox, oy] = iso(f.o)
  const [ax, ay] = iso(f.a)
  const [bx, by] = iso(f.b)
  return [fmt([ox, oy]), fmt([ax, ay]), fmt([ax + bx - ox, ay + by - oy]), fmt([bx, by])].join(' ')
}

export interface Box {
  top: Face
  left: Face
  right: Face
}

/**
 * The three visible faces of a box: footprint from (x, y) spanning w tiles
 * along x and d along y, base lifted z px, h px tall. As in project.ts, the
 * left face is the one along the far-y edge and the right face along far-x.
 */
export function box(x: number, y: number, z: number, w: number, d: number, h: number): Box {
  const x1 = x + w
  const y1 = y + d
  const zt = z + h
  return {
    top: { o: [x, y, zt], a: [x1, y, zt], b: [x, y1, zt] },
    left: { o: [x, y1, zt], a: [x1, y1, zt], b: [x, y1, z] },
    right: { o: [x1, y, zt], a: [x1, y1, zt], b: [x1, y, z] },
  }
}

/** A box's three faces, for outlines. */
export const boxOutline = (b: Box): string[] => [facePoints(b.top), facePoints(b.left), facePoints(b.right)]

/** A bar on a face, in face px: a rectangle, optionally turned (degrees) about the middle of its start edge. */
export interface Bar {
  x: number
  y: number
  w: number
  h: number
  rot?: number
}

/** A bar of thickness t from (x1, y1) to (x2, y2), in face px. */
export function strut(x1: number, y1: number, x2: number, y2: number, t: number): Bar {
  return { x: x1, y: y1 - t / 2, w: Math.hypot(x2 - x1, y2 - y1), h: t, rot: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI }
}

/** A bar's corners on screen, as an SVG points string (for outlines). */
export function barPoints(f: Face, b: Bar): string {
  const { map } = faceFrame(f)
  const r = ((b.rot ?? 0) * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  // Struts turn about the middle of their start edge, (x, y + h / 2); plain bars have no turn.
  const pivot = (du: number, dv: number): [number, number] => {
    if (!b.rot) return map(b.x + du, b.y + dv)
    const ry = dv - b.h / 2
    return map(b.x + du * c - ry * s, b.y + b.h / 2 + du * s + ry * c)
  }
  return [pivot(0, 0), pivot(b.w, 0), pivot(b.w, b.h), pivot(0, b.h)].map(fmt).join(' ')
}

/** Three tones per material: lit top, mid left face, dark right face (sun from the upper left). */
export interface Tones {
  top: string
  left: string
  right: string
}

export const SAND: Tones = { top: 'var(--sand-top)', left: 'var(--sand-left)', right: 'var(--sand-right)' }
/** Painted concrete, as in Decor's pale houses. */
export const PALE: Tones = { top: 'var(--paper)', left: 'var(--spray)', right: 'var(--steel-top)' }
export const STEEL: Tones = { top: 'var(--steel-top)', left: 'var(--steel-left)', right: 'var(--steel-right)' }
export const ZINC: Tones = { top: 'var(--zinc-top)', left: 'var(--zinc-left)', right: 'var(--zinc-right)' }
/** Harbour-blue paint (the shipyard crane): painted, so it never rusts. */
export const PAINT: Tones = { top: 'var(--harbour-top)', left: 'var(--harbour-left)', right: 'var(--harbour-right)' }

/** The build-time rust mask for a structure: mask index modulo the mask count. */
export function maskFor(index: number): RustMask {
  const all = masks.masks as RustMask[]
  return all[index % all.length]!
}

/** What a hotspot needs to know about a structure's art. */
export interface StructureShape {
  /** Shapes traced by the outline and the focus ring (SVG points strings, local px). */
  outline: readonly string[]
  /** The bare steel faces (SVG points strings, local px): the only place a restore gleam may show. */
  steel: readonly string[]
  /** Parts drawn in front of the steel that are not steel (a wheelhouse, a crane): the gleam is masked off them. */
  front?: readonly string[]
  /** Where the signboard's posts stand: a ground point (z 0) beside the structure. */
  sign: V3
  /** Game value: how far above the ground the plank's bottom hangs, px. */
  post: number
}

/** The box round a structure's outline shapes (local px). The signboard is not included. */
export function outlineBounds(shape: StructureShape): { x: number; y: number; w: number; h: number } {
  const xs: number[] = []
  const ys: number[] = []
  for (const pts of shape.outline) {
    for (const pair of pts.trim().split(/\s+/)) {
      const [x, y] = pair.split(',').map(Number)
      if (Number.isFinite(x) && Number.isFinite(y)) {
        xs.push(x!)
        ys.push(y!)
      }
    }
  }
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }
}
