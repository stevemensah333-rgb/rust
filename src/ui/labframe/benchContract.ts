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
  'poly-coat': ['sample', 'environment'],
  'silver-pennies': ['circuitMode'],
  'quick-silver': ['arrangement'],
}

/** True when the set-up panel should offer this variable as a form control. */
export function setupPanelOffers(experimentId: string, varId: string): boolean {
  return !(BENCH_OWNED_VARIABLES[experimentId] ?? []).includes(varId)
}
