// An isometric block drawn in code (design §5, §9): one sun from the upper
// left, three tones (lit top, mid left face, dark right face), slightly
// rounded top edges. Only interactive blocks get the chunky outline.
import type { CSSProperties } from 'react'

export interface IsoTones {
  top: string
  left: string
  right: string
}

interface Props {
  /** Width along x, depth along y, height along z, in px before projection. */
  w: number
  d: number
  h: number
  tones: IsoTones
  outlined?: boolean
  title: string
  style?: CSSProperties
}

const COS = Math.cos(Math.PI / 6)
const SIN = Math.sin(Math.PI / 6)

export function IsoBlock({ w, d, h, tones, outlined = false, title, style }: Props) {
  const p = (x: number, y: number, z: number) => [(x - y) * COS, (x + y) * SIN - z] as const
  const pts = (...ps: (readonly [number, number])[]) => ps.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  const top = pts(p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h))
  const left = pts(p(0, d, h), p(w, d, h), p(w, d, 0), p(0, d, 0))
  const right = pts(p(w, 0, h), p(w, d, h), p(w, d, 0), p(w, 0, 0))

  const pad = outlined ? 6 : 3
  const minX = -d * COS - pad
  const minY = -h - pad
  const width = (w + d) * COS + pad * 2
  const height = (w + d) * SIN + h + pad * 2
  const edge = outlined ? 'var(--ink)' : 'none'

  return (
    <svg viewBox={`${minX} ${minY} ${width} ${height}`} width={width} height={height} role="img" aria-label={title} style={style}>
      <g strokeLinejoin="round" strokeWidth={outlined ? 3 : 0} stroke={edge}>
        <polygon points={left} fill={tones.left} />
        <polygon points={right} fill={tones.right} />
        {/* The top is drawn last, with a soft stroke in its own tone, so its edges read as slightly rounded. */}
        <polygon points={top} fill={tones.top} stroke={outlined ? edge : tones.top} strokeWidth={outlined ? 3 : 4} />
      </g>
    </svg>
  )
}
