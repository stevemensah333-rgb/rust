// Small life in the town (design §5): brightly painted fishing canoes, a few
// walkers, gulls and waves along the shore, kept sparse so the structures read
// clearly. Canoes are painted in paint violet (the one paint tone) with harbour
// blue, paper and ink: painted wood, never rust colours (orange only ever means
// damage) and never cyan or teal (zinc spark only means protection, §9).
// Canoes and gulls are play, not navigation: a tap on a canoe rocks it twice,
// sloshes, and scatters the gulls (they arc away and drift back). They have no
// outline, take no focus and are hidden from screen readers; a drag that starts
// on a canoe still pans the town (the viewport's drag guard eats the click).
// Motion is CSS keyframes on transform and opacity only; under reduced motion
// (the media query or the hook) nothing moves, though a tap still sounds.
// Sizes and timings are drawing values (Game values), never science.
import { memo, useCallback, useRef, useState } from 'react'
import type { AnimationEvent, CSSProperties, JSX } from 'react'
import { sound } from '../../audio/sound'
import { characters } from '../../content/characters'
import { town } from '../../content/town'
import type { TownSpec } from '../../content/types'
import { tileToWorld } from './project'
import './town.css'

/** Game value: how high the gulls fly above the water, in px. */
const GULL_LIFT = 120

/** Clothes for the walkers, from the palette. */
const CLOTHES = ['var(--harbour-left)', 'var(--paper)', 'var(--sand-right)', 'var(--steel-right)'] as const

const at = (p: { x: number; y: number }, lift = 0) => {
  const w = tileToWorld(p.x, p.y, lift)
  return `translate(${w.x.toFixed(1)} ${w.y.toFixed(1)})`
}

/** Spread the start of each loop, so nothing moves in step. */
const delay = (i: number, period: number): CSSProperties => ({ animationDelay: `${(-(i * 0.37) % 1) * period}s` })

/** Each canoe's paint: its hull, the band along it and the bow pattern, from paint violet, harbour blue, paper and ink. */
const CANOE_PAINT = [
  { hull: 'var(--paint-violet-left)', top: 'var(--paint-violet-top)', band: 'var(--harbour-left)', bow: 'var(--paper)' },
  { hull: 'var(--harbour-left)', top: 'var(--harbour-top)', band: 'var(--paint-violet-left)', bow: 'var(--paper)' },
  { hull: 'var(--paper)', top: 'var(--spray)', band: 'var(--paint-violet-left)', bow: 'var(--harbour-left)' },
] as const

function Canoe({ i, beached, rocking, onRocked }: { i: number; beached: boolean; rocking: boolean; onRocked: (i: number) => void }) {
  const p = CANOE_PAINT[i % CANOE_PAINT.length]!
  return (
    // A canoe afloat bobs on its own; beached ones rest on the sand until tapped.
    <g className={beached ? 'town-canoe' : 'town-canoe town-canoe-bob'} style={delay(i, 7)}>
      <g
        className={rocking ? 'town-canoe-rock town-canoe-rocking' : 'town-canoe-rock'}
        onAnimationEnd={(e: AnimationEvent) => {
          if (e.animationName === 'town-rock') onRocked(i)
        }}
      >
        {/* A generous, invisible hit area: a canoe is small and a tap should land. */}
        <ellipse className="town-canoe-hit" cx="0" cy="0" rx={beached ? 56 : 44} ry={beached ? 30 : 24} fill="transparent" />
        {beached && <ellipse cx="4" cy="6" rx="46" ry="12" transform="rotate(30)" fill="var(--sand-left)" opacity={0.6} />}
        {/* Along the iso x axis, 30 degrees down to the right. */}
        <g transform={`rotate(30) scale(${beached ? CANOE_BEACHED : CANOE_AFLOAT})`}>
          <polygon points="-24,-6 24,-6 28,-3 -28,-3" fill="var(--sand-top)" />
          <polygon points="-30,-3 30,-3 23,5 -23,5" fill={p.hull} />
          <polygon points="-29,-3 29,-3 28,-1.5 -28,-1.5" fill={p.top} />
          {/* Bold stripes along the side: paper, a painted band, ink. */}
          <polygon points="-28,-1 28,-1 27,0.6 -27,0.6" fill="var(--paper)" />
          <polygon points="-27,0.6 27,0.6 25.6,2.6 -25.6,2.6" fill={p.band} />
          <polygon points="-25.6,2.6 25.6,2.6 24.8,3.6 -24.8,3.6" fill="var(--ink)" />
          {/* A painted pattern mid-hull: paper diamonds on the band. */}
          {[-8, 0, 8].map((x) => (
            <polygon key={x} points={`${x - 2.5},1.6 ${x},0.4 ${x + 2.5},1.6 ${x},2.8`} fill="var(--paper)" />
          ))}
          {/* Painted bows: ink tips with a chevron and a paper band. */}
          <polygon points="30,-3 23,5 19,5 25,-3" fill="var(--ink)" />
          <polygon points="-30,-3 -23,5 -19,5 -25,-3" fill="var(--ink)" />
          <polygon points="21,-3 24,1 21,5 19.5,5 22,1 19,-3" fill={p.bow} />
          <polygon points="-21,-3 -24,1 -21,5 -19.5,5 -22,1 -19,-3" fill={p.bow} />
          <rect x="13" y="-3" width="2.5" height="8" fill="var(--paper)" />
          <rect x="-15.5" y="-3" width="2.5" height="8" fill="var(--paper)" />
          <line x1="-30" y1="-3" x2="30" y2="-3" stroke="var(--ink)" strokeWidth="1.5" />
        </g>
      </g>
    </g>
  )
}

