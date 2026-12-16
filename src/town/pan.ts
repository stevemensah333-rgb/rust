// Pan maths. An offset is the world point at the viewport's top-left.
export interface Size { w: number; h: number }
export interface Point { x: number; y: number }

/** Game values: one arrow-key press moves 80 world px; a glide takes 600 ms. */
export const PAN_STEP = 80
export const GLIDE_MS = 600

function clampAxis(v: number, world: number, view: number): number {
  if (view >= world) return (world - view) / 2
  return Math.min(world - view, Math.max(0, v))
}

export function clampPan(offset: Point, world: Size, view: Size): Point {
  return { x: clampAxis(offset.x, world.w, view.w), y: clampAxis(offset.y, world.h, view.h) }
}

export function panBy(offset: Point, dx: number, dy: number, world: Size, view: Size): Point {
  return clampPan({ x: offset.x + dx, y: offset.y + dy }, world, view)
}

export function centerOn(target: Point, world: Size, view: Size): Point {
  return clampPan({ x: target.x - view.w / 2, y: target.y - view.h / 2 }, world, view)
}

/** Ease-out cubic from `from` to `to`. Negative or NaN elapsed time counts as 0. */
export function glideOffset(from: Point, to: Point, elapsedMs: number): Point {
  const raw = Number.isNaN(elapsedMs) ? 0 : elapsedMs / GLIDE_MS
  const t = Math.min(1, Math.max(0, raw))
  const e = 1 - (1 - t) ** 3
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }
}
