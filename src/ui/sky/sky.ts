// The sky behind the bench (design §5): it turns through four phases forty times across the dial,
// so fast-forwarding feels like days passing. Tints are palette tokens only; rust colours mean damage.
import { strings } from '../../content/strings'

export type SkyPhase = 'morning' | 'noon' | 'dusk' | 'night'

/** Full day-night turns across the whole dial. */
export const SKY_TURNS = 40

const PHASES: readonly { phase: SkyPhase; tint: string }[] = [
  { phase: 'morning', tint: 'var(--spray)' },
  { phase: 'noon', tint: 'var(--paper)' },
  { phase: 'dusk', tint: 'var(--sand)' },
  { phase: 'night', tint: 'var(--harbour)' },
]

export function skyAt(dial: number): { phase: SkyPhase; tint: string } {
  const p = Number.isFinite(dial) ? Math.min(1, Math.max(0, dial)) : 0
  const turn = p * SKY_TURNS
  const quarter = Math.floor((turn - Math.floor(turn)) * 4)
  return PHASES[Math.min(3, Math.max(0, quarter))]!
}

export const NOON = PHASES[1]!

const DAYS_PER_MONTH = 30.4375
const DAYS_PER_YEAR = 365.25

const unit = (n: number, u: { one: string; other: string }) => `${n} ${n === 1 ? u.one : u.other}`

/** Time in plain words, rounded to whole days, months or years. The words live in strings.ts. */
export function describeTime(days: number): string {
  const t = strings.time
  const d = Number.isFinite(days) ? Math.max(1, days) : 1
  if (d < DAYS_PER_MONTH) return unit(Math.round(d), t.day)
  const months = Math.round(d / DAYS_PER_MONTH)
  if (d < DAYS_PER_YEAR && months < 12) return unit(months, t.month)
  return unit(Math.round(d / DAYS_PER_YEAR) || 1, t.year)
}