function Walker({ i }: { i: number }) {
  const skin = characters[i % characters.length]?.skin ?? 'var(--ink)'
  return (
    <g className="town-walker" style={delay(i, 11)}>
      <ellipse cx="0" cy="0" rx="5" ry="2" fill="var(--ink)" opacity="0.2" />
      <rect x="-3" y="-13" width="6" height="12" rx="2" fill={CLOTHES[i % CLOTHES.length]} />
      <circle cx="0" cy="-16" r="3" fill={skin} />
    </g>
  )
}

function Gull({ i, scattering, onLanded }: { i: number; scattering: boolean; onLanded: () => void }) {
  return (
    <g className="town-gull" style={delay(i, 16)}>
      <g
        className={scattering ? `town-gull-flight town-gull-scatter town-gull-scatter-${i % 2 ? 'right' : 'left'}` : 'town-gull-flight'}
        onAnimationEnd={(e: AnimationEvent) => {
          if (e.animationName.startsWith('town-scatter')) onLanded()
        }}
      >
        <path className="town-gull-wings" style={delay(i, 1.2)} d="M-9,0 Q-4.5,-6 0,0 Q4.5,-6 9,0" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </g>
  )
}

/** A crest line drifting along the shore and fading in and out. */
function Wave({ i }: { i: number }) {
  return (
    <g className="town-wave" style={delay(i, 6)}>
      <path d="M-26,0 Q-19.5,-4 -13,0 Q-6.5,-4 0,0 Q6.5,-4 13,0 Q19.5,-4 26,0" fill="none" stroke="var(--paper)" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  )
}

/** Game values: canoe drawing scale (length, depth), afloat and pulled up on the sand; deep sides let the paint read. */
const CANOE_AFLOAT = '1.35 2'
const CANOE_BEACHED = '1.8 3'

/** Game value: a tap on a canoe sounds the gulls this long after the slosh, in ms. */
const GULL_DELAY_MS = 160

/** How long one rock lasts (two 0.7 s swings, town.css): a canoe takes no new tap until then, moving or still. */
const ROCK_MS = 1400

function AmbientLayer({ counts, reducedMotion }: { counts: TownSpec['ambient']; reducedMotion: boolean }): JSX.Element {
  const spots = town.ambientTiles
  const [rocking, setRocking] = useState<ReadonlySet<number>>(() => new Set())
  const [scatter, setScatter] = useState(false)
  const onRocked = useCallback((i: number) => {
    setRocking((r) => {
      const next = new Set(r)
      next.delete(i)
      return next
    })
  }, [])
  const onLanded = useCallback(() => setScatter(false), [])
  // When each canoe last took a tap. Under reduced motion nothing rocks, so this is what stops fast taps
  // piling up sounds there, at the same pace as a rock.
  const lastTap = useRef(new Map<number, number>())
  const tapCanoe = (i: number) => {
    // A canoe already rocking ignores more taps, so fast taps don't pile up sounds.
    if (rocking.has(i)) return
    const now = performance.now()
    if (reducedMotion && now - (lastTap.current.get(i) ?? -Infinity) < ROCK_MS) return
    lastTap.current.set(i, now)
    sound.play('canoe')
    window.setTimeout(() => sound.play('gulls'), GULL_DELAY_MS)
    if (reducedMotion) return
    setRocking((r) => new Set(r).add(i))
    setScatter(true)
  }
  return (
    <g className={reducedMotion ? 'town-ambient town-ambient-still' : 'town-ambient'} aria-hidden="true" pointerEvents="none">
      {spots.waves.map((p, i) => (
        <g key={`wave${i}`} transform={at(p)} data-ambient="wave">
          <Wave i={i} />
        </g>
      ))}
      {spots.canoes.slice(0, counts.canoes).map((p, i) => (
        <g key={`canoe${i}`} transform={at(p)} data-ambient="canoe" data-rocking={rocking.has(i) ? '' : undefined} onClick={() => tapCanoe(i)}>
          <Canoe i={i} beached={p.beached === true} rocking={rocking.has(i)} onRocked={onRocked} />
        </g>
      ))}
      {spots.walkers.slice(0, counts.walkers).map((p, i) => (
        <g key={`walker${i}`} transform={at(p)} data-ambient="walker">
          <Walker i={i} />
        </g>
      ))}
      {spots.gulls.slice(0, counts.gulls).map((p, i) => (
        <g key={`gull${i}`} transform={at(p, GULL_LIFT)} data-ambient="gull" data-scatter={scatter ? '' : undefined}>
          {/* Only the first gull ends the scatter, so they all land together. */}
          <Gull i={i} scattering={scatter} onLanded={i === 0 ? onLanded : noop} />
        </g>
      ))}
    </g>
  )
}

const noop = () => {}

export const Ambient = memo(AmbientLayer)
