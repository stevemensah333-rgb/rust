// The town's world: one SVG at world size, moved by a translate (design §5).
// Panning changes only the SVG's CSS transform (a composited layer): the world inside is memoised,
// so the art never re-renders while the view moves (Task 9 measures this).
import { memo } from 'react'
import type { JSX, ReactNode } from 'react'
import { town } from '../../content/town'
import type { TownStructureId } from '../../content/types'
import type { Point } from '../../town/pan'
import type { StructureView } from '../../town/townState'
import { Decor } from './Decor'
import { StructureHotspot } from './StructureHotspot'
import { Terrain } from './Terrain'

/** Back-to-front by iso depth, so nearer structures paint over farther ones. */
function byDepth(views: StructureView[]): StructureView[] {
  return [...views].sort((a, b) => a.structure.tile.x + a.structure.tile.y - (b.structure.tile.x + b.structure.tile.y))
}

const StaticTerrain = memo(Terrain)
const StaticDecor = memo(Decor)
const Hotspot = memo(StructureHotspot)

interface WorldProps {
  views: StructureView[]
  restoring: { id: TownStructureId; level: number } | null
  onComingSoon: (v: StructureView) => void
  onFocusPlace: (p: Point) => void
  /** Ambient life, drawn over the scenery and under the structures. Pass a memoised element. */
  ambient?: ReactNode
  /** The place the zinc gleam is sweeping across, just restored (null: none). */
  gleamId?: TownStructureId | null
  onGleamDone?: () => void
}

/** Everything in the world. Memoised: keep the props stable and panning never re-renders it. */
const World = memo(function World({ views, restoring, onComingSoon, onFocusPlace, ambient, gleamId = null, onGleamDone }: WorldProps) {
  return (
    <>
      <StaticTerrain />
      <StaticDecor />
      {ambient}
      {byDepth(views).map((v) => (
        <Hotspot
          key={v.structure.id}
          view={restoring && restoring.id === v.structure.id ? { ...v, level: restoring.level } : v}
          onComingSoon={onComingSoon}
          onFocusPlace={onFocusPlace}
          gleam={gleamId === v.structure.id}
          onGleamDone={onGleamDone}
        />
      ))}
    </>
  )
})

export function TownScene({ offset, ...world }: WorldProps & { offset: Point }): JSX.Element {
  const x = Math.round(offset.x)
  const y = Math.round(offset.y)
  return (
    <svg
      width={town.world.w}
      height={town.world.h}
      viewBox={`0 0 ${town.world.w} ${town.world.h}`}
      role="group"
      data-town-world=""
      // The pan moves the whole drawing as one composited layer (will-change), so a drag never repaints the art.
      style={{ display: 'block', transform: `translate(${-x}px, ${-y}px)`, willChange: 'transform' }}
    >
      <g data-pan-x={x} data-pan-y={y}>
        <World {...world} />
      </g>
    </svg>
  )
}
