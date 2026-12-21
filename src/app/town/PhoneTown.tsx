// The simplified town for phones (owner's decision, 16 December 2026): a row
// of five cards, with no scene, panning or ambient life. Each card shows the
// structure drawn small at its rust level, its name and its status. In
// portrait it asks to turn sideways but stays usable, so the app never locks
// orientation (WCAG 1.3.4). The cards are the phone's Places list.
import { useLayoutEffect, useRef, useState } from 'react'
import type { JSX } from 'react'
import { sound } from '../../audio/sound'
import { strings } from '../../content/strings'
import type { StructureView } from '../../town/townState'
import type { ViewportKind } from '../../town/viewport'
import { ART } from '../../ui/town/StructureHotspot'
import { TownLabLog } from './TownLabLog'
import { outlineBounds } from '../../ui/town/structures/geometry'

/** Game value: room round the drawing inside its card, in px. */
const PAD = 8

type Box = { x: number; y: number; w: number; h: number }

const toViewBox = (b: Box) => `${(b.x - PAD).toFixed(0)} ${(b.y - PAD).toFixed(0)} ${(b.w + 2 * PAD).toFixed(0)} ${(b.h + 2 * PAD).toFixed(0)}`

/**
 * The card's view box: the outline plus whatever stands outside it at this rust level (warning signs, streak
 * run-off), measured once laid out. The cards draw no signboard.
 */
function useArtBox(view: StructureView) {
  const art = useRef<SVGGElement>(null)
  const outline = outlineBounds(ART[view.structure.id].shape)
  const [box, setBox] = useState<Box>(outline)
  const level = view.level
  useLayoutEffect(() => {
    const g = art.current
    const m = g?.getScreenCTM?.()
    if (!g || !m) return
    // Rust plates are clipped to their faces, so the whole group's box is too big: measure only the parts that
    // stand outside the outline (warning signs, streak run-off), as drawn, in the art's own px.
    const inv = m.inverse()
    let { x: x0, y: y0 } = outline
    let x1 = outline.x + outline.w
    let y1 = outline.y + outline.h
    for (const el of g.querySelectorAll('[data-part="warning-sign"], [data-part="streaks"]')) {
      const r = el.getBoundingClientRect()
      if (!(r.width > 0 && r.height > 0)) continue
      for (const [px, py] of [[r.left, r.top], [r.right, r.bottom]] as const) {
        const q = new DOMPoint(px, py).matrixTransform(inv)
        x0 = Math.min(x0, q.x)
        y0 = Math.min(y0, q.y)
        x1 = Math.max(x1, q.x)
        y1 = Math.max(y1, q.y)
      }
    }
    const next = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    setBox((b) => (Math.abs(b.x - next.x) < 0.5 && Math.abs(b.y - next.y) < 0.5 && Math.abs(b.w - next.w) < 0.5 && Math.abs(b.h - next.h) < 0.5 ? b : next))
    // The outline is fixed per place; the drawing changes with its rust level.
  }, [level])
  return { art, viewBox: toViewBox(box) }
}

function Card({ view, onComingSoon }: { view: StructureView; onComingSoon: (v: StructureView) => void }) {
  const { Art } = ART[view.structure.id]
  const { art, viewBox } = useArtBox(view)
  const locked = view.status === 'coming-soon' || view.href === null
  const said = view.status === 'coming-soon'
    ? strings.town.comingSoon
    : view.status === 'solved' && view.stars > 0
      ? `${strings.mission.status.solved}, ${strings.mission.stars(view.stars)}`
      : strings.mission.status[view.status]
  const inside = (
    <>
      <svg viewBox={viewBox} aria-hidden="true" focusable="false">
        <g ref={art}>
          <Art level={view.level} protected={view.challengeCompleted} />
        </g>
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
  labsCompleted,
  onComingSoon,
}: {
  views: StructureView[]
  kind: Exclude<ViewportKind, 'full'>
  labsCompleted: ReadonlySet<string>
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
      <TownLabLog
        views={views}
        labsCompleted={labsCompleted}
        className="town-lablog town-lablog-visible"
        headingId="town-lablog-phone"
      />
    </>
  )
}
