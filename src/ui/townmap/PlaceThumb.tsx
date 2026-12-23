// A small picture of one official place (V3.1 A06 catalogue): the same
// ground and building as the illustrated town map, cropped to that place,
// so a card, its map pin and its 3D place read as one location. Inline SVG,
// no image files. Decorative: the card's text carries the meaning.
import { memo } from 'react'
import type { InvestigationLocationId } from '../../content/investigations'
import { LOCATION_ANCHORS, SITES } from '../world/geo'
import { Ground, PLACE_ART } from './MapArt'

/** Design values: the harbour's crop leans seaward to show the pier, the rest centre on their site. */
function crop(id: InvestigationLocationId): { x: number; z: number; size: number } {
  if (id === 'harbour') return { x: LOCATION_ANCHORS.harbour.x - 8, z: LOCATION_ANCHORS.harbour.z - 6, size: 110 }
  const s = SITES[id]
  return { x: s.x, z: s.z, size: Math.max(72, s.r * 3.4) }
}

export const PlaceThumb = memo(function PlaceThumb({ locationId, size = 72 }: { locationId: InvestigationLocationId; size?: number }) {
  const c = crop(locationId)
  const Art = PLACE_ART[locationId]
  return (
    <svg
      className="place-thumb"
      width={size}
      height={size}
      viewBox={`${(c.x - c.size / 2).toFixed(1)} ${(c.z - c.size / 2).toFixed(1)} ${c.size.toFixed(1)} ${c.size.toFixed(1)}`}
      aria-hidden="true"
      focusable="false"
    >
      <Ground gradientId={`thumb-sea-${locationId}`} />
      <Art />
    </svg>
  )
})
