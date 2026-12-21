// The six official cKit experiments, as designed in the V2 proposal §6.
// Titles, questions and town links come from that specification. Every entry
// opens in the shared experiment lab (src/ui/labframe) over its pure domain
// session; `status` describes the specialist bench behind the entry:
// `bench-ready` additionally links the matching mission bench that exists
// today, and a specialist bench in the lab frame is never presented as that
// mission bench. `status` records verified availability only: a ready word
// appears exactly when the investigation behind the entry is complete.

/**
 * - `bench-ready`: a complete lab whose specialist mission bench also exists (Exp 3).
 * - `lab-ready`: a complete lab with its specialist bench in the lab frame (Exp 1, Exp 2, Exp 4, Exp 6).
 * - `in-design`: a completable basic lab in the frame; its specialist bench is still to build.
 * - `planned`: fully designed in the proposal, built after the core three.
 * Ready words are earned: experiments.test pins the ready set to the implemented labs.
 */
export type ExperimentStatus = 'bench-ready' | 'lab-ready' | 'in-design' | 'planned'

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
  /**
   * The running bench behind this entry, when one exists today. For Experiment 3
   * this is the shipyard galvanic bench — its foundation, not a claim that the
   * full fruit-juice procedure is finished.
   */
  benchHref?: string
  benchAction?: string
}

export const experiments: Experiment[] = [
  {
    number: 1,
    id: 'corrosion-exposure',
    title: 'Corrosion Exposure',
    question: 'What conditions affect the corrosion of iron or steel?',
    townLink: 'Waterfront steel fittings · shipyard and bridge',
    benchSummary: 'Compare steel wool in water, salt water and two peroxide jars, then look again later.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 2,
    id: 'mr-copper-miss-sulfate',
    title: 'Mr. Copper and Miss Sulfate',
    question: 'Why do different metals react differently with copper ions?',
    townLink: 'The workshop · choosing one metal over another',
    benchSummary: 'Put six metals into blue copper sulfate and watch which ones change, and how fast.',
    status: 'lab-ready',
    statusLine: 'Complete lab · specialist bench ready',
  },
  {
    number: 3,
    id: 'fruit-juice-objective',
    title: 'Fruit Juice Objective',
    question: 'How can two different metals and a liquid form a cell with a potential difference?',
    townLink: 'The shipyard · from a voltage reading to a sacrificial anode',
    benchSummary: 'Pair each metal with copper, clip the leads to the meter and read the potential difference.',
    status: 'bench-ready',
    statusLine: 'Start on the galvanic bench at the shipyard',
    benchHref: '#/mission/shipyard',
    benchAction: 'Open the shipyard bench',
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
    townLink: 'Market and household workshop · restoring tarnished silver',
    benchSummary: 'Bring tarnished silver into contact with aluminium in a warm electrolyte and compare with a control.',
    status: 'in-design',
    statusLine: 'Basic lab ready · specialist bench planned',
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
