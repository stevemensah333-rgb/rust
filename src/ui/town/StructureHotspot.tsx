// One structure in the town as a touch target (design §5, §7, §9, §10).
//
// Playable structures are links to their mission; coming-soon ones are
// buttons that explain themselves and never navigate. The hotspot places
// itself in the world at its structure's tile, so TownScene only lists them.
// Both kinds get the chunky ink outline (dashed when locked), a thicker focus
// ring when focused from the keyboard, and a signboard: a plank hanging from
// a crossbar on two wooden posts, with the name in Bricolage and the stars
// earned below (a smaller "Coming soon" plank hangs under locked places). The
// sign is hidden from screen readers because the hotspot's label already
// says all of it.
//
// Hover or keyboard focus answers: the structure lifts a little, its sign
// swings once from the top of its posts (the [data-sign] group) and a quiet
// knock plays. The hit area stays put while
// the art lifts, so the pointer never flickers on and off the bottom edge.
import { useEffect, useId, useRef } from 'react'
import type { CSSProperties, FocusEvent, JSX, KeyboardEvent, PointerEvent } from 'react'
import { sound } from '../../audio/sound'
import { strings } from '../../content/strings'
import type { TownStructureId } from '../../content/types'
import type { StructureView } from '../../town/townState'
import { tileToWorld } from './project'
import { SIGN, signLayout } from './signboard'
import { Bridge, bridgeShape } from './structures/Bridge'
import { type StructureArtProps, type StructureShape, iso, outlineBounds } from './structures/geometry'
import { Market, marketShape } from './structures/Market'
import { Pier, pierShape } from './structures/Pier'
import { Pipeline, pipelineShape } from './structures/Pipeline'
import { Shipyard, shipyardShape } from './structures/Shipyard'
import './town.css'

export type { StructureArtProps }

const noop = () => {}

/** Each structure's art and the shapes its outline and sign are built from. */
export const ART: Record<TownStructureId, { Art: (p: StructureArtProps) => JSX.Element; shape: StructureShape }> = {
  shipyard: { Art: Shipyard, shape: shipyardShape },
  bridge: { Art: Bridge, shape: bridgeShape },
  pipeline: { Art: Pipeline, shape: pipelineShape },
  pier: { Art: Pier, shape: pierShape },
  market: { Art: Market, shape: marketShape },
}

/** A five-point star, centred, for the sign. */
function starPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}

const f1 = (n: number) => n.toFixed(1)

/** A plank: a paper face with an ink border, and its iso top and right edges in wood. */
function Plank({ x, y, w, h, className }: { x: number; y: number; w: number; h: number; className: string }) {
  const dx = SIGN.depth * 0.866
  const dy = SIGN.depth * 0.5
  const r = x + w
  return (
    <>
      <polygon points={`${f1(x)},${f1(y)} ${f1(r)},${f1(y)} ${f1(r + dx)},${f1(y - dy)} ${f1(x + dx)},${f1(y - dy)}`} className="town-plank-top" />
      <polygon points={`${f1(r)},${f1(y)} ${f1(r + dx)},${f1(y - dy)} ${f1(r + dx)},${f1(y + h - dy)} ${f1(r)},${f1(y + h)}`} className="town-plank-side" />
      <rect x={f1(x)} y={f1(y)} width={f1(w)} height={h} rx={4} className={className} />
    </>
  )
}

/** Two ropes from the crossbar down to a plank. */
function Ropes({ cx, from, to, spread }: { cx: number; from: number; to: number; spread: number }) {
  return (
    <>
      {[-1, 1].map((s) => (
        <line key={s} x1={f1(cx + s * spread)} y1={f1(from)} x2={f1(cx + s * spread)} y2={f1(to)} className="town-sign-rope" />
      ))}
    </>
  )
}

/**
 * The signboard: a crossbar on two wooden posts standing on the ground beside the place, with one plank hanging
 * from it: the name and the stars earned, or the name and "Coming soon" (dashed) on a locked place. Only the
 * hanging plank is [data-sign], so it swings from the top of the posts while the posts stay put.
 */
