// One official location's pin (V3.1 A05), shared by the illustrated map and
// the 3D town so both read the same. A real button: its visible number and
// place name are its accessible name, with the status read after them. A
// click selects the place; the selected-place panel holds the one action.
import { forwardRef } from 'react'
import { strings } from '../../content/strings'
import type { HubLocation } from '../../town/hub'

const s = strings.townHub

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
  const { locationId, number, place, status, statusLabel, isObjective } = location
  const showName = !compact || selected
  return (
    <button
      ref={ref}
      type="button"
      className="th-pin"
      data-location={locationId}
      data-status={status}
      data-selected={selected || undefined}
      data-objective={isObjective || undefined}
      data-compact={showName ? undefined : ''}
      aria-pressed={selected}
      onClick={() => onSelect(locationId)}
      style={style}
    >
      <span className="th-pin-disc" aria-hidden="true">
        {status === 'done' ? (
          <svg viewBox="0 0 16 16" width="14" height="14" focusable="false">
            <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          number
        )}
      </span>
      <span className={showName ? 'th-pin-name' : 'sr-only'}>
        <span className="sr-only">{number}. </span>
        {place}
      </span>
      <span className="sr-only">
        {`, ${statusLabel}`}
        {isObjective ? `, ${s.objectiveSr}` : ''}
      </span>
      {isObjective && (
        <span className="th-pin-next" aria-hidden="true">
          {s.objective}
        </span>
      )}
    </button>
  )
})
