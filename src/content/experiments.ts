// The six official cKit experiments, as designed in the V2 proposal §6.
// Titles, questions and town links come from that specification. Every entry
// opens in the shared experiment lab (src/ui/labframe) over its pure domain
// session; `status` describes the specialist bench behind the entry. No
// legacy town mission is ever an official investigation's bench (V3.1 C02).
// `status` records build availability only; completion of a learner's attempt
// comes from the domain validator, never from this catalogue.

/**
 * - `lab-ready`: a complete lab with its specialist bench in the lab frame (Exp 1, Exp 2, Exp 4, Exp 6).
 * - `in-design`: a completable basic lab in the frame; its specialist bench is still to build.
 * - `planned`: fully designed in the proposal, built after the core three.
 * Ready words are earned: experiments.test pins the ready set to the implemented labs.
 */
export type ExperimentStatus = 'lab-ready' | 'in-design' | 'planned'

export interface Experiment {
  /** Official cKit experiment number (1–6). */
  number: number
  id: string
  title: string
  /** The investigation question, in plain words (proposal §6). */
  question: string
  /** Where in the coastal town this investigation belongs (proposal §6). */
  townLink: string
  /** One line: what the learner will do at the bench. */
  benchSummary: string
  status: ExperimentStatus
  /** Shown next to the status, so a preview never reads as playable. */
  statusLine: string
}

export const experiments: Experiment[] = [
  {
    number: 1,
    id: 'corrosion-exposure',
    title: 'Corrosion Exposure',
    question: 'What conditions affect the corrosion of iron or steel?',
    townLink: 'Harbour waterfront · The Rusting Pier and its steel fittings',
    benchSummary: 'Compare steel wool in water, salt water and two peroxide jars, then look again later.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 2,
    id: 'mr-copper-miss-sulfate',
    title: 'Mr. Copper and Miss Sulfate',
    question: 'Why do different metals react differently with copper ions?',
    townLink: 'Materials workshop · choosing one metal over another',
    benchSummary: 'Put six metals into blue copper sulfate and watch which ones change, and how fast.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 3,
    id: 'fruit-juice-objective',
    title: 'Fruit Juice Objective',
    question: 'How can two different metals and a liquid form a cell with a potential difference?',
    townLink: 'The shipyard · two metals, one juice and a meter',
    benchSummary: 'Pair each metal with copper, clip the leads to the meter and read the potential difference.',
    // V3.1 C02: the pre-V3 shipyard mission is no longer offered as this
    // investigation's bench. It stays reachable from the town as history and
    // its records never count as Exp3 (see src/content/investigations.ts).
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 4,
    id: 'poly-coat',
    title: 'Poly Coat',
    question: 'Why can a protective layer change how aluminium behaves, and why does the environment matter?',
    townLink: 'Market goods and workshop coatings',
    benchSummary: 'Test coated aluminium samples in six different environments and inspect the layer afterwards.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 5,
    id: 'quick-silver',
    title: 'Quick Silver',
    question: 'Can an electrochemical reaction reverse the dark tarnish on silver?',
    townLink: 'Restoration studio · restoring tarnished silver',
    benchSummary: 'Touch aluminium to tarnished silver in a warm electrolyte — and test the noncontact control.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 6,
    id: 'silver-pennies',
    title: 'Silver Pennies',
    question: 'How can an external electrical source deposit a metal coating onto another metal?',
    townLink: 'The plating workshop · coating a penny with zinc',
    benchSummary: 'Use power, a zinc electrode and two wires to coat a copper penny — and test what happens when the wires swap.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
]

/** An official experiment's title, or the id itself if it is not in the catalogue. */
export function experimentTitle(id: string): string {
  return experiments.find((e) => e.id === id)?.title ?? id
}
