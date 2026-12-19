// Bench state for the reusable presentations: the mission bench reducer plus an
// inspection selection for the non-circuit items (battery, coated sample).
// Metals are picked/placed/clipped through the reducer; inspecting an item puts
// any held metal back (the reducer's cancel) so one thing is ever in focus.
import { useCallback, useMemo, useReducer, useState } from 'react'
import type { MetalId } from '../../content/types'
import { benchReducer, emptyBench, type BenchAction, type BenchState } from '../../mission/bench'
import { benchReading, type BenchItemId } from './benchModel'

export interface LabBenchApi {
  state: BenchState
  dispatch: (action: BenchAction) => void
  /** The inspect-only item (battery / coated sample) under focus, if any. */
  inspectId: BenchItemId | null
  /** Pick a metal up (or put it back). Clears inspection. */
  pickMetal: (metal: MetalId) => void
  /** Inspect the battery/coated sample (toggles). Puts any held metal back. */
  inspect: (id: BenchItemId) => void
  /** The live voltmeter reading in volts, or null when the circuit is open. */
  reading: number | null
  reset: () => void
}

export function useLabBench(): LabBenchApi {
  const [state, rawDispatch] = useReducer(benchReducer, emptyBench)
  const [inspectId, setInspectId] = useState<BenchItemId | null>(null)

  const dispatch = useCallback((action: BenchAction) => {
    rawDispatch(action)
  }, [])

  const pickMetal = useCallback((metal: MetalId) => {
    setInspectId(null)
    rawDispatch({ type: 'pick', metal })
  }, [])

  const inspect = useCallback((id: BenchItemId) => {
    rawDispatch({ type: 'cancel' })
    setInspectId((prev) => (prev === id ? null : id))
  }, [])

  const reset = useCallback(() => {
    setInspectId(null)
    rawDispatch({ type: 'reset' })
  }, [])

  const reading = useMemo(() => benchReading(state), [state])

  return { state, dispatch, inspectId, pickMetal, inspect, reading, reset }
}
