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

export interface PanRoom { left: boolean; right: boolean; up: boolean; down: boolean }

/** Which ways the view can still move from `offset`. A view not measured yet (zero size) cannot move. */
export function panRoom(offset: Point, world: Size, view: Size): PanRoom {
  if (view.w <= 0 || view.h <= 0) return { left: false, right: false, up: false, down: false }
  const min = clampPan({ x: -Infinity, y: -Infinity }, world, view)
  const max = clampPan({ x: Infinity, y: Infinity }, world, view)
  // Half a pixel of slack: offsets are fractional during a glide, and the drawn pan is rounded.
  return { left: offset.x > min.x + 0.5, right: offset.x < max.x - 0.5, up: offset.y > min.y + 0.5, down: offset.y < max.y - 0.5 }
}
