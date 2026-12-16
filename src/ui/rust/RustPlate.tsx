// A steel plate at a corrosion level 0..1 (design §9). Rust is drawn from the
// pre-generated masks: patches spread and darken through the ramp, then pits,
// flakes and holes appear, so rust never depends on colour alone.
import { useId } from 'react'
import { type RustMask, patchShade, visibleShapes } from './rustStage'

interface Props {
  mask: RustMask
  level: number
  title: string
  width?: number
  /** Draw only the rust, not the steel plate under it, so it can sit on another metal. */
  bare?: boolean
  /** Stretch the plate to this height (it then ignores the mask's own proportions), so it can fill a face. */
  height?: number
}

export function RustPlate({ mask, level, title, width = 240, bare = false, height }: Props) {
  const clip = useId()
  const shapes = visibleShapes(mask, level)
  return (
    <svg viewBox={`0 0 ${mask.width} ${mask.height}`} width={width} height={height} preserveAspectRatio={height === undefined ? undefined : 'none'} {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })} className="rust-plate">
      <defs>
        <clipPath id={clip}>
          <rect width={mask.width} height={mask.height} rx="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {!bare && <rect width={mask.width} height={mask.height} fill="var(--steel-top)" />}
        {/* A light band from the upper left: the plate is clean, galvanized-grey metal. */}
        {!bare && (
          <rect width={mask.width} height={mask.height} fill="var(--steel-left)" opacity="0.35" transform="skewX(-35) translate(170 0)" />
        )}
        {shapes.map((s, i) => {
          if (s.kind === 'patch') return <path key={i} d={s.d} fill={`var(--rust-${patchShade(level, s.threshold)})`} opacity="0.92" />
          return null
        })}
        {shapes.map((s, i) => {
          switch (s.kind) {
            case 'pit':
              return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="var(--rust-4)" />
            case 'flake':
              return <path key={i} d={s.d} fill="var(--rust-1)" stroke="var(--rust-4)" strokeWidth="1.5" />
            case 'hole':
              return <path key={i} d={s.d} fill="var(--ink)" stroke="var(--rust-4)" strokeWidth="3" />
            default:
              return null
          }
        })}
      </g>
      {!bare && <rect width={mask.width} height={mask.height} rx="14" fill="none" stroke="var(--steel-right)" strokeWidth="3" />}
    </svg>
  )
}
