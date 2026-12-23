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
// Old town routes (the retired pre-cKit shipyard mission and its neighbours)
// are listed separately only so old links land somewhere sensible; they hold
// no records and are never official investigations.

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
  /**
   * A short contextual question shown once, before the first trial (V3.1
   * game-first briefing). It sets the scene only: no expected result, no
   * correct combination and no real-world measurement.
   */
  briefing?: string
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
  {
    experimentId: 'corrosion-exposure',
    number: 1,
    locationId: 'harbour',
    contextTitle: 'The Rusting Pier',
    briefing:
      'The steel fittings on the harbour pier are turning orange, but not all at the same speed. Does the liquid around steel change how it corrodes? Set up four containers of steel wool and look closely.',
  },
  {
    experimentId: 'mr-copper-miss-sulfate',
    number: 2,
    locationId: 'materials-workshop',
    briefing:
      'Engineer Ama has a jar of a mystery blue solution in the materials workshop. Six metals, six samples of the same liquid. Watch each one closely: which metals change, and how can you tell?',
  },
  {
    experimentId: 'fruit-juice-objective',
    number: 3,
    locationId: 'shipyard',
    briefing:
      'Boat builders at the shipyard bolt blocks of a different metal onto steel hulls. Why would two metals matter? Start small: two metal strips in fruit juice, joined by a meter. What happens when two different metals share one liquid?',
  },
  {
    experimentId: 'poly-coat',
    number: 4,
    locationId: 'market',
    briefing:
      'Drinks at the market come in aluminium cans. Some hold fizzy cola, some hold juice. How does a thin can survive what is inside it? Test can samples in different liquids and see what changes.',
  },
  {
    experimentId: 'quick-silver',
    number: 5,
    locationId: 'restoration-studio',
    briefing:
      'An old silver spoon at the restoration studio has gone dark with tarnish. Scrubbing would wear the silver away. Could another metal help instead? Set up the spoon and some aluminium, predict, then look closely.',
  },
  {
    experimentId: 'silver-pennies',
    number: 6,
    locationId: 'plating-facility',
    briefing:
      'The plating facility gives worn parts a fresh metal surface using electricity. Can a battery change the surface of a copper penny? Wire up a penny and a zinc electrode, predict, then look closely.',
  },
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
 * Old town routes (#/mission/<id>, #/notebook/<id>) from before the cKit
 * labs. The shipyard mission was retired in the dev phase (V3.1); the others
 * were never built. Each goes to the town hub, selecting the official
 * investigation the structure illustrated, if any. Nothing transfers.
 */
export const retiredTownRoutes: Readonly<
  Record<'shipyard' | 'bridge' | 'pipeline' | 'pier' | 'market', { contextFor?: OfficialExperimentId }>
> = {
  shipyard: { contextFor: 'fruit-juice-objective' },
  bridge: {},
  pipeline: {},
  // The Rusting Pier is Exp1's contextual landmark.
  pier: { contextFor: 'corrosion-exposure' },
  market: { contextFor: 'poly-coat' },
}
