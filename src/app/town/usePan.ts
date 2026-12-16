// Gentle panning for the town (design §5, §10): drag, arrow keys, edge arrows and
// focus-pan. The offset is the world point at the viewport's top-left.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, RefCallback, RefObject } from 'react'
import { GLIDE_MS, PAN_STEP, type PanRoom, type Point, type Size, centerOn, clampPan, glideOffset, panBy as panByMaths, panRoom } from '../../town/pan'

/** Game value: a pointer gesture that moves this many px or more is a drag, not a tap. */
const DRAG_PX = 6

export function isDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_PX
}

export function keyDelta(key: string): Point | null {
  switch (key) {
    case 'ArrowLeft': return { x: -PAN_STEP, y: 0 }
    case 'ArrowRight': return { x: PAN_STEP, y: 0 }
    case 'ArrowUp': return { x: 0, y: -PAN_STEP }
    case 'ArrowDown': return { x: 0, y: PAN_STEP }
    default: return null
  }
}

/** The pan for a key press, or null. Arrows with Alt, Ctrl or Meta are left to the browser and system. */
export function panKeyDelta(e: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): Point | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null
  return keyDelta(e.key)
}

/** The next offset if it is finite, otherwise the previous one (clampPan passes NaN through). */
export function safeOffset(next: Point, prev: Point): Point {
  return Number.isFinite(next.x) && Number.isFinite(next.y) ? next : prev
}

/** One frame of a glide, clamped to the view's size now (the window can be resized mid-glide). */
export function glideStep(from: Point, to: Point, elapsedMs: number, world: Size, view: Size): Point {
  return clampPan(glideOffset(from, to, elapsedMs), world, view)
}

export interface PanApi {
  offset: Point
  /** A callback ref, so a viewport that unmounts and mounts again (phone and back) is measured again. */
  viewportRef: RefCallback<HTMLDivElement>
  bind: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void
    onPointerMove: (e: PointerEvent<HTMLElement>) => void
    onPointerUp: (e: PointerEvent<HTMLElement>) => void
    onPointerCancel: (e: PointerEvent<HTMLElement>) => void
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
  }
  panBy: (dx: number, dy: number) => void
  glideTo: (worldPoint: Point) => void
  draggedRef: RefObject<boolean>
  /** Which ways the view can still move (for the edge arrows). */
  room: PanRoom
}

export function usePan(opts: { world: Size; reducedMotion: boolean; start?: Point }): PanApi {
  const { world, reducedMotion, start } = opts
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 })
  const offsetRef = useRef(offset)
  const viewRef = useRef<Size>({ w: 0, h: 0 })
  const [view, setView] = useState<Size>({ w: 0, h: 0 })
  const [viewport, viewportRef] = useState<HTMLDivElement | null>(null)
  // The first measurement centres the view on `start`; later ones only re-clamp.
  const startRef = useRef(start)
  const draggedRef = useRef(false)
  const rafRef = useRef<number | null>(null)
  const dragRef = useRef<{ id: number; sx: number; sy: number; from: Point } | null>(null)
  /** Pointers down on the viewport now, so a second finger can stop the drag. */
  const pointersRef = useRef(new Set<number>())

  const apply = useCallback((next: Point) => {
    const safe = safeOffset(next, offsetRef.current)
    offsetRef.current = safe
    setOffset(safe)
  }, [])

  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // The click that ends a drag fires right after pointerup; clear the flag once that window has passed.
  const clearDragSoon = useCallback(() => {
    if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current)
    clearTimerRef.current = setTimeout(() => {
      draggedRef.current = false
      clearTimerRef.current = null
    }, 0)
  }, [])

  useEffect(() => () => {
    if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current)
  }, [])

  const cancelGlide = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }, [])

  // Measure the viewport and re-clamp on every resize or rotation.
  useEffect(() => {
    const el = viewport
    if (!el) return
    const measure = () => {
      viewRef.current = { w: el.clientWidth, h: el.clientHeight }
      setView(viewRef.current)
      const first = startRef.current
      startRef.current = undefined
      apply(first ? centerOn(first, world, viewRef.current) : clampPan(offsetRef.current, world, viewRef.current))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [viewport, world, apply])

  useEffect(() => cancelGlide, [cancelGlide])

  const panBy = useCallback((dx: number, dy: number) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    cancelGlide()
    apply(panByMaths(offsetRef.current, dx, dy, world, viewRef.current))
  }, [world, apply, cancelGlide])

  const glideTo = useCallback((worldPoint: Point) => {
    if (!Number.isFinite(worldPoint.x) || !Number.isFinite(worldPoint.y)) return
    cancelGlide()
    const to = centerOn(worldPoint, world, viewRef.current)
    if (reducedMotion) { apply(to); return }
    const from = offsetRef.current
    const start = performance.now()
    const step = (now: number) => {
      // glideOffset clamps elapsed time at 0 (Firefox can pass a time before start).
      const elapsed = now - start
      apply(glideStep(from, to, elapsed, world, viewRef.current))
      rafRef.current = elapsed >= GLIDE_MS ? null : requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
  }, [world, reducedMotion, apply, cancelGlide])

  const bind: PanApi['bind'] = {
    onPointerDown: (e) => {
      // A new gesture starts with its primary pointer; forget any pointer whose up we never saw.
      if (e.isPrimary) pointersRef.current.clear()
      pointersRef.current.add(e.pointerId)
      if (!e.isPrimary || pointersRef.current.size > 1) {
        // Two fingers are a pinch: the browser zooms (touch-action: pinch-zoom), the town doesn't pan,
        // and the gesture never counts as a tap on a place.
        const d = dragRef.current
        dragRef.current = null
        if (d) try { e.currentTarget.releasePointerCapture(d.id) } catch { /* not captured */ }
        draggedRef.current = true
        return
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return
      cancelGlide()
      if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current)
      clearTimerRef.current = null
      draggedRef.current = false
      dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from: offsetRef.current }
    },
    onPointerMove: (e) => {
      const d = dragRef.current
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
      if (!draggedRef.current) {
        if (!isDrag(dx, dy)) return
        draggedRef.current = true
        // A press on a place can focus it, and focus starts a glide; the drag wins.
        cancelGlide()
        // Capture only once it is a real drag, so a tap still reaches the hotspot.
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      }
      apply(clampPan({ x: d.from.x - dx, y: d.from.y - dy }, world, viewRef.current))
    },
    onPointerUp: (e) => {
      pointersRef.current.delete(e.pointerId)
      if (dragRef.current?.id === e.pointerId) {
        dragRef.current = null
        try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* not captured */ }
        clearDragSoon()
      } else if (pointersRef.current.size === 0 && draggedRef.current) {
        clearDragSoon() // the last finger of a pinch
      }
    },
    onPointerCancel: (e) => {
      pointersRef.current.delete(e.pointerId)
      if (dragRef.current?.id === e.pointerId) {
        dragRef.current = null
        clearDragSoon()
      } else if (pointersRef.current.size === 0 && draggedRef.current) {
        clearDragSoon()
      }
    },
    onKeyDown: (e) => {
      // Any key means the drag is over, even if the timer that clears the flag hasn't run yet
      // (a busy main thread can delay it past a quick Enter on a place).
      draggedRef.current = false
      const d = panKeyDelta(e)
      if (!d) return
      e.preventDefault()
      panBy(d.x, d.y)
    },
  }

  return { offset, viewportRef, bind, panBy, glideTo, draggedRef, room: panRoom(offset, world, view) }
}
