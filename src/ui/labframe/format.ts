// Presentation formatting for the lab frame: simulated elapsed time and
// reading values. Pure presentation — no science lives here. Simulated time
// is the trial condition recorded in the domain (minutes); formatting it for
// display changes nothing about the readings.

const MINUTE = 1
const HOUR = 60
const DAY = 1440
const WEEK = 10080

/** The stepper increments the simulated-time control offers, in minutes. */
export const SIM_TIME_STEPS: readonly { minutes: number; label: 'minute' | 'tenMinutes' | 'hour' | 'day' | 'week' }[] = [
  { minutes: MINUTE, label: 'minute' },
  { minutes: 10, label: 'tenMinutes' },
  { minutes: HOUR, label: 'hour' },
  { minutes: DAY, label: 'day' },
  { minutes: WEEK, label: 'week' },
]

function unit(n: number, word: string): string {
  return n === 1 ? `1 ${word}` : `${n} ${word}s`
}

/** Humanises a simulated duration: 90 → "1 hour 30 minutes", 0 → "0 minutes". */
export function formatSimulatedMinutes(totalMinutes: number): string {
  const m = Math.max(0, Math.floor(Number.isFinite(totalMinutes) ? totalMinutes : 0))
  if (m === 0) return '0 minutes'
  const weeks = Math.floor(m / WEEK)
  const days = Math.floor((m % WEEK) / DAY)
  const hours = Math.floor((m % DAY) / HOUR)
  const minutes = m % HOUR
  return [
    weeks > 0 ? unit(weeks, 'week') : '',
    days > 0 ? unit(days, 'day') : '',
    hours > 0 ? unit(hours, 'hour') : '',
    minutes > 0 ? unit(minutes, 'minute') : '',
  ]
    .filter(Boolean)
    .join(' ')
}

import { strings } from '../../content/strings'

/** Display text for an observation value: metal ids read as metal names, numbers trimmed. */
export function observationValueText(value: string | number | null): string {
  if (value === null) return ''
  if (typeof value === 'number') return formatReadingValue(value)
  const labelled = (strings.lab.observationValues as Record<string, string>)[value]
  if (labelled) return labelled
  return (strings.bench.metals as Record<string, string>)[value] ?? value
}

/** Reading values without invented precision: 0.325 stays "0.325", 42.5 stays "42.5". */
export function formatReadingValue(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

/** A saved bench observation as plain text (A14 notebook): no reading is named, never shown as zero. */
export function summaryValueText(o: { status: 'reading' | 'unavailable'; value: number | string | null; unit: string; reason: string | null }): string {
  if (o.status !== 'reading') {
    return (strings.lab.unavailable as Record<string, string>)[o.reason ?? 'invalid'] ?? strings.lab.unavailable.invalid
  }
  if (o.value === null) return strings.lab.qualitativeNote
  const unit = o.unit && o.unit !== '—' ? ` ${o.unit}` : ''
  return `${observationValueText(o.value)}${unit}`
}
