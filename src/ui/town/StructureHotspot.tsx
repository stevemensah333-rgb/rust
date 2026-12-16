// One structure in the town as a touch target (design §5, §7, §9, §10).
//
// Playable structures are links to their mission; coming-soon ones are
// buttons that explain themselves and never navigate. The hotspot places
// itself in the world at its structure's tile, so TownScene only lists them.
// Both kinds get the chunky ink outline (dashed when locked), a thicker focus
// ring when focused from the keyboard, and a name sign on a post: a paper
// plaque with the name in ink, plus "Coming soon" or the stars earned. The
// sign is hidden from screen readers because the hotspot's label already
// says all of it.
//
// Hover or keyboard focus answers: the structure lifts a little, its sign
// swings once (on the [data-sign] wrapper, whose transform-origin a later
// signboard can set) and a quiet knock plays. The hit area stays put while
// the art lifts, so the pointer never flickers on and off the bottom edge.
import { useRef } from 'react'
import type { FocusEvent, JSX, KeyboardEvent, PointerEvent } from 'react'
import { sound } from '../../audio/sound'
import { strings } from '../../content/strings'
import type { TownStructureId } from '../../content/types'
import type { StructureView } from '../../town/townState'
import { tileToWorld } from './project'
import { Bridge, bridgeShape } from './structures/Bridge'
import { type StructureArtProps, type StructureShape, iso } from './structures/geometry'
import { Market, marketShape } from './structures/Market'
import { Pier, pierShape } from './structures/Pier'
import { Pipeline, pipelineShape } from './structures/Pipeline'
import { Shipyard, shipyardShape } from './structures/Shipyard'
import './town.css'

export type { StructureArtProps }

/** Each structure's art and the shapes its outline and sign are built from. */
export const ART: Record<TownStructureId, { Art: (p: StructureArtProps) => JSX.Element; shape: StructureShape }> = {
  shipyard: { Art: Shipyard, shape: shipyardShape },
  bridge: { Art: Bridge, shape: bridgeShape },
  pipeline: { Art: Pipeline, shape: pipelineShape },
  pier: { Art: Pier, shape: pierShape },
  market: { Art: Market, shape: marketShape },
}

/** Game values: the name sign, in px at world scale (one world px is one CSS px at 1366×768). */
const SIGN = { name: 18, line: 16, padX: 12, height: 52, charW: 0.6, starR: 7, starGap: 20 } as const

/** A five-point star, centred, for the sign. */
function starPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}

function NameSign({ view, shape }: { view: StructureView; shape: StructureShape }) {
  const locked = view.status === 'coming-soon'
  const [px, py] = iso(shape.sign)
  const bottom = py - shape.post
  const second = locked ? strings.town.comingSoon : null
  const textW = Math.max(view.name.length * SIGN.name * SIGN.charW, second ? second.length * SIGN.line * 0.55 : SIGN.starGap * 3)
  const w = Math.round(textW + 2 * SIGN.padX)
  const top = bottom - SIGN.height
  return (
    <g className="town-sign" data-sign="" aria-hidden="true">
      <line x1={px} y1={py} x2={px} y2={bottom} className="town-sign-post" />
      <rect x={px - w / 2} y={top} width={w} height={SIGN.height} rx={10} className="town-sign-plaque" />
      <text x={px} y={top + 22} textAnchor="middle" className="town-sign-name">
        {view.name}
      </text>
      {second ? (
        <text x={px} y={top + 42} textAnchor="middle" className="town-sign-line">
          {/* The space keeps the name and this line apart when read as text ("Pier Coming soon"), matching the label. */}
          {` ${second}`}
        </text>
      ) : (
        [0, 1, 2].map((i) => (
          <polygon
            key={i}
            points={starPoints(px + (i - 1) * SIGN.starGap, top + 36, SIGN.starR)}
            className={i < view.stars ? 'town-star town-star-earned' : 'town-star'}
          />
        ))
      )}
    </g>
  )
}

/**
 * True when focus came from the keyboard (Tab), so the view should glide to show the place.
 * A tap or click focuses the place too, but it is already on screen. Browsers that don't know
 * :focus-visible throw, and then every focus glides, as before.
 */
export function focusFromKeyboard(el: Element): boolean {
  try {
    return el.matches(':focus-visible')
  } catch {
    return true
  }
}

export function StructureHotspot({
  view,
  onComingSoon,
  onFocusPlace,
}: {
  view: StructureView
  onComingSoon: (view: StructureView) => void
  onFocusPlace: (worldCenter: { x: number; y: number }) => void
}): JSX.Element {
  const { structure, level } = view
  const { Art, shape } = ART[structure.id]
  // Space acts on keyup only if it went down here (as on a real button).
  const spaceDown = useRef(false)
  const at = tileToWorld(structure.tile.x, structure.tile.y)
  // The structure's world centre: halfway from its tile up to the top of its sign post.
  const [sx, sy] = iso(shape.sign)
  const centre = { x: at.x + sx / 2, y: at.y + (sy - shape.post) / 2 }
  const ring = (cls: string) => (
    <g className={cls}>
      {shape.outline.map((p, i) => (
        <polygon key={i} points={p} />
      ))}
    </g>
  )
  const body = (
    <g transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`}>
      {ring('town-hit')}
      {/* No transform attribute here: the CSS lift sets this group's transform. */}
      <g className="town-lift">
        {ring('town-ring-ink')}
        {ring('town-ring-paper')}
        {ring('town-outline')}
        <Art level={level} />
        <NameSign view={view} shape={shape} />
      </g>
    </g>
  )
  const common = {
    'aria-label': view.label,
    'data-structure': structure.id,
    'data-level': level.toFixed(2),
    onFocus: (e: FocusEvent<Element>) => {
      if (!focusFromKeyboard(e.currentTarget)) return
      onFocusPlace(centre)
      sound.play('knock')
    },
    // A mouse coming to rest on the place knocks; not a drag passing over, and not a touch (a tap clicks).
    onPointerEnter: (e: PointerEvent<Element>) => {
      if (e.pointerType === 'mouse' && e.buttons === 0) sound.play('knock')
    },
  }

  if (view.status !== 'coming-soon' && view.href !== null) {
    return (
      <a href={view.href} className="town-hotspot" draggable={false} onClick={() => sound.play('click')} {...common}>
        {body}
      </a>
    )
  }

  // Like a real button: Enter acts on keydown, Space on keyup, and a held key acts once.
  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === ' ') {
      e.preventDefault() // Space would scroll the page
      spaceDown.current = true
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) onComingSoon(view)
    }
  }
  const onKeyUp = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === ' ' && spaceDown.current) {
      e.preventDefault()
      spaceDown.current = false
      onComingSoon(view)
    }
  }
  return (
    <g role="button" tabIndex={0} aria-disabled="true" className="town-hotspot town-hotspot-locked" onClick={() => onComingSoon(view)} onKeyDown={onKeyDown} onKeyUp={onKeyUp} onBlur={() => { spaceDown.current = false }} {...common}>
      {body}
    </g>
  )
}
