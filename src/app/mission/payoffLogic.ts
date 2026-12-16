// Pure helpers for the payoff screens.
export const RESTORE_MS = 1200

/** The hull's rust level t ms into the restore: from the outcome's level to 0, easing out. */
export function restoreLevel(from: number, elapsedMs: number): number {
  const t = Math.min(1, Math.max(0, elapsedMs / RESTORE_MS))
  if (t >= 1) return 0
  return from * (1 - t) ** 3
}

export interface StarReason {
  key: 'solved' | 'budget' | 'explained'
  earned: boolean
}

/** The three star conditions, in order, each marked earned or not (design §7). */
export function starReasons(s: { survives: boolean; withinBudget: boolean; explainedFirstTry: boolean }): StarReason[] {
  return [
    { key: 'solved', earned: s.survives },
    { key: 'budget', earned: s.survives && s.withinBudget },
    { key: 'explained', earned: s.survives && s.explainedFirstTry },
  ]
}
