// The sky behind the bench. It tints with the time dial; with reduced motion it stays on the noon tint
// and a short cross-fade marks each real change of the dial instead (design §9).
import { useEffect, useRef, useState } from 'react'
import { NOON, skyAt } from './sky'
import './sky.css'

/** A dial move smaller than this is not worth a fade. */
const FADE_STEP = 0.05

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

export function Sky({ dial, reducedMotion }: { dial: number; reducedMotion: boolean }) {
  const { phase, tint } = skyAt(dial)
  const marked = useRef(dial)
  const [fades, setFades] = useState(0)
  useEffect(() => {
    if (Math.abs(dial - marked.current) > FADE_STEP) {
      marked.current = dial
      setFades((n) => n + 1)
    }
  }, [dial])
  return (
    <div
      className="sky"
      aria-hidden="true"
      data-phase={reducedMotion ? 'noon' : phase}
      data-reduced={reducedMotion || undefined}
      data-fades={fades}
      style={{ background: reducedMotion ? NOON.tint : tint }}
    >
      {reducedMotion && fades > 0 && <span key={fades} className="sky-fade" />}
    </div>
  )
}
