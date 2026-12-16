// A character bust drawn in code (design §7): flat geometric shapes, five
// expressions made by swapping eyebrows and mouth.
export type Expression = 'neutral' | 'happy' | 'worried' | 'surprised' | 'thinking'

interface Face {
  browL: string
  browR: string
  mouth: string
  /** Eye offset, so "thinking" can glance up. */
  look?: [number, number]
  mouthFill?: boolean
}

const FACES: Record<Expression, Face> = {
  neutral: { browL: 'M58 70 L74 70', browR: 'M86 70 L102 70', mouth: 'M70 104 L90 104' },
  happy: { browL: 'M58 70 Q66 64 74 68', browR: 'M86 68 Q94 64 102 70', mouth: 'M68 100 Q80 114 92 100' },
  worried: { browL: 'M58 70 L74 64', browR: 'M86 64 L102 70', mouth: 'M68 108 Q80 100 92 108' },
  surprised: { browL: 'M58 64 Q66 58 74 62', browR: 'M86 62 Q94 58 102 64', mouth: 'M80 98 a7 8 0 1 0 0.1 0', mouthFill: true },
  thinking: { browL: 'M58 66 Q66 60 74 64', browR: 'M86 70 L102 70', mouth: 'M74 105 L90 102', look: [3, -3] },
}

interface Props {
  expression: Expression
  /** Accessible name, e.g. "Mentor, happy". */
  title: string
  skin: string
  size?: number
}

export function Bust({ expression, title, skin, size = 150 }: Props) {
  const f = FACES[expression]
  const [lx, ly] = f.look ?? [0, 0]
  return (
    <svg viewBox="0 0 160 180" width={size} height={(size * 180) / 160} role="img" aria-label={title}>
      {/* Overalls and collar */}
      <path d="M20 180 Q22 132 80 128 Q138 132 140 180 Z" fill="var(--harbour)" />
      <path d="M62 130 L80 152 L98 130 Z" fill="var(--paper)" />
      {/* Neck and head */}
      <rect x="68" y="110" width="24" height="24" rx="6" fill={skin} />
      <ellipse cx="80" cy="84" rx="34" ry="38" fill={skin} />
      {/* Hard hat: a yellow site hat, lit from the upper left (dome in sand, brim and ridge in the shade tone) */}
      <path d="M44 64 Q46 30 80 28 Q114 30 116 64 Z" fill="var(--sand)" />
      <rect x="77" y="30" width="6" height="32" rx="3" fill="var(--sand-left)" />
      <rect x="36" y="60" width="88" height="9" rx="4.5" fill="var(--sand-right)" />
      {/* Eyes */}
      <circle cx={66 + lx} cy={84 + ly} r="4" fill="var(--ink)" />
      <circle cx={94 + lx} cy={84 + ly} r="4" fill="var(--ink)" />
      {/* Expression: eyebrows and mouth */}
      <g fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round">
        <path d={f.browL} />
        <path d={f.browR} />
        <path d={f.mouth} fill={f.mouthFill ? 'var(--ink)' : 'none'} />
      </g>
    </svg>
  )
}
