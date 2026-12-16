// Small life in the town (design §5): fishing canoes with painted bows, a few
// walkers, gulls and waves, kept sparse so the structures read clearly.
// Nothing here can be touched, so nothing has a chunky outline, and it is all
// hidden from screen readers. Canoes are painted in harbour blue, paper and
// ink, never rust colours (orange only ever means damage, §9).
// Motion is CSS keyframes on transform and opacity only; under reduced motion
// (the media query or the hook) nothing moves. Sizes and timings are drawing
// values (Game values), never science.
import { memo } from 'react'
import type { CSSProperties, JSX } from 'react'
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

function Canoe({ i }: { i: number }) {
  return (
    <g className="town-canoe" style={delay(i, 7)}>
      {/* Along the iso x axis, 30 degrees down to the right. */}
      <g transform="rotate(30)">
        <polygon points="-24,-6 24,-6 28,-3 -28,-3" fill="var(--sand-top)" />
        <polygon points="-30,-3 30,-3 23,5 -23,5" fill="var(--harbour-left)" />
        <polygon points="-27,0 27,0 25,2 -25,2" fill="var(--paper)" />
        {/* Painted bows: ink tips with paper bands. */}
        <polygon points="30,-3 23,5 21,5 26,-3" fill="var(--ink)" />
        <polygon points="-30,-3 -23,5 -21,5 -26,-3" fill="var(--ink)" />
        <rect x="16" y="-3" width="3" height="7" fill="var(--paper)" />
        <rect x="-19" y="-3" width="3" height="7" fill="var(--paper)" />
        <line x1="-30" y1="-3" x2="30" y2="-3" stroke="var(--ink)" strokeWidth="1.5" />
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

function Gull({ i }: { i: number }) {
  return (
    <g className="town-gull" style={delay(i, 16)}>
      <path className="town-gull-wings" style={delay(i, 1.2)} d="M-8,0 Q-4,-5 0,0 Q4,-5 8,0" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}

function Wave({ i }: { i: number }) {
  return (
    <g className="town-wave" style={delay(i, 5)}>
      <path d="M-12,0 Q-6,-4 0,0 Q6,-4 12,0" fill="none" stroke="var(--paper)" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  )
}

function AmbientLayer({ counts, reducedMotion }: { counts: TownSpec['ambient']; reducedMotion: boolean }): JSX.Element {
  const spots = town.ambientTiles
  return (
    <g className={reducedMotion ? 'town-ambient town-ambient-still' : 'town-ambient'} aria-hidden="true" pointerEvents="none">
      {spots.waves.map((p, i) => (
        <g key={`wave${i}`} transform={at(p)} data-ambient="wave">
          <Wave i={i} />
        </g>
      ))}
      {spots.canoes.slice(0, counts.canoes).map((p, i) => (
        <g key={`canoe${i}`} transform={at(p)} data-ambient="canoe">
          <Canoe i={i} />
        </g>
      ))}
      {spots.walkers.slice(0, counts.walkers).map((p, i) => (
        <g key={`walker${i}`} transform={at(p)} data-ambient="walker">
          <Walker i={i} />
        </g>
      ))}
      {spots.gulls.slice(0, counts.gulls).map((p, i) => (
        <g key={`gull${i}`} transform={at(p, GULL_LIFT)} data-ambient="gull">
          <Gull i={i} />
        </g>
      ))}
    </g>
  )
}

export const Ambient = memo(AmbientLayer)
