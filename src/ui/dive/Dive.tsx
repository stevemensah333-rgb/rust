// The drop dive (design §4 step 5): a circle opens from the drop to fill the
// screen. Reduced motion swaps the expansion for a short fade.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { strings } from '../../content/strings'
import './dive.css'

interface Props {
  /** The drop's on-screen rectangle; the circle grows from here. */
  from: DOMRect | null
  open: boolean
  onClose: () => void
  children: ReactNode
}

export function Dive({ from, open, onClose, children }: Props) {
  const reduce = useReducedMotion()
  const back = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDivElement>(null)

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Keyed on `open` only, so a parent re-render never moves focus again.
  useEffect(() => {
    if (!open) return
    back.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
      } else if (e.key === 'Tab') {
        // Modal: cycle Tab through the dialog's controls (Back, and the
        // diagram's Pause/Skip when the content provides them).
        const root = dialog.current
        if (!root) return
        const items = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        if (items.length === 0) return
        e.preventDefault()
        const i = items.indexOf(document.activeElement as HTMLElement)
        const next = e.shiftKey
          ? items[(i <= 0 ? items.length : i) - 1]!
          : items[(i + 1) % items.length]!
        next.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const vw = typeof window === 'undefined' ? 1366 : window.innerWidth
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight
  const cx = from ? from.left + from.width / 2 : vw / 2
  const cy = from ? from.top + from.height / 2 : vh / 2
  const r0 = from ? Math.min(from.width, from.height) / 2 : 0
  const rFull = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy))
  const circle = (r: number) => `circle(${r}px at ${cx}px ${cy}px)`

  const motionProps = reduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.25 },
      }
    : {
        initial: { clipPath: circle(r0) },
        animate: { clipPath: circle(rFull) },
        exit: { clipPath: circle(r0) },
        transition: { duration: 0.7, ease: [0.65, 0, 0.35, 1] as const },
      }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={dialog}
          className="dive"
          role="dialog"
          aria-modal="true"
          aria-label={strings.dive.title}
          data-testid="dive"
          {...motionProps}
        >
          <button type="button" ref={back} className="dive__back" onClick={onClose}>
            {strings.dive.back}
          </button>
          <div className="dive__content">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
