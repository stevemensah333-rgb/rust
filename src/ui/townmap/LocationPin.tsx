// One official location's pin (V3.1 A05), shared by the illustrated map and
// the 3D town so both read the same. A real button: its visible place name
// is its accessible name, then the stop number and route state in words. A
// click selects the place; the selected-place panel holds the one action.
//
// V3.2: each pin shows its expedition-route state with a shape, not colour
// alone: a lock badge (locked), its number (ready), a half-filled badge (in
// progress), a check (completed), and a check with a flag badge (mastered:
// completed and applied in town). A locked pin stays a working button: the
// lock is only a suggested order (docs/progression-rules.md).
import { forwardRef } from 'react'
import { strings } from '../../content/strings'
import type { HubLocation } from '../../town/hub'
import type { RouteState } from '../../town/route'

const s = strings.townHub
const TOTAL_STOPS = 6

/** The route state in words for a screen reader, e.g. "Stop 2 of 6, locked: finish stop 1 first". */
export function routeStateSr(location: Pick<HubLocation, 'number' | 'routeState'>): string {
  const { number, routeState } = location
  const state = routeState === 'locked' ? s.routeStateSr.locked(number - 1) : s.routeStateSr[routeState]
  return `${s.stopOf(number, TOTAL_STOPS)}, ${state}`
}

/** A small glyph for a route state (decorative; the words say the same). Null where the number alone is the cue. */
export function RouteGlyph({ state, size = 12 }: { state: RouteState; size?: number }) {
  const common = { viewBox: '0 0 16 16', width: size, height: size, focusable: 'false' as const, 'aria-hidden': true }
  switch (state) {
    case 'locked':
      return (
        <svg {...common} className="th-glyph" data-glyph="lock">
          <path d="M5 7.5V5.2a3 3 0 0 1 6 0v2.3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="3" y="7" width="10" height="7.5" rx="1.6" fill="currentColor" />
        </svg>
      )
    case 'in-progress':
      return (
        <svg {...common} className="th-glyph" data-glyph="half">
          <circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M8 2.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor" />
        </svg>
      )
    case 'completed':
      return (
        <svg {...common} className="th-glyph" data-glyph="check">
          <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'mastered':
      return (
        <svg {...common} className="th-glyph" data-glyph="flag">
          <path d="M4 14.5V2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M4.5 2.5h8.5l-2.2 3.2 2.2 3.2H4.5z" fill="currentColor" />
        </svg>
      )
    case 'available':
      return null
  }
}

export interface LocationPinProps {
  location: HubLocation
  selected: boolean
  /** Show the place name only when selected (crowded small maps). */
  compact?: boolean
  onSelect: (id: HubLocation['locationId']) => void
  style?: React.CSSProperties
}

export const LocationPin = forwardRef<HTMLButtonElement, LocationPinProps>(function LocationPin(
  { location, selected, compact = false, onSelect, style },
  ref,
) {
  const { locationId, number, place, status, routeState, isNext, isObjective } = location
  const showName = !compact || selected
  const finished = routeState === 'completed' || routeState === 'mastered'
  // The badge beside the disc: lock, half-filled or flag (completed shows its check in the disc).
  const badge = routeState === 'locked' || routeState === 'in-progress' || routeState === 'mastered'
  return (
    <button
      ref={ref}
      type="button"
      className="th-pin"
      data-location={locationId}
      data-status={status}
      data-route-state={routeState}
      data-next={isNext || undefined}
      data-selected={selected || undefined}
      data-objective={isObjective || undefined}
      data-compact={showName ? undefined : ''}
      aria-pressed={selected}
      onClick={() => onSelect(locationId)}
      style={style}
    >
      <span className="th-pin-disc" aria-hidden="true">
        {finished ? <RouteGlyph state="completed" size={14} /> : number}
      </span>
      {badge && (
        <span className="th-pin-badge" aria-hidden="true">
          <RouteGlyph state={routeState} size={11} />
        </span>
      )}
      <span className={showName ? 'th-pin-name' : 'sr-only'}>{place}</span>
      <span className="sr-only">
        {`, ${routeStateSr(location)}`}
        {isNext ? `, ${s.nextStopSr}` : ''}
        {isObjective && !isNext ? `, ${s.objectiveSr}` : ''}
      </span>
      {isNext && (
        <span className="th-pin-next" aria-hidden="true">
          {s.nextStop}
        </span>
      )}
    </button>
  )
})
