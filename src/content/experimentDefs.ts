// The six official experiments as session definitions for the pure domain in
// src/sim/experiment.ts. Catalogue data (number, title, question, town link,
// availability) stays in experiments.ts; this file adds only what a session
// needs: apparatus variables, observation channels, prediction and
// explanation items, and the sources and assumptions behind each.
//
// Every number a derivation can produce comes from src/content/simulation.ts
// through the sim functions — nothing here invents a corrosion rate. Where
// the repo has no sourced number (experiments 5 and 6 kinetics, polymer
// coatings on aluminium), the channel is qualitative or learner-recorded and
// the def says so in `assumptions`.
import { simulation } from './simulation'
import type {
  ApparatusVariableDef,
  EnvironmentKind,
  ExperimentDefinition,
  MetalId,
} from './types'

const ENVIRONMENTS: readonly EnvironmentKind[] = ['dryAir', 'soil', 'freshWater', 'seawater', 'splash']

const SERIES =
  'Simulation values potentialsV (ACA flowing-seawater galvanic series, V vs SCE) in src/content/simulation.ts; docs/science-sources.md §1'
const LADDER =
  'Simulation values environmentRateUmPerYear and dryAirRateUmPerYear (ISO 9223 / EN 1993-5 carbon-steel ladder) in src/content/simulation.ts; docs/science-sources.md §3'
const ELECTROLYTE_RULE =
  'Simulation values noElectrolyteIn (verified primary: NPL Guide No. 5 §3.4) in src/content/simulation.ts'

const GUIDE_EXP2 =
  'cKit Experiment 2 teacher guide example observations in copper sulfate (proposal §6 table; teacher guide pp. 9–16): Mg rapid with bubbles and copper deposit, Al delayed by its oxide film then reacting, Zn dark/red deposit, Fe reddish copper deposit, Sn slow/subtle change, Pb little visible change'
const GUIDE_EXP3 =
  'cKit Experiment 3 teacher guide illustrative potential differences vs copper in fruit juice (proposal §6 table; teacher guide pp. 17–22); values in simulation.fruitCellGuideV'

/** Temperature bounds are the galvanic series' measured range, taken live from the sourced values. */
const temperatureVar = (id: string, label: string, required: boolean): ApparatusVariableDef => ({
  id,
  label,
  kind: 'temperature',
  required,
  min: simulation.temperature.minC.value,
  max: simulation.temperature.maxC.value,
  unit: simulation.temperature.minC.unit,
  source: simulation.temperature.minC.source,
})

const metalVar = (id: string, label: string, options: readonly MetalId[], required = true): ApparatusVariableDef => ({
  id,
  label,
  kind: 'metal',
  required,
  options,
  source: SERIES,
})

const environmentVar = (
  id: string,
  label: string,
  options: readonly EnvironmentKind[],
  required = true,
): ApparatusVariableDef => ({
  id,
  label,
  kind: 'environment',
  required,
  options,
  source: `${LADDER}; ${ELECTROLYTE_RULE}`,
})

