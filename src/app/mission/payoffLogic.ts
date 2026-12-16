// Pure helpers for the payoff screens.
export { RESTORE_MS, restoreLevel } from '../../ui/rust/restore'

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
