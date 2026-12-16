import { useEffect, useRef, useState } from 'react'
import type { TownStructureId } from '../../content/types'
import { RESTORE_MS, restoreLevel } from '../../ui/rust/restore'
import type { StructureView } from '../../town/townState'
import { finiteElapsed } from './useTownProgress'

interface Options {
  target: StructureView | null
  reducedMotion: boolean
  onDone: () => void
}

/** Animates the target's rust from its unsolved level to 0, then calls onDone once. */
export function useRestore({ target, reducedMotion, onDone }: Options): { id: TownStructureId; level: number } | null {
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })
  const doneFor = useRef<TownStructureId | null>(null)
  const [level, setLevel] = useState<{ id: TownStructureId; level: number } | null>(null)
  const id = target?.structure.id
  const from = target?.structure.unsolvedLevel

  useEffect(() => {
    if (id === undefined || from === undefined) {
      setLevel(null)
      return
    }
    let cancelled = false
    let raf = 0
    const finish = () => {
      if (cancelled) return
      setLevel({ id, level: 0 })
      if (doneFor.current === id) return
      doneFor.current = id
      doneRef.current()
    }
    if (reducedMotion) {
      finish()
      return () => {
        cancelled = true
      }
    }
    setLevel({ id, level: from })
    const start = performance.now()
    const step = (now: number) => {
      if (cancelled) return
      const elapsed = finiteElapsed(now - start)
      if (elapsed >= RESTORE_MS) {
        finish()
        return
      }
      const next = restoreLevel(from, elapsed)
      setLevel({ id, level: Number.isFinite(next) ? next : 0 })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [id, from, reducedMotion])

  if (!target) return null
  // Before the effect runs, show the starting level so the hull never flashes clean.
  return level ?? { id: target.structure.id, level: reducedMotion ? 0 : target.structure.unsolvedLevel }
}
