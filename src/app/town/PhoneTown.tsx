// The simplified town for phones (owner's decision, 16 December 2026): a row
// of five cards, with no scene, panning or ambient life. Each card shows the
// structure drawn small at its rust level, its name and its status. In
// portrait it asks to turn sideways but stays usable, so the app never locks
// orientation (WCAG 1.3.4). The cards are the phone's Places list.
import type { JSX } from 'react'
import { sound } from '../../audio/sound'
import { strings } from '../../content/strings'
import type { StructureView } from '../../town/townState'
import type { ViewportKind } from '../../town/viewport'
import { ART } from '../../ui/town/StructureHotspot'
import { iso } from '../../ui/town/structures/geometry'

/** Game value: room round the drawing inside its card, in px. */
const PAD = 8

/** The art's box in its own px: every outline point, plus the top of the sign post. */
function viewBoxFor(view: StructureView): string {
  const { shape } = ART[view.structure.id]
  const xs: number[] = []
  const ys: number[] = []
  for (const pts of shape.outline) {
    for (const pair of pts.trim().split(/\s+/)) {
      const [x, y] = pair.split(',').map(Number)
      if (Number.isFinite(x) && Number.isFinite(y)) {
        xs.push(x!)
        ys.push(y!)
      }
    }
  }
  const [, sy] = iso(shape.sign)
  ys.push(sy)
  const x0 = Math.min(...xs) - PAD
  const y0 = Math.min(...ys) - PAD
  return `${x0.toFixed(0)} ${y0.toFixed(0)} ${(Math.max(...xs) - x0 + PAD).toFixed(0)} ${(Math.max(...ys) - y0 + PAD).toFixed(0)}`
}

function Card({ view, onComingSoon }: { view: StructureView; onComingSoon: (v: StructureView) => void }) {
  const { Art } = ART[view.structure.id]
  const locked = view.status === 'coming-soon' || view.href === null
  const said = view.status === 'coming-soon'
    ? strings.town.comingSoon
    : view.status === 'solved' && view.stars > 0
      ? `${strings.mission.status.solved}, ${strings.mission.stars(view.stars)}`
      : strings.mission.status[view.status]
  const inside = (
    <>
      <svg viewBox={viewBoxFor(view)} aria-hidden="true" focusable="false">
        <Art level={view.level} />
      </svg>
      {/* The label says "Shipyard. Not started"; the space keeps the visible words apart to match it. */}
      <span className="town-card-text">
        <span className="town-card-name">{view.name}</span> <span className="town-card-status">{said}</span>
      </span>
    </>
  )
  return (
    <li className="town-card" data-card={view.structure.id} data-level={view.level.toFixed(2)}>
      {locked ? (
        <button type="button" aria-disabled="true" aria-label={view.label} onClick={() => onComingSoon(view)}>
          {inside}
        </button>
      ) : (
        <a href={view.href ?? undefined} aria-label={view.label} onClick={() => sound.play('click')}>
          {inside}
        </a>
      )}
    </li>
  )
}

export function PhoneTown({
  views,
  kind,
  onComingSoon,
}: {
  views: StructureView[]
  kind: Exclude<ViewportKind, 'full'>
  onComingSoon: (v: StructureView) => void
}): JSX.Element {
  return (
    <>
      {kind === 'phone-portrait' && <p className="town-turn">{strings.town.turnSideways}</p>}
      <h2 id="town-places" className="sr-only">
        {strings.town.places}
      </h2>
      <ul className="town-cards" aria-labelledby="town-places">
        {views.map((v) => (
          <Card key={v.structure.id} view={v} onComingSoon={onComingSoon} />
        ))}
      </ul>
    </>
  )
}
