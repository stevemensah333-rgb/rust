// The town's world: one SVG at world size, moved by a translate (design §5).
// Panning changes only the group's transform, so the art never re-renders.
import type { JSX } from 'react'
import { town } from '../../content/town'
import type { TownStructureId } from '../../content/types'
import { strings } from '../../content/strings'
import type { Point } from '../../town/pan'
import type { StructureView } from '../../town/townState'
import { Decor } from './Decor'
import { StructureHotspot } from './StructureHotspot'
import { Terrain } from './Terrain'

/** Back-to-front by iso depth, so nearer structures paint over farther ones. */
function byDepth(views: StructureView[]): StructureView[] {
  return [...views].sort((a, b) => a.structure.tile.x + a.structure.tile.y - (b.structure.tile.x + b.structure.tile.y))
}

export function TownScene({
  views,
  offset,
  restoring,
  onComingSoon,
  onFocusPlace,
}: {
  views: StructureView[]
  offset: Point
  restoring: { id: TownStructureId; level: number } | null
  onComingSoon: (v: StructureView) => void
  onFocusPlace: (p: Point) => void
}): JSX.Element {
  const x = Math.round(offset.x)
  const y = Math.round(offset.y)
  return (
    <svg
      width={town.world.w}
      height={town.world.h}
      viewBox={`0 0 ${town.world.w} ${town.world.h}`}
      role="group"
      aria-label={strings.town.pan.region}
      style={{ display: 'block' }}
    >
      <g transform={`translate(${-x} ${-y})`} data-pan-x={x} data-pan-y={y}>
        <Terrain />
        <Decor />
        {byDepth(views).map((v) => (
          <StructureHotspot
            key={v.structure.id}
            view={restoring && restoring.id === v.structure.id ? { ...v, level: restoring.level } : v}
            onComingSoon={onComingSoon}
            onFocusPlace={onFocusPlace}
          />
        ))}
      </g>
    </svg>
  )
}
