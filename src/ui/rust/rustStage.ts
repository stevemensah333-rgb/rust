// Which rust shapes show at a corrosion level (design §9). The masks come from
// scripts/generate-rust-masks.mjs; nothing is generated at run time.

export type RustShape =
  | { kind: 'patch' | 'flake' | 'hole'; threshold: number; d: string }
  | { kind: 'pit'; threshold: number; cx: number; cy: number; r: number }

export interface RustMask {
  seed: number
  width: number
  height: number
  shapes: RustShape[]
}

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.min(1, Math.max(0, n)))

/** Shapes showing at this level, 0 (clean) to 1 (failed). A shape shows once level ≥ its threshold. */
export function visibleShapes(mask: RustMask, level: number): RustShape[] {
  const l = clamp01(level)
  if (l === 0) return []
  return mask.shapes.filter((s) => s.threshold <= l)
}

/** Which rust-ramp step (1–4) a patch has reached: it darkens as it ages past its threshold. */
export function patchShade(level: number, threshold: number): 1 | 2 | 3 | 4 {
  const age = clamp01(level) - threshold
  if (age < 0.15) return 1
  if (age < 0.35) return 2
  if (age < 0.6) return 3
  return 4
}

/**
 * What a plate looks like at a level, as a short key: which shapes show and how dark each patch is. Two levels
 * with the same key draw exactly the same plate, so a drawing can skip re-rendering between them.
 */
export function stageKey(mask: RustMask, level: number): string {
  const shown = visibleShapes(mask, level)
  let shades = ''
  for (const s of shown) if (s.kind === 'patch') shades += patchShade(level, s.threshold)
  return `${shown.length}:${shades}`
}
