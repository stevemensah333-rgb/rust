// The shared bench renderer contract (V3.1 A07). Every official lab draws its
// apparatus through one typed interface: the renderer reads the canonical
// session state and changes it only by dispatching domain actions through the
// reducer. It holds no scientific state of its own, so what the bench shows
// is always what the session recorded.
//
// Plain TypeScript, no React import: the component registry lives in
// benchRegistry.tsx; this file holds the props shape and the data the frame
// needs to lay out the stage around a renderer.
import type { ExperimentDefinition } from '../../content/types'
import type { ExperimentAction, ExperimentSessionState } from '../../sim/experiment'

/** 'interactive' renderers may animate and take pointer input; 'static' draws
 *  the same recorded state flat (2D tier, no WebGL, reduced quality). */
export type BenchPresentation = 'interactive' | 'static'

export interface BenchRendererProps {
  def: ExperimentDefinition
  state: ExperimentSessionState
  /** Applies one domain action; returns false when the reducer refused it. */
  dispatch: (action: ExperimentAction) => boolean
  presentation: BenchPresentation
}

/**
 * Variables a renderer sets directly on its apparatus (tap a vessel, place a
 * sample). The set-up panel leaves these out so the same choice is never
 * offered twice. Every listed id must exist in that experiment's definition
 * (checked in benchContract.test.ts).
 */
export const BENCH_OWNED_VARIABLES: Readonly<Record<string, readonly string[]>> = {
  'corrosion-exposure': ['medium'],
  'mr-copper-miss-sulfate': ['specimenMetal'],
  // A08: the strip rack, clip control and lead swap sit with the fruit cell.
  'fruit-juice-objective': ['sampleStrip', 'clipsAttached', 'leadOrientation'],
  'poly-coat': ['sample', 'environment'],
  'silver-pennies': ['circuitMode'],
  'quick-silver': ['arrangement'],
}

/** True when the set-up panel should offer this variable as a form control. */
export function setupPanelOffers(experimentId: string, varId: string): boolean {
  return !(BENCH_OWNED_VARIABLES[experimentId] ?? []).includes(varId)
}

/**
 * Labs whose readings never depend on simulated time. Their set-up offers no
 * time steppers and the frame shows no simulated clock, so a learner is not
 * asked to set something that changes nothing. Exp3: the guide's fruit-cell
 * readings are the same however long the meter is attached.
 */
export const TIME_FREE_EXPERIMENTS: ReadonlySet<string> = new Set(['fruit-juice-objective'])

/**
 * Labs that set simulated time on their own bench (Exp5 soak presets, Exp6
 * powered-run presets) or through look checkpoints (Exp1), so the generic
 * set-up steppers are not offered.
 */
const BENCH_OWNED_TIME: ReadonlySet<string> = new Set(['quick-silver', 'silver-pennies'])

/** True when the set-up panel should show the generic simulated-time steppers. */
export function setupOffersSimulatedTime(def: Pick<ExperimentDefinition, 'experimentId' | 'looks'>): boolean {
  return !def.looks && !BENCH_OWNED_TIME.has(def.experimentId) && !TIME_FREE_EXPERIMENTS.has(def.experimentId)
}

/**
 * May a bench show explanation content (mechanism diagrams, layer notes,
 * reference orders)? Only from the Explain stage on. A session that has
 * answered the explanation but still needs more conditions returns to
 * observe, so a finished explanation counts too.
 */
export function explanationShown(state: Pick<ExperimentSessionState, 'phase' | 'explainDone'>): boolean {
  return state.explainDone || state.phase === 'explain' || state.phase === 'complete'
}
