// Drag with mouse, pen or finger. Dragging is only ever a second way to do what
// two taps (or the keyboard) already do.
import { useEffect, useRef, useState, type PointerEvent } from 'react'

const START_PX = 8

export function useDrag(onDrop: (id: string, target: string) => void) {
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const drop = useRef(onDrop)
  drop.current = onDrop
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const start = (e: PointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0) return
    stop.current?.()
    const from = { x: e.clientX, y: e.clientY }
    const pointer = e.pointerId
    let moving = false
    const move = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== pointer) return
      if (!moving && Math.hypot(m.clientX - from.x, m.clientY - from.y) < START_PX) return
      moving = true
      setDrag({ id, x: m.clientX, y: m.clientY })
    }
    const end = (u: globalThis.PointerEvent) => {
      if (u.pointerId !== pointer) return
      stop.current?.()
      if (!moving) return
      // The browser may still send a click for this drag; it must not count as a tap.
      const swallow = (c: MouseEvent) => {
        c.stopPropagation()
        c.preventDefault()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
      if (u.type !== 'pointerup') return
      const target = document.elementsFromPoint(u.clientX, u.clientY).map((el) => el.closest<HTMLElement>('[data-drop]')).find(Boolean)
      if (target?.dataset.drop) drop.current(id, target.dataset.drop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    stop.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      stop.current = null
      setDrag(null)
    }
  }
  return { drag, start }
}
