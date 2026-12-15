import type { Sourced } from '../content/types'

/** The value the simulation uses: the value itself, or the midpoint of a range. */
export function nominal(s: Sourced): number {
  return 'value' in s ? s.value : (s.low + s.high) / 2
}

export function rangeOf(s: Sourced): [number, number] {
  return 'value' in s ? [s.value, s.value] : [s.low, s.high]
}
