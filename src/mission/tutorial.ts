// The tutorial's three steps, worked out from what is on the bench. Pure TypeScript, no React or DOM.
import type { BenchState } from './bench'

export type TutorialStep = 'place' | 'clip' | 'dial' | 'done'

const ORDER: readonly TutorialStep[] = ['place', 'clip', 'dial', 'done']

/** Which step the bench has reached on its own: steel in a slot, then a clip on that slot, then the dial turned. */
export function tutorialStep(bench: BenchState, dialTurned: boolean): TutorialStep {
  const steel = bench.slots.findIndex((m) => m === 'Fe')
  if (steel < 0) return 'place'
  if (!bench.clips[steel]) return 'clip'
  return dialTurned ? 'done' : 'dial'
}

/** The further of two steps, so taking the steel out again never sends the coach backwards. */
export function furthest(a: TutorialStep, b: TutorialStep): TutorialStep {
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b
}
