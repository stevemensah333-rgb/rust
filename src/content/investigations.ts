// The canonical investigation registry (V3.1 playbook C02; proposal §3.3).
//
// One entry per official cKit experiment, keyed by the stable experiment IDs
// that already exist in experiments.ts / experimentDefs.ts / lessonPlans.ts.
// This file adds only what those do not hold: the town location each
// investigation belongs to, and its contextual title where the proposal gives
// one. The lab, its assessment items and its lesson plan are referenced by
// experimentId, never copied (investigations.test.ts proves every reference).
//
// Every entry route — town, landing/catalogue, student hub, teacher preview,
// town challenge, a future teacher assignment or Field Scan recommendation —
// resolves through src/app/investigationRoute.ts to the same lab and the same
// saved attempt for the active learner scope. Location is context, never a
// separate mission, score or completion.
//
// Legacy town structures (the pre-V3 shipyard mission and its neighbours) are
// listed separately so their history stays reachable; they are not official
// investigations and their progress never counts as official completion.

export const OFFICIAL_EXPERIMENT_IDS = [
  'corrosion-exposure',
  'mr-copper-miss-sulfate',
  'fruit-juice-objective',
  'poly-coat',
  'quick-silver',
  'silver-pennies',
] as const

export type OfficialExperimentId = (typeof OFFICIAL_EXPERIMENT_IDS)[number]

export function isOfficialExperimentId(id: string): id is OfficialExperimentId {
  return (OFFICIAL_EXPERIMENT_IDS as readonly string[]).includes(id)
}

/** The six town locations of proposal §3.3, one per official investigation. */
export type InvestigationLocationId =
  | 'harbour'
  | 'materials-workshop'
  | 'shipyard'
  | 'market'
  | 'restoration-studio'
  | 'plating-facility'

export interface InvestigationLocation {
  id: InvestigationLocationId
  /** Display name, sentence case. */
  name: string
}

export interface Investigation {
  experimentId: OfficialExperimentId
  /** Official cKit experiment number (1–6). */
  number: number
  locationId: InvestigationLocationId
  /**
   * Contextual story title shown beside the official title. Only where the
   * proposal names one; the official title stays the identity.
   */
  contextTitle?: string
}

export const investigationLocations: readonly InvestigationLocation[] = [
  { id: 'harbour', name: 'Harbour waterfront' },
  { id: 'materials-workshop', name: 'Materials workshop' },
  { id: 'shipyard', name: 'Shipyard' },
  { id: 'market', name: 'Market' },
  { id: 'restoration-studio', name: 'Restoration studio' },
  { id: 'plating-facility', name: 'Plating facility' },
]

// Proposal §3.3 location table and §6 town links (V3.1, 22 December 2026).
export const investigations: readonly Investigation[] = [
  { experimentId: 'corrosion-exposure', number: 1, locationId: 'harbour', contextTitle: 'The Rusting Pier' },
  { experimentId: 'mr-copper-miss-sulfate', number: 2, locationId: 'materials-workshop' },
  { experimentId: 'fruit-juice-objective', number: 3, locationId: 'shipyard' },
  { experimentId: 'poly-coat', number: 4, locationId: 'market' },
  { experimentId: 'quick-silver', number: 5, locationId: 'restoration-studio' },
  { experimentId: 'silver-pennies', number: 6, locationId: 'plating-facility' },
]

export function investigationFor(experimentId: string): Investigation | undefined {
  return investigations.find((i) => i.experimentId === experimentId)
}

export function investigationAt(locationId: InvestigationLocationId): Investigation {
  // Total by construction: investigations.test.ts proves one entry per location.
  return investigations.find((i) => i.locationId === locationId)!
}

export function locationFor(locationId: InvestigationLocationId): InvestigationLocation {
  return investigationLocations.find((l) => l.id === locationId)!
}

/**
 * What each pre-V3 town structure is under V3.1. `legacy-mission` keeps an
 * old mission's records and route reachable as history; `scenery` is context
 * only. `contextFor` names the official investigation a structure can
 * illustrate; it never transfers progress in either direction.
 */
export type LegacyStructureRole = 'legacy-mission' | 'scenery'

export const legacyTownStructures: Readonly<
  Record<'shipyard' | 'bridge' | 'pipeline' | 'pier' | 'market', { role: LegacyStructureRole; contextFor?: OfficialExperimentId }>
> = {
  // The pre-V3 galvanic mission: history only, never Exp3 completion (C03).
  shipyard: { role: 'legacy-mission', contextFor: 'fruit-juice-objective' },
  bridge: { role: 'scenery' },
  pipeline: { role: 'scenery' },
  // The Rusting Pier is Exp1's contextual landmark, not a mission.
  pier: { role: 'scenery', contextFor: 'corrosion-exposure' },
  market: { role: 'scenery', contextFor: 'poly-coat' },
}
