// The town's look (V3.2 Task 8): the shape of the state and the default
// town, kept apart from src/town/restoration.ts (which reads the labs'
// completion rules) so the map and the hub can use them without loading
// that on the first screen. Never stored.

/** The pier's predefined looks. */
export type PierLook = 'corroded' | 'painted' | 'galvanised' | 'anode' | 'powered'

export interface TownVisualState {
  pier: PierLook
  /**
   * Only for records saved before the "keep the winning plan" ruling
   * (24 Dec 2026): the pier decision is done, but its saved pair is a later
   * check that does not fit, so which plan completed it is not known. The
   * pier stays rusty and the panel says how to show a plan again.
   */
  pierPlanUnknown: boolean
  shipyardAnode: boolean
  workshopSamples: boolean
  marketCoatingStall: boolean
}

/** The town with no evidence: the look the landing page and new learners see. */
export const DEFAULT_TOWN_VISUAL: TownVisualState = Object.freeze({
  pier: 'corroded',
  pierPlanUnknown: false,
  shipyardAnode: false,
  workshopSamples: false,
  marketCoatingStall: false,
})

/**
 * A short stable key of what the 3D town draws, so it rebuilds only when the
 * drawing changes. `pierPlanUnknown` changes words only, not meshes.
 */
export function townVisualKey(v: TownVisualState): string {
  return [v.pier, v.shipyardAnode ? 1 : 0, v.workshopSamples ? 1 : 0, v.marketCoatingStall ? 1 : 0].join('|')
}