export const experimentDefs: ExperimentDefinition[] = [
  {
    experimentId: 'corrosion-exposure',
    variables: [
      metalVar('specimenMetal', 'Specimen metal', ['Fe']),
      environmentVar('environment', 'Condition', ['dryAir', 'freshWater', 'seawater', 'splash']),
      temperatureVar('temperatureC', 'Temperature', false),
    ],
    channels: [
      {
        id: 'self-rate',
        label: 'Corrosion rate in this condition',
        derivation: 'self-corrosion-rate',
        unit: 'µm/y',
        reads: ['specimenMetal', 'environment', 'temperatureC'],
        source: LADDER,
      },
      {
        id: 'electrolyte',
        label: 'Electrolyte present',
        derivation: 'electrolyte-presence',
        unit: '—',
        reads: ['environment'],
        source: ELECTROLYTE_RULE,
      },
    ],
    prediction: {
      id: 'exposure-fastest',
      prompt: 'In which condition will the specimen corrode fastest?',
      choices: [
        { id: 'dryAir', text: 'Dry indoor air' },
        { id: 'freshWater', text: 'Fresh water' },
        { id: 'seawater', text: 'Salt water (seawater)' },
        { id: 'splash', text: 'Splash zone' },
      ],
      grading: { kind: 'fastest-environment', metalVar: 'specimenMetal' },
      source: `${LADDER}; fastest is computed from the sourced rates at grading time`,
    },
    explanation: [
      {
        id: 'exposure-ladder',
        kind: 'single',
        prompt: 'What do the four conditions show?',
        choices: [
          { id: 'same', text: 'The specimen corrodes at the same rate everywhere.' },
          { id: 'ladder', text: 'It corrodes slowest in dry air and fastest in the splash zone, with fresh and salt water in between.' },
          { id: 'dry-fastest', text: 'It corrodes fastest in dry air.' },
        ],
        correctChoiceId: 'ladder',
        hint: 'Look at the rate in each condition: dry air needs no electrolyte at all.',
        feedbackCorrect: 'That is what the model shows: dry air slowest, splash zone fastest.',
        feedbackIncorrect: 'Not quite — compare the rate in each condition, slowest to fastest.',
        source: LADDER,
      },
      {
        id: 'exposure-electrolyte',
        kind: 'single',
        prompt: 'Why does dry indoor air corrode steel so slowly?',
        choices: [
          { id: 'no-electrolyte', text: 'Without an electrolyte there is no path for the corrosion reaction to run.' },
          { id: 'cold', text: 'Dry air is always cold.' },
          { id: 'dark', text: 'Darkness stops corrosion.' },
        ],
        correctChoiceId: 'no-electrolyte',
        hint: 'Corrosion needs water carrying ions. Which condition has none?',
        feedbackCorrect: 'Right — without an electrolyte the corrosion reaction has no path to run.',
        feedbackIncorrect: 'Not quite — which condition has no water carrying ions?',
        source: ELECTROLYTE_RULE,
      },
      {
        id: 'exposure-electrolytes',
        kind: 'multiple',
        prompt: 'Which of these conditions contain an electrolyte (water carrying ions)? Choose all that apply.',
        choices: [
          { id: 'dryAir', text: 'Dry indoor air' },
          { id: 'freshWater', text: 'Fresh water' },
          { id: 'seawater', text: 'Salt water' },
          { id: 'splash', text: 'Splash zone' },
          { id: 'soil', text: 'Soil' },
        ],
        correctChoiceIds: ['freshWater', 'seawater', 'splash', 'soil'],
        hint: 'Dry indoor air is the one condition with no electrolyte at all.',
        feedbackCorrect: 'Right — every wet condition carries ions; only dry indoor air has no electrolyte.',
        feedbackIncorrect: 'Not quite — check which conditions have water carrying ions. Dry indoor air is the odd one out.',
        source: ELECTROLYTE_RULE,
      },
    ],
    sources: [LADDER, ELECTROLYTE_RULE],
    assumptions: [
      'The original procedure’s peroxide jars are not modelled; conditions use the sourced carbon-steel environment ladder (dry air, fresh water, seawater, splash).',
      'The specimen is iron/steel, as in the guide’s steel-wool procedure. The environment ladder was measured on carbon steel, so the sourced rates apply directly; no rate is modelled for other metals, whose dry-air rates are not sourced in this repo.',
      'Rates are long-term model rates in µm/year from the sourced values, not readings taken over a lesson.',
    ],
  },
  {
    experimentId: 'mr-copper-miss-sulfate',
    variables: [metalVar('specimenMetal', 'Metal specimen', ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb'])],
    channels: [
      {
        id: 'displacement',
        label: 'What happens in the copper sulfate',
        derivation: 'displacement-expectation',
        unit: '—',
        reads: ['specimenMetal'],
        source: GUIDE_EXP2,
        assumption:
          'Guide example outcomes in copper sulfate solution, including aluminium’s oxide-film delay and tin’s slow, subtle change. “How fast” is qualitative only (rapid / delayed / slow / little); no times or rates are quantified.',
      },
      {
        id: 'observed-change',
        label: 'What you saw happen',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['specimenMetal'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'displacement-outcome',
      prompt: 'What will mainly happen to this specimen in the copper sulfate?',
      choices: [
        { id: 'deposit', text: 'A copper coating forms on the specimen' },
        { id: 'slow', text: 'Only a slow, subtle change' },
        { id: 'nothing', text: 'Little or no visible change' },
      ],
      grading: { kind: 'activity-outcome', metalVar: 'specimenMetal' },
      source: GUIDE_EXP2,
    },
    explanation: [
      {
        id: 'displacement-why',
        kind: 'single',
        prompt: 'Why do some metals push copper out and others not?',
        choices: [
          { id: 'order', text: 'Metals above copper in the activity order can take its place in the solution; metals below copper cannot.' },
          { id: 'colour', text: 'Only shiny metals react.' },
          { id: 'size', text: 'Bigger pieces always win.' },
        ],
        correctChoiceId: 'order',
        hint: 'Compare where the specimen sits against copper in the activity order — and remember aluminium’s oxide film.',
        feedbackCorrect: 'Right — the activity order decides who can push copper out. Aluminium sits high yet starts slowly because its oxide film must be got through first.',
        feedbackIncorrect: 'Not quite — compare the specimen’s place against copper in the activity order, and think about what coats aluminium.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-order',
        kind: 'sequence',
        prompt: 'Put the six sample metals in activity order against copper, most reactive first.',
        choices: [
          { id: 'fe', text: 'Iron (steel)' },
          { id: 'pb', text: 'Lead' },
          { id: 'mg', text: 'Magnesium' },
          { id: 'sn', text: 'Tin' },
          { id: 'zn', text: 'Zinc' },
          { id: 'al', text: 'Aluminium' },
        ],
        correctOrder: ['mg', 'al', 'zn', 'fe', 'sn', 'pb'],
        hint: 'Magnesium is the most reactive of these. Aluminium follows, even though its oxide film delays what you see. Tin and lead sit just above copper.',
        feedbackCorrect: 'Right — that is the guide’s activity order: Mg, Al, Zn, Fe, Sn, Pb against copper. Aluminium sits second even though its oxide film delays the visible reaction.',
        feedbackIncorrect: 'Not quite — magnesium is most reactive, then aluminium (delayed by its oxide film), zinc, iron, tin, and lead last of the six.',
        source: GUIDE_EXP2,
      },
    ],
    sources: [GUIDE_EXP2],
    assumptions: [
      'Copper sulfate solution is a fixed condition of this experiment def, not a variable.',
      'Outcomes are the teacher guide’s example observations (proposal §6): magnesium rapid, aluminium delayed by its oxide film then reacting, zinc and iron forming copper deposits, tin slow and subtle, lead little visible change.',
      'This classroom activity series for copper sulfate is not the marine galvanic series used elsewhere in the app.',
    ],
  },
  {
    experimentId: 'fruit-juice-objective',
    variables: [
      {
        id: 'sampleStrip',
        label: 'Sample strip',
        kind: 'option',
        required: true,
        options: ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb', 'Cu', 'glass'],
        source: `${GUIDE_EXP3}; the copper sample is the identical-metal comparison (extension)`,
      },
      {
        id: 'clipsAttached',
        label: 'Both meter clips attached',
        kind: 'boolean',
        required: true,
        source: 'Bench procedure: the meter reads only when both clips are attached to the strips; released clips mean no reading, never 0 V.',
      },
      {
        id: 'leadOrientation',
        label: 'Lead arrangement',
        kind: 'option',
        required: true,
        options: ['guide', 'reversed'],
        source: 'Guide setup (proposal §6): black clip on the sample strip, red clip on the copper, giving a positive reading. Swapping the leads reverses the sign.',
      },
    ],
    channels: [
      {
        id: 'potential-difference',
        label: 'Potential difference',
        derivation: 'guide-cell-potential',
        unit: 'V',
        reads: ['sampleStrip', 'clipsAttached', 'leadOrientation'],
        source: GUIDE_EXP3,
        assumption:
          'Values are the guide’s illustrative fruit-juice examples vs copper (Mg 1.800 V … Pb 0.280 V), not standard potentials. The sign follows the lead arrangement; the copper sample reads a true 0; glass is nonconductive (no meaningful reading).',
      },
      {
        id: 'galvanic-roles',
        label: 'Anode and cathode',
        derivation: 'guide-cell-roles',
        unit: '—',
        reads: ['sampleStrip', 'clipsAttached', 'leadOrientation'],
        source: `${GUIDE_EXP3}; every guide sample is the anode against copper`,
      },
    ],
    prediction: {
      id: 'fruit-juice-anode',
      prompt: 'Which strip will be the anode (the one that corrodes)?',
      choices: [
        { id: 'sample', text: 'The sample strip' },
        { id: 'copper', text: 'The copper strip' },
      ],
      grading: { kind: 'guide-cell-anode', sampleVar: 'sampleStrip' },
      source: GUIDE_EXP3,
    },
    explanation: [
      {
        id: 'fruit-juice-why-difference',
        kind: 'single',
        prompt: 'Why does the meter show a potential difference?',
        choices: [
          { id: 'different-potentials', text: 'The two strips have different potentials, so a voltage appears between them in the electrolyte.' },
          {
            id: 'juice-makes-voltage',
            text: 'The juice creates voltage by itself, whatever the strips are.',
            feedback: 'If the juice alone created the voltage, copper against copper would still read a voltage — it reads a true zero. The difference comes from the two strips being different metals.',
          },
          {
            id: 'meter-battery',
            text: 'The meter’s own battery pushes the voltage up.',
            feedback: 'The meter only displays what it senses. Swap the sample for copper and the reading falls to a true zero — a battery inside the meter cannot explain that change.',
          },
        ],
        correctChoiceId: 'different-potentials',
        hint: 'Try the copper sample strip: the reading falls to a true zero.',
        feedbackCorrect: 'Right — different potentials are what the meter is showing.',
        feedbackIncorrect: 'Not quite — try the copper sample strip: the reading falls to a true zero.',
        source: GUIDE_EXP3,
      },
      {
        id: 'fruit-juice-pathways',
        kind: 'single',
        prompt: 'How does charge move all the way around the cell while the meter reads?',
        choices: [
          {
            id: 'ions-loop',
            text: 'Electrons travel through the metal wire and meter; ions carry the charge through the juice, completing the loop.',
          },
          {
            id: 'electrons-through-juice',
            text: 'Electrons swim through the juice from one strip to the other.',
            feedback: 'Electrons cannot travel through the juice — in the liquid, ions (charged particles) carry the charge. Electrons move only in the metal parts: strips, clips and wire.',
          },
          {
            id: 'wire-both',
            text: 'The wire carries both the electron flow and the ion flow.',
            feedback: 'The wire is metal — only electrons move along it. The path through the juice is carried by ions, which is why both strips must dip in the liquid.',
          },
        ],
        correctChoiceId: 'ions-loop',
        hint: 'Think of two pathways: the metal parts (strips, clips, wire) and the liquid juice. Different charges move in each.',
        feedbackCorrect: 'Right — electrons in the metal, ions in the juice: together they complete the loop.',
        feedbackIncorrect: 'Not quite — electrons move in metal; ions move in the juice.',
        source: GUIDE_EXP3,
      },
      {
        id: 'fruit-juice-electron-flow',
        kind: 'single',
        prompt: 'Which way do electrons flow in the wire?',
        choices: [
          { id: 'anode-to-cathode', text: 'From the anode to the cathode.' },
          {
            id: 'cathode-to-anode',
            text: 'From the cathode to the anode.',
            feedback: 'Electrons leave where the metal is giving something up — the anode — and travel to the cathode. Your evidence table names the sample strip as the anode.',
          },
          {
            id: 'nowhere',
            text: 'Electrons do not move; only the meter reading moves.',
            feedback: 'Electrons do move — that movement through the wire is what the meter responds to. They start at the anode, the strip that is giving something up.',
          },
        ],
        correctChoiceId: 'anode-to-cathode',
        hint: 'The anode is giving something up. What does it give to the cathode side?',
        feedbackCorrect: 'Right — electrons leave the anode and arrive at the cathode.',
        feedbackIncorrect: 'Not quite — electrons start at the anode, where the metal is giving something up.',
        source: `${GUIDE_EXP3}; electron flow anode to cathode through the wire`,
      },
      {
        id: 'fruit-juice-flow-order',
        kind: 'sequence',
        prompt: 'Put the electron-flow story in order, from where the electrons start.',
        choices: [
          { id: 'cathode-receives', text: 'Electrons arrive at the cathode' },
          { id: 'anode-gives', text: 'The anode metal gives up electrons' },
          { id: 'wire-carries', text: 'Electrons travel through the wire' },
        ],
        correctOrder: ['anode-gives', 'wire-carries', 'cathode-receives'],
        hint: 'Start where the electrons come from: the anode.',
        feedbackCorrect: 'Right — electrons leave the anode, cross the wire, and arrive at the cathode.',
        feedbackIncorrect: 'Not quite — electrons start at the anode, not the cathode.',
        source: `${GUIDE_EXP3}; electron flow anode to cathode through the wire`,
      },
      {
        id: 'fruit-juice-lead-orientation',
        kind: 'single',
        prompt: 'You swap the meter leads — red clip on the sample, black clip on the copper. What changes?',
        choices: [
          { id: 'sign-flips', text: 'The reading changes sign, but the sample strip is still the anode.' },
          {
            id: 'copper-anode',
            text: 'The copper strip becomes the anode instead.',
            feedback: 'Lead colours only change which terminal the meter compares from where. The strips’ chemistry is unchanged — the sample still gives up electrons.',
          },
          {
            id: 'doubles',
            text: 'The reading becomes twice as large.',
            feedback: 'Same pair of strips, same potential difference — only the sign reverses when the leads swap.',
          },
          {
            id: 'nothing',
            text: 'Nothing changes at all.',
            feedback: 'Watch the meter: with the leads swapped the same cell reads negative. The magnitude stays; the sign flips.',
          },
        ],
        correctChoiceId: 'sign-flips',
        hint: 'The anode is a property of the strips in the juice, not of the meter leads.',
        feedbackCorrect: 'Right — reversing the leads reverses the sign; the anode stays the sample strip.',
        feedbackIncorrect: 'Not quite — swapping leads flips the sign, not the chemistry.',
        source: GUIDE_EXP3,
      },
      {
        id: 'fruit-juice-glass',
        kind: 'single',
        prompt: 'What does the glass sample strip show?',
        choices: [
          { id: 'no-circuit', text: 'No complete circuit — so no meaningful reading, even with the clips attached' },
          {
            id: 'zero',
            text: 'Exactly 0.00 V, just like a real measurement of nothing',
            feedback: 'Exactly 0.00 V is what copper against copper reads — a true zero between identical metals. Glass breaks the circuit entirely, so there is no meaningful reading at all.',
          },
          {
            id: 'glass-voltage',
            text: 'A voltage made by the glass itself',
            feedback: 'Glass cannot conduct, so it forms no potential difference with the copper — no complete circuit, no reading. Compare it with the copper strip’s true zero.',
          },
        ],
        correctChoiceId: 'no-circuit',
        hint: 'Glass does not conduct. What happens to the circuit the meter is part of?',
        feedbackCorrect: 'Right — glass breaks the circuit, so there is no meaningful reading. That is different from the copper strip’s true zero.',
        feedbackIncorrect: 'Not quite — check what glass does to the circuit, and compare it with copper against copper.',
        source: GUIDE_EXP3,
      },
      {
        id: 'fruit-juice-ocv-current',
        kind: 'single',
        prompt: 'The meter shows a potential difference, but nothing is powered — no lamp, no motor. What is actually happening in the wire?',
        choices: [
          {
            id: 'ocv',
            text: 'Essentially no current flows: the meter senses the open-circuit voltage (the potential difference available between the strips).',
          },
          {
            id: 'powers-meter',
            text: 'Current flows through the meter and powers it, which is what makes the reading.',
            feedback: 'A voltmeter draws almost no current — it senses potential difference without being powered by the cell. The reading appears with essentially no current flowing.',
          },
          {
            id: 'voltage-flows',
            text: 'Voltage itself flows from the sample strip to the copper.',
            feedback: 'Voltage does not flow — it is a potential difference between two points. Current is the flow, and in this cell almost none flows while the meter reads.',
          },
        ],
        correctChoiceId: 'ocv',
        hint: 'A voltmeter barely disturbs the circuit. What does it mean that it can read a voltage with no load attached?',
        feedbackCorrect: 'Right — open-circuit voltage: a potential difference is present even though (almost) no current flows.',
        feedbackIncorrect: 'Not quite — the meter reads a potential difference while drawing essentially no current.',
        source: GUIDE_EXP3,
      },
      {
        id: 'fruit-juice-transfer-shipyard',
        kind: 'single',
        prompt: 'Transfer: Kojo bolts a zinc block to his steel hull in seawater (the shipyard challenge uses its own sea values). Which metal corrodes, and what must you not do?',
        choices: [
          {
            id: 'zinc-sacrifices',
            text: 'The zinc corrodes sacrificially, protecting the steel — and the fruit-cell voltages must not be used as the boat’s design values.',
          },
          {
            id: 'steel-corrodes',
            text: 'The steel corrodes, because it is the bigger piece of metal.',
            feedback: 'Size is not what decides it: zinc is more reactive than steel, so zinc gives up electrons and corrodes first, whatever the sizes.',
          },
          {
            id: 'use-fruit-values',
            text: 'Use the fruit-cell reading for zinc (0.820 V) to size the boat’s anode.',
            feedback: 'Those guide numbers are classroom examples for strips in fruit juice. The shipyard uses its own sea values and design rules — never transplant fruit-cell voltages to a boat.',
          },
          {
            id: 'copper-plate',
            text: 'Bolt on a copper plate instead — copper never corrodes.',
            feedback: 'Copper is noble to steel: coupling steel to copper would make the steel corrode faster, the opposite of protection.',
          },
        ],
        correctChoiceId: 'zinc-sacrifices',
        hint: 'Link back to the pattern: the more reactive metal in the pair becomes the anode. And check where the numbers came from before using them.',
        feedbackCorrect: 'Right — zinc sacrifices itself for the steel, and the boat is designed with sea values, not fruit-juice examples.',
        feedbackIncorrect: 'Not quite — the more reactive metal corrodes sacrificially; and fruit-cell example values are not ship design values.',
        source: `${GUIDE_EXP3}; shipyard challenge keeps its own sea values (see challengeLink)`,
      },
    ],
    sources: [GUIDE_EXP3, ELECTROLYTE_RULE],
    assumptions: [
      'Readings are the cKit guide’s illustrative potential differences for each sample strip paired with copper in fruit juice (Mg 1.800 V, Al 0.920 V, Zn 0.820 V, Fe 0.550 V, Sn 0.400 V, Pb 0.280 V) — examples for this cell, not universal electrode potentials or measurements on a real device.',
      'The glass strip is the non-conductive control: with the clips attached there is still no complete circuit, so the meter shows no meaningful reading — distinct from a disconnected meter and from the copper-vs-copper true zero.',
      'Reversing the leads reverses the sign of the reading; it does not change which strip is the anode.',
      'The copper sample strip is the identical-metal comparison (labelled extension): the same metal on both sides reads a true 0.00 V.',
      'The fruit juice is a fixed condition of this def (the orange electrolyte in the cell), not a variable.',
    ],
    challengeLink: {
      challengeId: 'shipyard',
      relationship:
        'The shipyard mission’s bench builds on this experiment’s cell: the same kind of potential difference and anode/cathode roles are then used to choose a sacrificial-anode fix for Kojo’s boat. The mission’s numbers are its own game values (see below), not these guide readings.',
      separateAssumptions: [
        'The mission’s design life (20 years), budget, anode sizes/prices and steel allowance are story and game values that belong to the mission alone; DNV-RP-B401 sets no design-life length.',
        'Mission outcomes fast-forward years of steel loss with simulateSteel; experiment sessions only ever report the guide potentials and roles.',
      ],
    },
  },
  {
    experimentId: 'poly-coat',
    variables: [
      {
        id: 'coating',
        label: 'Coating',
        kind: 'option',
        required: true,
        options: ['none', 'polymer'],
        source: 'Coatings domain (src/sim/coatings.ts): a coating hides the metal; a scratch exposes it.',
      },
      {
        id: 'coatingState',
        label: 'Coating condition',
        kind: 'option',
        required: true,
        options: ['intact', 'scratched'],
        requires: { varId: 'coating', equals: 'polymer' },
        source: 'Coatings domain (src/sim/coatings.ts): intact hides the metal, a scratch exposes it.',
      },
      environmentVar('environment', 'Environment', ENVIRONMENTS),
      temperatureVar('temperatureC', 'Temperature', false),
    ],
    channels: [
      {
        id: 'electrolyte',
        label: 'Electrolyte present',
        derivation: 'electrolyte-presence',
        unit: '—',
        reads: ['environment'],
        source: ELECTROLYTE_RULE,
      },
      {
        id: 'barrier',
        label: 'Can the environment reach the aluminium',
        derivation: 'coating-barrier',
        unit: '—',
        reads: ['coating', 'coatingState', 'environment'],
        source: 'Coatings domain rule (src/sim/coatings.ts): an intact coating isolates the metal from the electrolyte; a scratch exposes it.',
        assumption:
          'Qualitative barrier model only. No aluminium/polymer corrosion rate is sourced in this repo, so none is modelled or reported.',
      },
      {
        id: 'layer-inspection',
        label: 'What you saw on the layer',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['coating', 'coatingState'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'poly-coat-barrier',
      prompt: 'With the coating as set, what reaches the aluminium?',
      choices: [
        { id: 'barrier-intact', text: 'Nothing — the intact layer keeps the environment off the metal' },
        { id: 'metal-exposed', text: 'The environment reaches the metal where the layer is breached or missing' },
        { id: 'no-barrier', text: 'There is no layer at all' },
      ],
      grading: { kind: 'channel-value', channelId: 'barrier' },
      source: 'Coatings domain rule (src/sim/coatings.ts)',
    },
    explanation: [
      {
        id: 'poly-coat-why-environment',
        kind: 'single',
        prompt: 'Why does the environment still matter under a scratched coat?',
        choices: [
          { id: 'electrolyte-needed', text: 'Corrosion needs an electrolyte; where the scratch lets one in, the metal can corrode.' },
          { id: 'always-dry', text: 'A coat makes the environment irrelevant.' },
          { id: 'sunlight', text: 'Only sunlight matters.' },
        ],
        correctChoiceId: 'electrolyte-needed',
        hint: 'Compare the scratched coat in salt water with the same coat in dry air.',
        feedbackCorrect: 'Right — where the scratch lets electrolyte in, corrosion can run.',
        feedbackIncorrect: 'Not quite — the coat only helps until electrolyte reaches the metal.',
        source: ELECTROLYTE_RULE,
      },
      {
        id: 'poly-coat-intact',
        kind: 'single',
        prompt: 'What does an intact polymer layer change?',
        choices: [
          { id: 'isolates', text: 'It isolates the aluminium from water and salts, so the corrosion reaction cannot run there.' },
          { id: 'cools', text: 'It cools the metal down.' },
          { id: 'reverses', text: 'It reverses the metal’s position in the galvanic series.' },
        ],
        correctChoiceId: 'isolates',
        hint: 'Think about what has to arrive before aluminium can corrode.',
        feedbackCorrect: 'Right — an intact layer keeps water and salts off the metal.',
        feedbackIncorrect: 'Not quite — think about what must arrive before aluminium can corrode.',
        source: 'Coatings domain rule (src/sim/coatings.ts)',
      },
      {
        id: 'poly-coat-exposure',
        kind: 'multiple',
        prompt: 'In which setups can an electrolyte reach the aluminium? Choose all that apply.',
        choices: [
          { id: 'scratched-seawater', text: 'Scratched coat in salt water' },
          { id: 'intact-seawater', text: 'Intact coat in salt water' },
          { id: 'scratched-dry', text: 'Scratched coat in dry air' },
          { id: 'none-fresh', text: 'No coat in fresh water' },
        ],
        correctChoiceIds: ['scratched-seawater', 'none-fresh'],
        hint: 'The coat only protects where it is intact — and corrosion still needs an electrolyte.',
        feedbackCorrect: 'Right — a breach (or no coat) plus an electrolyte reaches the metal; intact coat or dry air does not.',
        feedbackIncorrect: 'Not quite — look for a breach together with an electrolyte.',
        source: 'Coatings domain rule (src/sim/coatings.ts); electrolyte rule (NPL Guide No. 5)',
      },
    ],
    sources: ['Coatings domain (src/sim/coatings.ts)', ELECTROLYTE_RULE],
    assumptions: [
      'Aluminium substrate and polymer coating type are fixed by this def (proposal §6); coating thickness and polymer chemistry are not modelled.',
      'No numeric rate for coated aluminium is reported: the repo’s sourced rates cover carbon steel, zinc and zinc coatings on steel.',
    ],
  },
  {
    experimentId: 'quick-silver',
    variables: [
      {
        id: 'tarnishedSilver',
        label: 'Tarnished silver in the bath',
        kind: 'boolean',
        required: true,
        source: 'Bench procedure (proposal §6): a tarnished silver item is brought into contact with the other metal in a warm electrolyte.',
      },
      metalVar('contactMetal', 'Metal it touches', ['Al', 'Fe', 'Cu', 'Zn']),
      environmentVar('electrolyte', 'Electrolyte', ['freshWater', 'seawater']),
    ],
    channels: [
      {
        id: 'electrolyte',
        label: 'Electrolyte present',
        derivation: 'electrolyte-presence',
        unit: '—',
        reads: ['electrolyte'],
        source: ELECTROLYTE_RULE,
      },
      {
        id: 'reversal',
        label: 'Tarnish reversal expected',
        derivation: 'tarnish-reversal-expectation',
        unit: '—',
        reads: ['tarnishedSilver', 'contactMetal', 'electrolyte'],
        source: 'School-laboratory procedure (proposal §6): aluminium in contact with tarnished silver in an electrolyte reverses the dark tarnish.',
        assumption:
          'Qualitative expectation from the procedure only. No kinetics, temperature coefficient or timescale for tarnish reversal is sourced in this repo, so none is modelled.',
      },
      {
        id: 'tarnish-after',
        label: 'What the silver looked like after',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['tarnishedSilver', 'contactMetal'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'quick-silver-lift',
      prompt: 'Will the dark tarnish lift?',
      choices: [
        { id: 'reversal-expected', text: 'Yes — with aluminium touching it in the electrolyte, the tarnish should reverse' },
        { id: 'no-reversal-expected', text: 'No — not with this setup' },
      ],
      grading: { kind: 'channel-value', channelId: 'reversal' },
      source: 'School-laboratory procedure (proposal §6)',
    },
    explanation: [
      {
        id: 'quick-silver-why',
        kind: 'single',
        prompt: 'Why does touching aluminium change the tarnish?',
        choices: [
          { id: 'active-metal', text: 'Aluminium is the more active metal; the reaction it drives, completed by the electrolyte circuit, reverses the tarnish on the silver.' },
          { id: 'scrubs', text: 'The aluminium scrubs the tarnish off like sandpaper.' },
          { id: 'heat-only', text: 'Warmth alone always removes tarnish, whatever touches the silver.' },
        ],
        correctChoiceId: 'active-metal',
        hint: 'Compare aluminium with copper as the contact metal.',
        feedbackCorrect: 'Right — aluminium’s activity, completed by the electrolyte circuit, reverses the tarnish.',
        feedbackIncorrect: 'Not quite — compare aluminium with copper as the contact metal.',
        source: 'School-laboratory procedure (proposal §6); aluminium’s active position is also in the galvanic series (simulation potentialsV)',
      },
    ],
    sources: ['Proposal §6 procedure summary in src/content/experiments.ts', SERIES],
    assumptions: [
      '“Warm” electrolyte is a bench condition of the original procedure; the domain does not quantify a temperature effect, because none is sourced here.',
      'The comparison/control item in the original procedure is a presentation concern; the domain models the contact conditions of the trial item only.',
    ],
  },
  {
    experimentId: 'silver-pennies',
    variables: [
      metalVar('substrateMetal', 'Penny', ['Cu']),
      metalVar('electrodeMetal', 'Other electrode', ['Zn', 'Cu']),
      {
        id: 'powerConnected',
        label: 'Power connected',
        kind: 'boolean',
        required: true,
        source: 'Bench procedure (proposal §6): an external source drives the coating; without power there is no deposition to expect.',
      },
      {
        id: 'polarity',
        label: 'Which way round',
        kind: 'option',
        required: true,
        options: ['penny-negative', 'penny-positive'],
        source: 'School-laboratory procedure (proposal §6): swapping the wires changes which electrode the coating forms on.',
      },
    ],
    channels: [
      {
        id: 'plating',
        label: 'Coating expected on the penny',
        derivation: 'plating-circuit',
        unit: '—',
        reads: ['powerConnected', 'polarity', 'electrodeMetal', 'substrateMetal'],
        source: 'School-laboratory procedure (proposal §6)',
        assumption:
          'Qualitative circuit expectation only. No deposition rate, thickness or current is sourced in this repo, so none is modelled.',
      },
      {
        id: 'coating-observed',
        label: 'What you saw on the penny',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['substrateMetal'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'silver-pennies-outcome',
      prompt: 'What will happen with the wires as set?',
      choices: [
        { id: 'deposition-expected', text: 'Zinc will coat the penny' },
        { id: 'deposition-at-electrode-expected', text: 'The coating will form on the other electrode instead' },
        { id: 'no-deposition-expected', text: 'No coating will form' },
      ],
      grading: { kind: 'channel-value', channelId: 'plating' },
      source: 'School-laboratory procedure (proposal §6)',
    },
    explanation: [
      {
        id: 'silver-pennies-why-power',
        kind: 'single',
        prompt: 'Why does this coating need an external power source?',
        choices: [
          { id: 'driven', text: 'The external source drives the reaction on purpose; it is not running itself like a galvanic cell.' },
          { id: 'no-electrolyte', text: 'Copper and zinc cannot be in a liquid together without a battery.' },
          { id: 'magnetism', text: 'The battery magnetises the zinc onto the penny.' },
        ],
        correctChoiceId: 'driven',
        hint: 'Compare this with the fruit-juice cell, which runs by itself.',
        feedbackCorrect: 'Right — the external source drives this reaction on purpose.',
        feedbackIncorrect: 'Not quite — unlike the fruit-juice cell, this reaction does not run itself.',
        source: 'School-laboratory procedure (proposal §6)',
      },
      {
        id: 'silver-pennies-swapped',
        kind: 'single',
        prompt: 'What happens when the wires swap?',
        choices: [
          { id: 'wrong-electrode', text: 'The coating forms on the other electrode; the penny is no longer where deposition happens.' },
          { id: 'nothing-changes', text: 'Nothing changes at all.' },
          { id: 'penny-dissolves-instantly', text: 'The penny always dissolves instantly.' },
        ],
        correctChoiceId: 'wrong-electrode',
        hint: 'Deposition happens at one particular electrode. Which one is the penny now?',
        feedbackCorrect: 'Right — deposition follows the electrode arrangement, so swapping moves it.',
        feedbackIncorrect: 'Not quite — deposition happens at one particular electrode. Which one is the penny now?',
        source: 'School-laboratory procedure (proposal §6)',
      },
    ],
    sources: ['Proposal §6 procedure summary in src/content/experiments.ts'],
    assumptions: [
      'Zinc electrode and a zinc-ion electrolyte are fixed by this def; electrolyte composition and concentration are not modelled.',
      'The comparison with a copper electrode is modelled as “no deposition expected” — a qualitative expectation, not a measured rate.',
    ],
  },
]

/** The definition for an official experiment id, if one exists. */
export function experimentDefFor(experimentId: string): ExperimentDefinition | undefined {
  return experimentDefs.find((d) => d.experimentId === experimentId)
}
