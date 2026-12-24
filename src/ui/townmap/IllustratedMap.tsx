// The illustrated town map (V3.1 A05): the 2D way into the town, and the
// default on portrait phones. The same coast as the 3D world, drawn from the
// shared geography, with the six official places pinned where the 3D pins
// stand (LOCATION_ANCHORS). The drawing is decoration; the pins are real
// buttons and the location list beside the map offers the same choices.
//
// The map always fits the six places into its box, whatever its shape, and
// shows more sea or hill around them when there is room. No dragging needed.
import { useLayoutEffect, useRef, useState } from 'react'
import { LOCATION_ANCHORS, routeLegs, smoothPath } from '../world/geo'
import type { HubLocation } from '../../town/hub'
import { walkedLegs } from '../../town/route'
import type { TownVisualState } from '../../town/townLook'
import { ART, MapArt } from './MapArt'
import { LocationPin } from './LocationPin'

/** Design values: the box around the six places and their buildings, in world units. */
const CORE = { x0: -8, x1: 298, z0: 44, z1: 226 } as const

/** Below this width (px) the pins show only their number until selected. */
const COMPACT_PX = 620

/** Design value: the gap (px) a pin keeps from the map's left and right edges. */
const PIN_EDGE = 6

export interface IllustratedMapProps {
  locations: readonly HubLocation[]
  selectedId: HubLocation['locationId'] | null
  onSelect: (id: HubLocation['locationId']) => void
  label: string
  /** The town's look from the learner's evidence (V3.2 Task 8); the default town when missing. */
  town?: TownVisualState
}

interface View {
  x: number
  z: number
  w: number
  h: number
  px: number
}

/**
 * Room (px) kept around the six places for their pins: a pin stands above
 * its spot (label, stem, the Next tag), and full labels are wide.
 */
function pinRoom(compact: boolean) {
  return compact ? { top: 64, side: 28, bottom: 14 } : { top: 70, side: 96, bottom: 14 }
}

/** The visible window (world units) that fits CORE, plus room for the pins, into a w×h box, kept inside the drawing. */
export function fitView(w: number, h: number): View {
  const room = pinRoom(w < COMPACT_PX)
  const cw = CORE.x1 - CORE.x0
  const ch = CORE.z1 - CORE.z0
  const innerW = Math.max(1, w - 2 * room.side)
  const innerH = Math.max(1, h - room.top - room.bottom)
  const scale = Math.min(innerW / cw, innerH / ch)
  const vw = Math.min(w / scale, ART.x1 - ART.x0)
  const vh = Math.min(h / scale, ART.z1 - ART.z0)
  // Centre CORE in the padded box, then keep the window inside the drawing.
  const x0 = CORE.x0 - room.side / scale - (innerW / scale - cw) / 2
  const z0 = CORE.z0 - room.top / scale - (innerH / scale - ch) / 2
  const x = Math.min(ART.x1 - vw, Math.max(ART.x0, x0))
  const z = Math.min(ART.z1 - vh, Math.max(ART.z0, z0))
  return { x, z, w: vw, h: vh, px: w }
}

/** The route's legs, smoothed like the 3D ribbons (computed once). */
const LEG_PATHS = routeLegs().map((leg) =>
  smoothPath(leg.points)
    .map(([x, z], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${z.toFixed(1)}`)
    .join(' '),
)

/**
 * The expedition route on the map (V3.2), the same legs as the 3D town:
 * a walked leg (into a completed stop) is a solid zinc-teal line (the colour
 * of completed pins), a leg ahead is a dashed warm-white line on a charcoal
 * edge. Pattern, not colour alone, tells them apart.
 * `u` is world units per screen pixel, so the lines keep their size.
 */
function MapRoute({ walked, u }: { walked: readonly boolean[]; u: number }) {
  const px = (n: number) => +(n * u).toFixed(3)
  return (
    <g className="th-route" data-testid="town-route" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {LEG_PATHS.map((d, i) =>
        walked[i] ? (
          <g key={i} data-leg={i + 1} data-walked="true">
            <path d={d} stroke="var(--ink)" strokeOpacity={0.8} strokeWidth={px(7.5)} />
            <path d={d} stroke="var(--protection)" strokeWidth={px(4.5)} />
          </g>
        ) : (
          <g key={i} data-leg={i + 1} data-walked="false">
            <path d={d} stroke="var(--ink)" strokeOpacity={0.75} strokeWidth={px(5.5)} strokeDasharray={`${px(4)} ${px(9)}`} />
            <path d={d} stroke="var(--warm-white)" strokeWidth={px(3.2)} strokeDasharray={`${px(4)} ${px(9)}`} />
          </g>
        ),
      )}
    </g>
  )
}

export function IllustratedMap({ locations, selectedId, onSelect, label, town }: IllustratedMapProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>(() => fitView(800, 480))

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const measure = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (w > 0 && h > 0) setView(fitView(w, h))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    return () => ro.disconnect()
  }, [])

  const compact = view.px < COMPACT_PX
  // A pin near the map's edge (a selected pin's full name on a phone) slides back inside it.
  const pinRefs = useRef(new Map<string, HTMLElement>())
  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const box = host.getBoundingClientRect()
    for (const el of pinRefs.current.values()) {
      el.style.setProperty('--pin-shift', '0px')
      const r = el.getBoundingClientRect()
      const left = r.left - box.left
      const right = r.right - box.left
      const shift = left < PIN_EDGE ? PIN_EDGE - left : right > box.width - PIN_EDGE ? box.width - PIN_EDGE - right : 0
      if (shift !== 0) el.style.setProperty('--pin-shift', `${shift.toFixed(1)}px`)
    }
  }, [view, selectedId, compact, locations])
  const walked = walkedLegs(locations.map((l) => ({ state: l.routeState })))
  return (
    <div className="th-map" ref={hostRef} role="group" aria-label={label} data-testid="town-map">
      <svg
        className="th-map-art"
        viewBox={`${view.x.toFixed(2)} ${view.z.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <MapArt town={town} />
        <MapRoute walked={walked} u={view.w / view.px} />
      </svg>
      <div className="th-map-pins">
        {locations.map((loc) => {
          const a = LOCATION_ANCHORS[loc.locationId]
          const left = ((a.x - view.x) / view.w) * 100
          const top = ((a.z - view.z) / view.h) * 100
          return (
            <LocationPin
              key={loc.locationId}
              ref={(el) => {
                if (el) pinRefs.current.set(loc.locationId, el)
                else pinRefs.current.delete(loc.locationId)
              }}
              location={loc}
              selected={loc.locationId === selectedId}
              compact={compact}
              onSelect={onSelect}
              style={{ left: `${left.toFixed(2)}%`, top: `${top.toFixed(2)}%` }}
            />
          )
        })}
      </div>
    </div>
  )
}
