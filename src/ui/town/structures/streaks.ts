// Rust streaks (design §9): rust-coloured run-off that weeps down a rusting
// steel face from its pits and runs off the bottom edge onto whatever is
// below (concrete, sand, the deck). Drawn in face px, where v points down the
// face, so a streak always runs downhill. Seeded, so it never changes between
// renders. All sizes and thresholds are drawing values (Game values).

/** Game value: the longest run below the face's bottom edge, in px. */
export const STREAK_RUN_MAX = 26

/** Game value: one streak per this many px of face width. */
const SPACING = 24

/** Game values: streaks start to show between these corrosion levels. */
const FIRST = 0.45
const LAST = 0.88

/** Game value: how far past its threshold a streak's run takes to reach full length. */
const GROW = 0.25

export interface StreakSpot {
  /** Across the face, px. */
  x: number
  /** Where it starts down the face, px. */
  y0: number
  /** Width at the top, px. */
  w: number
  /** The longest run below the face, px. */
  run: number
  /** The corrosion level it appears at. */
  threshold: number
  /** The face's height, px. */
  h: number
}

export interface Streak {
  x: number
  y0: number
  /** Where it ends, px down the face (past the face's height when it runs off). */
  end: number
  w: number
}

/** Where a face's streaks can appear. Anchors (e.g. railing posts) fix the x positions. */
export function streakSpots(w: number, h: number, seed: number, anchors?: readonly number[]): StreakSpot[] {
  let s = Math.max(1, Math.floor(seed * 7919 + 17)) % 2147483647
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
  const n = Math.max(1, Math.round(w / SPACING))
  const xs = anchors ?? Array.from({ length: n }, (_, i) => ((i + 0.2 + rand() * 0.6) * w) / n)
  return xs.map((x) => ({
    x,
    y0: h * (0.15 + rand() * 0.5),
    w: 2.5 + rand() * 2.5,
    run: STREAK_RUN_MAX * (0.45 + rand() * 0.55),
    threshold: FIRST + rand() * (LAST - FIRST),
    h,
  }))
}

/** The streaks showing at a corrosion level, 0 (clean) to 1 (failed). */
export function visibleStreaks(spots: readonly StreakSpot[], level: number): Streak[] {
  if (!Number.isFinite(level) || level <= 0) return []
  return spots
    .filter((p) => p.threshold <= level)
    .map((p) => {
      const grown = Math.min(1, (level - p.threshold) / GROW)
      return { x: p.x, y0: p.y0, w: p.w, end: p.h + Math.max(2, p.run * grown) }
    })
}

/** A tapering, slightly wavering streak, as an SVG path in face px. */
export function streakPath({ x, y0, end, w }: Streak): string {
  const f = (n: number) => n.toFixed(1)
  const mid = (y0 + end) / 2
  return (
    `M${f(x - w / 2)} ${f(y0)} L${f(x + w / 2)} ${f(y0)} ` +
    `Q${f(x + w * 0.55)} ${f(mid)} ${f(x + w * 0.12)} ${f(end)} ` +
    `L${f(x - w * 0.12)} ${f(end)} Q${f(x - w * 0.35)} ${f(mid)} ${f(x - w / 2)} ${f(y0)} Z`
  )
}
