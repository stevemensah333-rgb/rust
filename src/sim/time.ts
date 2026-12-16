// The time dial (spec §4): a logarithmic scale from one day to fifty years,
// so the first turn covers days and the last covers decades.

/** Julian year, by definition. */
export const DAYS_PER_YEAR = 365.25
export const DAYS_PER_MONTH = 30.4375
export const MIN_DAYS = 1
export const MAX_YEARS = 50
export const MAX_DAYS = MAX_YEARS * DAYS_PER_YEAR

const clamp01 = (p: number) => (Number.isNaN(p) ? 0 : Math.min(1, Math.max(0, p)))

/** Dial position 0..1 → days. Out-of-range positions clamp; NaN gives 1 day. */
export function daysAtDial(p: number): number {
  return MIN_DAYS * (MAX_DAYS / MIN_DAYS) ** clamp01(p)
}

/** Days → dial position 0..1, clamped to the dial's range. */
export function dialForDays(days: number): number {
  if (!(days > MIN_DAYS)) return 0
  if (days >= MAX_DAYS) return 1
  return Math.log(days / MIN_DAYS) / Math.log(MAX_DAYS / MIN_DAYS)
}

export function yearsAtDial(p: number): number {
  return daysAtDial(p) / DAYS_PER_YEAR
}
