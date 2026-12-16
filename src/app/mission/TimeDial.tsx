// The time dial (spec §4): a round knob you turn from one day to fifty years. It is a slider, too, so
// arrow keys, Page Up and Down, Home and End all work, and it says the time in words.
import { type KeyboardEvent, type PointerEvent, useRef } from 'react'
import { strings } from '../../content/strings'
import { DAYS_PER_MONTH, DAYS_PER_YEAR, MAX_DAYS, daysAtDial } from '../../sim'
import { describeTime } from '../../ui/sky/sky'
import './timeDial.css'

/** The knob turns this far either side of straight up; the gap at the bottom is where it stops. */
const SWEEP_DEG = 150
const clamp01 = (p: number) => Math.min(1, Math.max(0, p))

/** Marks around the rim, as dial positions: one week, one month, one year and ten years. */
const TICKS = [7, DAYS_PER_MONTH, DAYS_PER_YEAR, 10 * DAYS_PER_YEAR].map((d) => Math.log(d) / Math.log(MAX_DAYS))

/** The stretch of rim already turned, from the start stop to the knob. */
function arc(p: number) {
  const pt = (deg: number) => {
    const r = (deg * Math.PI) / 180
    return `${(76 * Math.sin(r)).toFixed(2)} ${(-76 * Math.cos(r)).toFixed(2)}`
  }
  const end = -SWEEP_DEG + p * 2 * SWEEP_DEG
  const large = end + SWEEP_DEG > 180 ? 1 : 0
  return `M ${pt(-SWEEP_DEG)} A 76 76 0 ${large} 1 ${pt(end)}`
}

export function TimeDial({ value, onChange, disabled = false }: { value: number; onChange: (p: number) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const p = clamp01(value)
  const words = describeTime(daysAtDial(p))
  const angle = (q: number) => -SWEEP_DEG + q * 2 * SWEEP_DEG

  const fromPointer = (e: PointerEvent) => {
    if (disabled) return
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const deg = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI
    // In the gap at the bottom, snap to the nearer end.
    onChange(clamp01((Math.max(-SWEEP_DEG, Math.min(SWEEP_DEG, deg)) + SWEEP_DEG) / (2 * SWEEP_DEG)))
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return
    const step: Record<string, number> = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 }
    let next: number | null = null
    if (e.key in step) next = p + step[e.key]!
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 1
    if (next === null) return
    e.preventDefault()
    onChange(clamp01(Math.round(next * 1000) / 1000))
  }

  return (
    <div className="time-dial">
      <div
        ref={ref}
        className={disabled ? 'dial-face dial-face--locked' : 'dial-face'}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-label={strings.dial.label}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={Number(p.toFixed(3))}
        aria-valuetext={words}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (disabled) return
          e.currentTarget.setPointerCapture(e.pointerId)
          fromPointer(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e)
        }}
      >
        <svg viewBox="-100 -100 200 200" aria-hidden="true" className="dial-svg">
          <circle r="92" className="dial-rim" />
          <path d={arc(p)} className="dial-arc" />
          {TICKS.map((t) => (
            <line key={t} x1="0" y1="-62" x2="0" y2="-52" className="dial-tick" transform={`rotate(${angle(t)})`} />
          ))}
          <g transform={`rotate(${angle(p)})`}>
            <circle cy="-76" r="13" className="dial-knob" />
          </g>
        </svg>
        <span className="dial-words" aria-hidden="true">
          {words}
        </span>
      </div>
      {!disabled && <p className="dial-hint">{strings.dial.hint}</p>}
    </div>
  )
}
