// The town's optional application decisions (V3.2): the decision tables.
// Each table lists the plans and reasons a learner can pick, which plans the
// model accepts, which reasons justify each accepted plan, and the outcome
// shown for every pair. The shared grader is src/town/challenge.ts; the words
// are in strings.ts (`challenge` for the shipyard, `pierChallenge` for the pier).
//
// Qualitative only: no rates, sizes, costs or design lives appear anywhere.
// Sources: docs/science-sources.md (shipyard: Topics 1 and 4, "Town challenge
// (shipyard)"; pier: §7 Exp1 protect choice, Topics 3, 4, 4b and 5, "Town
// challenge (pier)"). The pier table needs educator review.

/** One decision: its plans, its reasons and how each pair is graded. */
export interface ChallengeDecisionTable<C extends string, J extends string, O extends string> {
  challengeId: string
  /** The plans, in display order. */
  choices: readonly C[]
  /** The reasons, in display order. */
  justifications: readonly J[]
  /**
   * Plans the model accepts: the reasons that justify each, and the outcome
   * shown when one of them is given. More than one plan may be accepted when
   * the sources support more than one (the pier).
   */
  accepted: Partial<Record<C, { reasons: readonly J[]; outcome: O }>>
  /** An accepted plan given with a reason that does not fit it. */
  wrongReasonOutcome: O
  /** The outcome for each plan the model does not accept, whatever the reason. */
  rejected: Partial<Record<C, O>>
}

// --- Shipyard (Exp3): protect Kojo's steel hull in seawater -----------------
// Zinc sits above steel in the seawater series, so zinc sharing the seawater
// and touching the steel corrodes in the steel's place; copper sits below
// steel, so joining more copper to steel makes the steel corrode faster;
// paint over existing rust does not remove it (science-sources Topics 1, 4).

export type ShipyardChoiceId = 'zinc-anode' | 'paint-over-rust' | 'copper-plate'
export type ShipyardJustificationId = 'zinc-more-reactive' | 'zinc-stronger' | 'seals-out-water'
export type ShipyardOutcomeKind = 'complete' | 'right-move-wrong-reason' | 'paint-over-rust' | 'copper-plate'

export const SHIPYARD_DECISION: ChallengeDecisionTable<ShipyardChoiceId, ShipyardJustificationId, ShipyardOutcomeKind> = {
  challengeId: 'shipyard-anode',
  choices: ['zinc-anode', 'paint-over-rust', 'copper-plate'],
  justifications: ['zinc-more-reactive', 'zinc-stronger', 'seals-out-water'],
  accepted: { 'zinc-anode': { reasons: ['zinc-more-reactive'], outcome: 'complete' } },
  wrongReasonOutcome: 'right-move-wrong-reason',
  rejected: { 'paint-over-rust': 'paint-over-rust', 'copper-plate': 'copper-plate' },
}

// --- Pier (Exp1): protect the Rusting Pier's steel legs in seawater ---------
// The legs are steel. Their lower part is always under the sea, a splash
// zone above it is wet and dry in turn, and the top is in salty air.
// - Paint or coat: a sound barrier keeps the electrolyte (and oxygen) off
//   the steel, so the ACME cell cannot work (Exp1 `exposure-protect-choice`,
//   science-sources §7). It works only while intact (Topic 5 barrier logic;
//   Topic 4b: DNV expects coatings to break down with age and gives a coat
//   applied without blast cleaning no credit; shipyard: paint over rust
//   does not remove it). Accepted with "keeps water off".
// - Galvanise: the zinc coat is a barrier, and at a scratch the zinc is the
//   anode and corrodes instead of the steel (Topic 5, AGA). The cKit Exp1
//   guide (question 14) frames galvanising as keeping the electrolyte off,
//   the AGA as sacrificial: both reasons are accepted. NEEDS EDUCATOR REVIEW.
// - Zinc anodes: zinc is more reactive than steel in seawater and corrodes
//   in its place where they touch and share the water (Topics 1 and 4, as
//   in the shipyard). It cannot protect the splash zone, because the steel
//   there is not always in the water (Topic 3, Michels & Powell). Accepted
//   with "zinc corrodes instead", and the outcome says what it leaves
//   unprotected. NEEDS EDUCATOR REVIEW.
// - Hose with seawater (distractor): adds electrolyte. In Exp1 the
//   salt-water wool changed earlier than plain water, and dissolved ions
//   strengthen the electrolyte (§7; Exp1 `protect-more-salt`).
// No plan is called best for every pier: each has a weak spot, and real
// structures often pair a coating with anodes (Topic 4b: DNV designs anodes
// for coated steel). NEEDS EDUCATOR REVIEW.

export type PierChoiceId = 'paint-coat' | 'galvanise' | 'zinc-anodes' | 'seawater-rinse'
export type PierJustificationId = 'keeps-water-off' | 'zinc-corrodes-instead' | 'harder-surface'
export type PierOutcomeKind = 'paint-coat' | 'galvanise' | 'zinc-anodes' | 'right-move-wrong-reason' | 'seawater-rinse'

export const PIER_DECISION: ChallengeDecisionTable<PierChoiceId, PierJustificationId, PierOutcomeKind> = {
  challengeId: 'pier-protection',
  choices: ['paint-coat', 'galvanise', 'zinc-anodes', 'seawater-rinse'],
  justifications: ['keeps-water-off', 'zinc-corrodes-instead', 'harder-surface'],
  accepted: {
    'paint-coat': { reasons: ['keeps-water-off'], outcome: 'paint-coat' },
    galvanise: { reasons: ['keeps-water-off', 'zinc-corrodes-instead'], outcome: 'galvanise' },
    'zinc-anodes': { reasons: ['zinc-corrodes-instead'], outcome: 'zinc-anodes' },
  },
  wrongReasonOutcome: 'right-move-wrong-reason',
  rejected: { 'seawater-rinse': 'seawater-rinse' },
}
