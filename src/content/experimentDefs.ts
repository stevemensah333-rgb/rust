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

const METALS: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const ENVIRONMENTS: readonly EnvironmentKind[] = ['dryAir', 'soil', 'freshWater', 'seawater', 'splash']

const SERIES =
  'Simulation values potentialsV (ACA flowing-seawater galvanic series, V vs SCE) in src/content/simulation.ts; docs/science-sources.md §1'
const LADDER =
  'Simulation values environmentRateUmPerYear and dryAirRateUmPerYear (ISO 9223 / EN 1993-5 carbon-steel ladder) in src/content/simulation.ts; docs/science-sources.md §3'
const ELECTROLYTE_RULE =
  'Simulation values noElectrolyteIn (verified primary: NPL Guide No. 5 §3.4) in src/content/simulation.ts'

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
      metalVar('specimenMetal', 'Specimen metal', METALS),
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
        prompt: 'What do the four conditions show?',
        choices: [
          { id: 'same', text: 'The specimen corrodes at the same rate everywhere.' },
          { id: 'ladder', text: 'It corrodes slowest in dry air and fastest in the splash zone, with fresh and salt water in between.' },
          { id: 'dry-fastest', text: 'It corrodes fastest in dry air.' },
        ],
        correctChoiceId: 'ladder',
        hint: 'Look at the rate in each condition: dry air needs no electrolyte at all.',
        source: LADDER,
      },
      {
        id: 'exposure-electrolyte',
        prompt: 'Why does dry indoor air corrode steel so slowly?',
        choices: [
          { id: 'no-electrolyte', text: 'Without an electrolyte there is no path for the corrosion reaction to run.' },
          { id: 'cold', text: 'Dry air is always cold.' },
          { id: 'dark', text: 'Darkness stops corrosion.' },
        ],
        correctChoiceId: 'no-electrolyte',
        hint: 'Corrosion needs water carrying ions. Which condition has none?',
        source: ELECTROLYTE_RULE,
      },
    ],
    sources: [LADDER, ELECTROLYTE_RULE],
    assumptions: [
      'The original procedure’s peroxide jars are not modelled; conditions use the sourced carbon-steel environment ladder (dry air, fresh water, seawater, splash).',
      'The environment ladder was measured on carbon steel; the model applies the same environment factor to every specimen metal (the modelling assumption recorded in simulation.ts).',
      'Rates are long-term model rates in µm/year from the sourced values, not readings taken over a lesson.',
    ],
  },
  {
    experimentId: 'mr-copper-miss-sulfate',
    variables: [metalVar('specimenMetal', 'Metal specimen', METALS), temperatureVar('temperatureC', 'Temperature', false)],
    channels: [
      {
        id: 'displacement',
        label: 'Copper pushed out of solution',
        derivation: 'displacement-expectation',
        unit: '—',
        reads: ['specimenMetal'],
        source: SERIES,
        assumption:
          'Derived from galvanic-series order vs SCE used as a displacement expectation. No rate or timescale is modelled, because no sourced displacement rate exists in this repo.',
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
      id: 'displacement-yes-no',
      prompt: 'Will this specimen push copper out of the copper sulfate solution?',
      choices: [
        { id: 'yes', text: 'Yes — copper will be pushed out' },
        { id: 'no', text: 'No — nothing will happen' },
      ],
      grading: { kind: 'displacement', metalVar: 'specimenMetal', referenceMetal: 'Cu' },
      source: SERIES,
    },
    explanation: [
      {
        id: 'displacement-why',
        prompt: 'Why do some metals push copper out and others not?',
        choices: [
          { id: 'order', text: 'Metals higher in the reactivity (potential) order than copper can take its place; metals below copper cannot.' },
          { id: 'colour', text: 'Only shiny metals react.' },
          { id: 'size', text: 'Bigger pieces always win.' },
        ],
        correctChoiceId: 'order',
        hint: 'Compare where the specimen sits against copper in the galvanic series.',
        source: SERIES,
      },
    ],
    sources: [SERIES],
    assumptions: [
      'Copper sulfate solution is a fixed condition of this experiment def, not a variable.',
      '“How fast” is deliberately not quantified: the domain reports the expected outcome only.',
      'Pairs whose order sources disagree on (Sn/Pb against Cu) grade as unconfirmed, never as right or wrong.',
    ],
  },
  {
    experimentId: 'fruit-juice-objective',
    variables: [
      metalVar('metalA', 'Left metal', METALS),
      metalVar('metalB', 'Right metal', METALS),
      environmentVar('electrolyte', 'Electrolyte', ['freshWater', 'seawater']),
      {
        id: 'meterConnected',
        label: 'Meter clips connected',
        kind: 'boolean',
        required: true,
        source: 'Bench procedure: the meter reads only when both clips are connected; disconnected is reported as disconnected, never as 0 V.',
      },
      temperatureVar('temperatureC', 'Temperature', false),
    ],
    channels: [
      {
        id: 'potential-difference',
        label: 'Potential difference',
        derivation: 'potential-difference',
        unit: 'V',
        reads: ['metalA', 'metalB', 'meterConnected', 'electrolyte'],
        source: SERIES,
      },
      {
        id: 'galvanic-roles',
        label: 'Anode and cathode',
        derivation: 'galvanic-roles',
        unit: '—',
        reads: ['metalA', 'metalB', 'meterConnected', 'electrolyte'],
        source: `${SERIES}; below the 50 mV threshold neither metal is a clear anode (simulation galvanicThresholdV)`,
      },
    ],
    prediction: {
      id: 'fruit-juice-anode',
      prompt: 'Which metal will be the anode (the one that corrodes)?',
      choices: [
        { id: 'A', text: 'The left metal' },
        { id: 'B', text: 'The right metal' },
      ],
      grading: { kind: 'galvanic-anode', metalVars: ['metalA', 'metalB'] },
      source: SERIES,
    },
    explanation: [
      {
        id: 'fruit-juice-why-difference',
        prompt: 'Why does the meter show a potential difference?',
        choices: [
          { id: 'different-potentials', text: 'The two metals have different potentials, so a voltage appears between them in the electrolyte.' },
          { id: 'juice-makes-voltage', text: 'The juice creates voltage by itself, whatever the metals are.' },
          { id: 'meter-battery', text: 'The meter’s own battery pushes the voltage up.' },
        ],
        correctChoiceId: 'different-potentials',
        hint: 'Try the same metal in both slots: the reading falls to a true zero.',
        source: SERIES,
      },
      {
        id: 'fruit-juice-electron-flow',
        prompt: 'Which way do electrons flow in the wire?',
        choices: [
          { id: 'anode-to-cathode', text: 'From the anode to the cathode.' },
          { id: 'cathode-to-anode', text: 'From the cathode to the anode.' },
          { id: 'nowhere', text: 'Electrons do not move; only the meter reading moves.' },
        ],
        correctChoiceId: 'anode-to-cathode',
        hint: 'The anode is giving something up. What does it give to the cathode side?',
        source: 'Galvanic-cell rule recorded in strings.droplet.diagramLabel; anode/cathode from the galvanic series (see sources)',
      },
    ],
    sources: [SERIES, ELECTROLYTE_RULE],
    assumptions: [
      'Fruit juice is modelled with the fresh-water/seawater electrolyte options; the sourced galvanic gap (V vs SCE, seawater series) does not depend on electrolyte choice in this model.',
      'Readings are the series midpoint and source range — deterministic, with no display jitter modelled in the domain.',
    ],
    challengeLink: {
      challengeId: 'shipyard',
      relationship:
        'The shipyard mission’s bench is this experiment’s foundation: the same galvanic reading is then used to choose a sacrificial-anode fix for Kojo’s boat.',
      separateAssumptions: [
        'The mission’s design life (20 years), budget, anode sizes/prices and steel allowance are story and game values that belong to the mission alone; DNV-RP-B401 sets no design-life length.',
        'Mission outcomes fast-forward years of steel loss with simulateSteel; experiment sessions only ever report the sourced potentials and roles.',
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
        prompt: 'Why does the environment still matter under a scratched coat?',
        choices: [
          { id: 'electrolyte-needed', text: 'Corrosion needs an electrolyte; where the scratch lets one in, the metal can corrode.' },
          { id: 'always-dry', text: 'A coat makes the environment irrelevant.' },
          { id: 'sunlight', text: 'Only sunlight matters.' },
        ],
        correctChoiceId: 'electrolyte-needed',
        hint: 'Compare the scratched coat in salt water with the same coat in dry air.',
        source: ELECTROLYTE_RULE,
      },
      {
        id: 'poly-coat-intact',
        prompt: 'What does an intact polymer layer change?',
        choices: [
          { id: 'isolates', text: 'It isolates the aluminium from water and salts, so the corrosion reaction cannot run there.' },
          { id: 'cools', text: 'It cools the metal down.' },
          { id: 'reverses', text: 'It reverses the metal’s position in the galvanic series.' },
        ],
        correctChoiceId: 'isolates',
        hint: 'Think about what has to arrive before aluminium can corrode.',
        source: 'Coatings domain rule (src/sim/coatings.ts)',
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
        prompt: 'Why does touching aluminium change the tarnish?',
        choices: [
          { id: 'active-metal', text: 'Aluminium is the more active metal; the reaction it drives, completed by the electrolyte circuit, reverses the tarnish on the silver.' },
          { id: 'scrubs', text: 'The aluminium scrubs the tarnish off like sandpaper.' },
          { id: 'heat-only', text: 'Warmth alone always removes tarnish, whatever touches the silver.' },
        ],
        correctChoiceId: 'active-metal',
        hint: 'Compare aluminium with copper as the contact metal.',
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
        prompt: 'Why does this coating need an external power source?',
        choices: [
          { id: 'driven', text: 'The external source drives the reaction on purpose; it is not running itself like a galvanic cell.' },
          { id: 'no-electrolyte', text: 'Copper and zinc cannot be in a liquid together without a battery.' },
          { id: 'magnetism', text: 'The battery magnetises the zinc onto the penny.' },
        ],
        correctChoiceId: 'driven',
        hint: 'Compare this with the fruit-juice cell, which runs by itself.',
        source: 'School-laboratory procedure (proposal §6)',
      },
      {
        id: 'silver-pennies-swapped',
        prompt: 'What happens when the wires swap?',
        choices: [
          { id: 'wrong-electrode', text: 'The coating forms on the other electrode; the penny is no longer where deposition happens.' },
          { id: 'nothing-changes', text: 'Nothing changes at all.' },
          { id: 'penny-dissolves-instantly', text: 'The penny always dissolves instantly.' },
        ],
        correctChoiceId: 'wrong-electrode',
        hint: 'Deposition happens at one particular electrode. Which one is the penny now?',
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