function Signboard({ view, shape }: { view: StructureView; shape: StructureShape }) {
  const locked = view.status === 'coming-soon'
  const [gx, gy] = iso(shape.sign)
  const L = signLayout(view.name, locked, gx, gy, shape.post, strings.town.comingSoon)
  const half = SIGN.post / 2
  return (
    <g className="town-sign" aria-hidden="true">
      {L.postX.map((x, i) => (
        <g key={i} className="town-sign-post">
          <rect x={f1(x)} y={f1(L.barY - 3)} width={half} height={f1(gy - L.barY + 3)} className="town-post-left" />
          <rect x={f1(x + half)} y={f1(L.barY - 3)} width={half} height={f1(gy - L.barY + 3)} className="town-post-right" />
        </g>
      ))}
      <rect x={f1(L.postX[0] - 2)} y={f1(L.barY)} width={f1(L.postX[1] + SIGN.post + 2 - (L.postX[0] - 2))} height={SIGN.bar} className="town-sign-bar" />
      <g data-sign="">
        <Ropes cx={gx} from={L.barY + SIGN.bar} to={L.top} spread={L.w * 0.32} />
        <Plank x={L.x} y={L.top} w={L.w} h={L.h} className="town-sign-plaque" />
        <text x={gx} y={L.top + 19} textAnchor="middle" className="town-sign-name">
          {view.name}
        </text>
        {locked ? (
          <text x={gx} y={L.top + 37} textAnchor="middle" className="town-sign-line">
            {/* The space keeps the name and this line apart when read as text ("Pier Coming soon"), matching the label. */}
            {` ${strings.town.comingSoon}`}
          </text>
        ) : (
          [0, 1, 2].map((i) => (
            <polygon
              key={i}
              points={starPoints(gx + (i - 1) * SIGN.starGap, L.top + 31, SIGN.starR)}
              className={i < view.stars ? 'town-star town-star-earned' : 'town-star'}
              data-star={i < view.stars ? 'earned' : 'open'}
            />
          ))
        )}
      </g>
    </g>
  )
}

/**
 * The zinc-spark gleam: one bright band sweeping across a place the first time it is restored (the one use of
 * zinc spark in the scene, besides the bar's pips). The caller leaves it out under reduced motion.
 */
function Gleam({ shape, onDone }: { shape: StructureShape; onDone: () => void }) {
  const clip = useId()
  const b = outlineBounds(shape)
  const band = 34
  const slant = b.h * 0.45
  const x0 = b.x - band - slant
  const y1 = b.y + b.h
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  // Belt and braces: if animationend never comes (a hidden tab), the gleam still goes.
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), 1200)
    return () => window.clearTimeout(t)
  }, [])
  const style = { '--gleam-x': `${f1(b.w + band + 2 * slant)}px` } as CSSProperties
  return (
    <g className="town-gleam" data-gleam="" mask={`url(#${clip})`}>
      {/* Only the steel shines: white over the steel faces, black over anything drawn in front of them. */}
      <mask id={clip} maskUnits="userSpaceOnUse" x={f1(b.x - 4)} y={f1(b.y - 4)} width={f1(b.w + 8)} height={f1(b.h + 8)}>
        {shape.steel.map((p, i) => (
          <polygon key={i} points={p} fill="#fff" />
        ))}
        {shape.front?.map((p, i) => (
          <polygon key={`f${i}`} points={p} fill="#000" />
        ))}
      </mask>
      <polygon
        className="town-gleam-band"
        style={style}
        points={`${f1(x0 + slant)},${f1(b.y)} ${f1(x0 + slant + band)},${f1(b.y)} ${f1(x0 + band)},${f1(y1)} ${f1(x0)},${f1(y1)}`}
        onAnimationEnd={() => done.current()}
      />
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
  gleam = false,
  onGleamDone,
}: {
  view: StructureView
  onComingSoon: (view: StructureView) => void
  onFocusPlace: (worldCenter: { x: number; y: number }) => void
  /** Sweep the zinc gleam across it once (just restored; never under reduced motion). */
  gleam?: boolean
  onGleamDone?: () => void
}): JSX.Element {
  const { structure, level } = view
  const { Art, shape } = ART[structure.id]
  // Space acts on keyup only if it went down here (as on a real button).
  const spaceDown = useRef(false)
  const at = tileToWorld(structure.tile.x, structure.tile.y)
  // The structure's world centre: the middle of its outline.
  const ob = outlineBounds(shape)
  const centre = { x: at.x + ob.x + ob.w / 2, y: at.y + ob.y + ob.h / 2 }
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
        <Art level={level} protected={view.challengeCompleted} />
        {gleam && <Gleam shape={shape} onDone={onGleamDone ?? noop} />}
        <Signboard view={view} shape={shape} />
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
