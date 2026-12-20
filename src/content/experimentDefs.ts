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
import type {
  ApparatusVariableDef,
  EnvironmentKind,
  ExperimentDefinition,
  MetalId,
} from './types'

const SERIES =
  'Simulation values potentialsV (ACA flowing-seawater galvanic series, V vs SCE) in src/content/simulation.ts; docs/science-sources.md §1'
const LADDER =
  'Simulation values environmentRateUmPerYear and dryAirRateUmPerYear (ISO 9223 / EN 1993-5 carbon-steel ladder) in src/content/simulation.ts; docs/science-sources.md §3'
const ELECTROLYTE_RULE =
  'Simulation values noElectrolyteIn (verified primary: NPL Guide No. 5 §3.4) in src/content/simulation.ts'

const GUIDE_EXP1 =
  'cKit Experiment 1 teacher guide pp. 3–8 (proposal §6 table): qualitative steel-wool observations at 15–20 minutes and 24 hours — example outcomes, not kinetics'
const GUIDE_EXP2 =
  'cKit Experiment 2 teacher guide example observations in copper sulfate (proposal §6 table; teacher guide pp. 9–16): Mg rapid with bubbles and copper deposit, Al delayed by its oxide film then reacting, Zn dark/red deposit, Fe reddish copper deposit, Sn slow/subtle change, Pb little visible change'
const GUIDE_EXP3 =
  'cKit Experiment 3 teacher guide illustrative potential differences vs copper in fruit juice (proposal §6 table; teacher guide pp. 17–22); values in simulation.fruitCellGuideV'
const GUIDE_EXP4 =
  'cKit Experiment 4 teacher guide pp. 23–28 (proposal §6 table): representative qualitative observations for soda-can aluminium in six environments — example outcomes, not rates'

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
      {
        id: 'medium',
        label: 'Liquid in the container',
        kind: 'option',
        required: true,
        options: ['water', 'saltWater', 'peroxide', 'peroxideSalt'],
        source: `${GUIDE_EXP1}; virtual containers only — this interface gives no real mixing procedure and none is needed`,
      },
    ],
    channels: [
      {
        id: 'early-observation',
        label: 'Early observation (15–20 minutes)',
        derivation: 'steel-wool-early',
        unit: '—',
        reads: ['medium'],
        source: GUIDE_EXP1,
        assumption: 'Recorded at the early checkpoint: 15 or more simulated minutes (guide interval 15–20 minutes).',
      },
      {
        id: 'late-observation',
        label: 'Later observation (24 hours)',
        derivation: 'steel-wool-late',
        unit: '—',
        reads: ['medium'],
        source: GUIDE_EXP1,
        assumption: 'Recorded at the later checkpoint: 24 simulated hours (1440 minutes). Wording mirrors the guide example.',
      },
    ],
    prediction: {
      id: 'exposure-most-change',
      prompt: 'Which container will show the most change by 24 hours?',
      choices: [
        { id: 'water', text: 'Water' },
        { id: 'saltWater', text: 'Salt water' },
        { id: 'peroxide', text: 'Hydrogen peroxide' },
        { id: 'peroxideSalt', text: 'Hydrogen peroxide + salt water' },
      ],
      grading: { kind: 'medium-most-changed', mediumVar: 'medium' },
      source: `${GUIDE_EXP1}; in the guide example the peroxide+salt wool had darkened and disintegrated by the later look`,
    },
    explanation: [
      {
        id: 'exposure-acme-labels',
        kind: 'single',
        prompt: 'In a corrosion cell, what does ACME stand for?',
        choices: [
          { id: 'acme-correct', text: 'Anode, Cathode, Metallic pathway, Electrolyte' },
          {
            id: 'acme-air',
            text: 'Air, Carbon, Metal, Energy',
            feedback: 'Those words happen to spell ACME, but they are not the cell parts. Think of where oxidation happens, where reduction happens, how electrons travel, and what carries ions.',
          },
          {
            id: 'acme-moisture',
            text: 'Anode, Cathode, Moisture, Electricity',
            feedback: 'Close on the electrodes — but M is the metallic pathway (the metal itself carries electrons), and E is the electrolyte (the liquid carrying ions), not electricity in general.',
          },
        ],
        correctChoiceId: 'acme-correct',
        hint: 'A is where the metal is oxidised. E is the liquid the electrodes sit in.',
        feedbackCorrect: 'Right — anode, cathode, metallic pathway, electrolyte: the four requirements.',
        feedbackIncorrect: 'Not quite — name the electrode pair, the electron path, and the ion path.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-acme-roles',
        kind: 'single',
        prompt: 'On one piece of steel wool in water, where do the anode and cathode reactions happen?',
        choices: [
          {
            id: 'both-on-wool',
            text: 'Both on the wool: iron gives up electrons at anode sites, and oxygen/water takes them at cathode sites.',
          },
          {
            id: 'wool-anode-water-cathode',
            text: 'The wool is the anode and the water is the cathode.',
            feedback: 'The water is the electrolyte, not an electrode. Cathode sites are still on the metal surface — different spots on the same wool can act as anode and cathode.',
          },
          {
            id: 'no-anode',
            text: 'There is no anode or cathode unless two different metals touch.',
            feedback: 'One metal in an electrolyte can still form tiny anode and cathode sites across its surface — that is why a single piece of wool rusts at all.',
          },
        ],
        correctChoiceId: 'both-on-wool',
        hint: 'Rust forms on the wool itself, in patches. Which part supplies the electrons?',
        feedbackCorrect: 'Right — a single corroding metal hosts both reaction sites (ACME on one piece of wool).',
        feedbackIncorrect: 'Not quite — anode and cathode sites both live on the metal surface.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-observation-first',
        kind: 'single',
        prompt: 'Which pairing keeps observation and interpretation separate?',
        choices: [
          {
            id: 'obs-then-interp',
            text: 'Observation: “The salt-water wool turned murky with small particles.” Interpretation: “Dissolved ions helped the corrosion cell run on the wool.”',
          },
          {
            id: 'interp-as-obs',
            text: 'Observation: “Dissolved ions helped the corrosion cell run.” Interpretation: “The wool turned murky with small particles.”',
            feedback: 'That swaps the steps. Murkiness is what you can see and record; ions helping the cell is the explanation built afterwards. Keep what you saw separate from what it means.',
          },
          {
            id: 'see-explained',
            text: 'Observation: “The wool rusted because the electrolyte attacked the cathode.”',
            feedback: '“Because … attacked the cathode” is already an explanation, not something anyone saw. Record the visible change first — colour, particles, bubbles, disintegration — then interpret it with ACME.',
          },
        ],
        correctChoiceId: 'obs-then-interp',
        hint: 'Ask: could a camera record it? Colour, particles, bubbles — yes. Ions and electrons — those are inferred.',
        feedbackCorrect: 'Right — record what changed, then interpret it. Colour and particles are observations; the cell mechanism is the separate interpretation step.',
        feedbackIncorrect: 'Not quite — what you see (observation) comes before what it means (interpretation).',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-conditions-compare',
        kind: 'single',
        prompt: 'At the 24-hour look, which statement matches the guide’s comparison?',
        choices: [
          {
            id: 'pattern-correct',
            text: 'Water and salt water show visible rust; peroxide alone shows no visible rust; peroxide + salt has darkened and disintegrated.',
          },
          {
            id: 'all-rust',
            text: 'All four containers rust about equally by 24 hours.',
            feedback: 'Compare the later observations: peroxide alone showed no visible rust in the guide example, and peroxide+salt had darkened and disintegrated — the conditions clearly differ.',
          },
          {
            id: 'peroxide-fastest',
            text: 'Peroxide alone rusts fastest, because it is the strongest chemical.',
            feedback: 'In the guide example peroxide alone showed little/no visible rust at both looks. “Strongest chemical” is not evidence — compare what was actually observed.',
          },
        ],
        correctChoiceId: 'pattern-correct',
        hint: 'Use your evidence checkpoints: early look first, then the 24-hour look for each liquid.',
        feedbackCorrect: 'Right — that is the guide’s pattern at 24 hours.',
        feedbackIncorrect: 'Not quite — read the two checkpoints container by container.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-electrolyte-ions',
        kind: 'single',
        prompt: 'Why does salt water turn murky with small particles early, while plain water shows little change?',
        choices: [
          {
            id: 'ions-conduct',
            text: 'Dissolved salt adds ions, so the electrolyte carries charge better and the corrosion cell runs more readily.',
          },
          {
            id: 'salt-metal',
            text: 'The salt is a metal that corrodes and sheds the particles.',
            feedback: 'Salt dissolves into ions; it is not corroding metal. The murkiness/particles come from the wool and its corrosion products in a more conductive liquid.',
          },
          {
            id: 'hotter',
            text: 'Salt water gets hotter, which speeds everything up.',
            feedback: 'Temperature is the same comparison condition here — the difference is the dissolved ions making the electrolyte pathway work better.',
          },
        ],
        correctChoiceId: 'ions-conduct',
        hint: 'Think about the E in ACME: what carries charge through the liquid?',
        feedbackCorrect: 'Right — dissolved ions strengthen the electrolyte (ionic) pathway.',
        feedbackIncorrect: 'Not quite — the difference is ionic conduction in the electrolyte.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-oxygen-bubbles',
        kind: 'single',
        prompt: 'The peroxide + salt container shows an extensive early reaction with fizzing/bubbles. What can you conclude from the bubbles?',
        choices: [
          {
            id: 'bubbles-not-proof',
            text: 'Bubbles alone do not prove hydrogen: peroxide can release oxygen bubbles, and not every bubble is hydrogen. The wool darkening/disintegrating is the corrosion evidence.',
          },
          {
            id: 'hydrogen',
            text: 'The bubbles prove hydrogen gas is being made.',
            feedback: 'An observed bubble is not an identification. The guide notes peroxide may produce oxygen bubbles — judge corrosion from the wool (darkened/disintegrated), not from fizz alone.',
          },
          {
            id: 'oxygen-irrelevant',
            text: 'Oxygen plays no part; corrosion is only about liquid touching metal.',
            feedback: 'Rust needs oxygen as well as water/electrolyte — oxygen availability is one reason conditions differ. The cathode reaction consumes oxygen at the metal surface.',
          },
        ],
        correctChoiceId: 'bubbles-not-proof',
        hint: 'Distinguish an observed bubble from the explanation of it. What does rusting need besides liquid?',
        feedbackCorrect: 'Right — bubbles are an observation to explain, not a label. And oxygen matters for rusting.',
        feedbackIncorrect: 'Not quite — do not label every bubble hydrogen, and oxygen plays a real part.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-protect-choice',
        kind: 'single',
        prompt: 'A fictional steel bracket on a harbour wall is often wet with salty spray. Using only this experiment’s model, which choice is best justified?',
        choices: [
          {
            id: 'protect-dry-barrier',
            text: 'Keep it as dry as practical (shelter and drainage) and keep a sound barrier coating intact — both starve the corrosion cell by blocking the electrolyte pathway. (Game model only, not engineering advice for a real fitting.)',
          },
          {
            id: 'protect-shiny',
            text: 'Choose the shiniest, toughest-looking coating — a hard-looking surface is what stops rust.',
            feedback: 'Appearance is not the mechanism. In this model a coating helps only while it blocks the electrolyte path; a scratched or failed coating lets the cell restart at the break. Judge a barrier by whether it stays intact, not by shine.',
          },
          {
            id: 'protect-more-salt',
            text: 'Keep the bracket regularly wet with salt water — salty conditions protect steel.',
            feedback: 'Your trial evidence says the opposite: dissolved ions strengthen the electrolyte, and the salt-water wool was murky early and visibly rusty by the later look. More electrolyte contact feeds the cell.',
          },
        ],
        correctChoiceId: 'protect-dry-barrier',
        hint: 'Think ACME: which choices remove, or block, the electrolyte pathway?',
        feedbackCorrect: 'Right — in the ACME model there is no cell without the electrolyte pathway, so staying dry or keeping an intact barrier starves it. A real coastal fitting would still need proper engineering assessment: coating systems, inspection and standards beyond this game.',
        feedbackIncorrect: 'Not quite — protect by removing or blocking electrolyte contact, not by appearance or by adding salt water.',
        source: GUIDE_EXP1,
      },
      {
        id: 'exposure-limits',
        kind: 'single',
        prompt: 'What is the honest conclusion from this virtual comparison?',
        choices: [
          {
            id: 'qualitative',
            text: 'Conditions affected visible change in this comparison; exact rates would need real measurements — these are qualitative guide observations, not universal kinetics.',
          },
          {
            id: 'always-stops',
            text: 'Peroxide always stops rust, in any real container, forever.',
            feedback: 'The guide example showed no visible rust for peroxide alone in that setup. One example does not make a universal claim — concentrations and conditions vary.',
          },
          {
            id: 'double-rate',
            text: 'Salt water corrodes at exactly twice the rate of plain water.',
            feedback: 'No rates were measured here — inventing a precise multiple is fictitious precision. Compare the qualitative observations instead.',
          },
        ],
        correctChoiceId: 'qualitative',
        hint: 'Check what was actually recorded: words at two checkpoints, not numbers.',
        feedbackCorrect: 'Right — a qualitative comparison, honestly bounded.',
        feedbackIncorrect: 'Not quite — stay inside what the comparison actually showed.',
        source: GUIDE_EXP1,
      },
    ],
    sources: [GUIDE_EXP1],
    assumptions: [
      'Identical virtual steel-wool containers under the same conditions except the liquid (water; salt water; hydrogen peroxide; hydrogen peroxide with salt) — the guide’s comparison setup.',
      'Checkpoint observations reproduce the guide example pattern (teacher guide pp. 3–8); they are not fixed outcomes for every real sample and not corrosion kinetics. No corrosion rate, percentage or forecast is modelled for this experiment.',
      'Virtual bench only: this interface gives no real-world mixing procedure and none is needed — the peroxide+salt container exists only here.',
      'Simulated time is a teaching clock: the early look needs 15+ simulated minutes (guide interval 15–20), the later look 24 simulated hours (1440 minutes).',
      'ACME is a simplified model: on corroding steel, anode and cathode sites are distributed across the surface.',
      'The protective-choice question applies the model to a fictional coastal fitting (reduce wetting or keep an intact barrier). It is a classroom simplification, not engineering advice for real steelwork.',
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
        id: 'sample',
        label: 'Can sample surface',
        kind: 'option',
        required: true,
        options: ['lined', 'bare', 'damaged'],
        source: `${GUIDE_EXP4}; the polymer liner is the can's applied internal coating and the bare sample is the liner-removed control (guide trials). The scratched 'damaged' sample is a labelled model extension for barrier breaks, not a guide observation`,
      },
      {
        id: 'environment',
        label: 'Environment',
        kind: 'option',
        required: true,
        options: ['water', 'cola', 'vinegar', 'strongAcid', 'strongBase', 'copperSulfateSalt'],
        source: `${GUIDE_EXP4}; virtual environments only — no concentrations or mixing quantities are given or needed`,
      },
    ],
    channels: [
      {
        id: 'reaction-observation',
        label: 'What happens to the aluminium',
        derivation: 'polycoat-reaction',
        unit: '—',
        reads: ['sample', 'environment'],
        source: GUIDE_EXP4,
        assumption: 'Recorded at the trial run under comparable simulated conditions; the guide table gives representative outcomes, so no checkpoint time-dependence is modelled.',
      },
    ],
    prediction: {
      id: 'polycoat-most-vigorous',
      prompt: 'With the polymer liner removed (bare aluminium), which environment will make it react most vigorously?',
      choices: [
        { id: 'water', text: 'Water' },
        { id: 'cola', text: 'Cola' },
        { id: 'vinegar', text: 'Vinegar' },
        { id: 'strongAcid', text: 'Strong acid' },
        { id: 'strongBase', text: 'Strong base' },
        { id: 'copperSulfateSalt', text: 'Copper sulfate + salt' },
      ],
      grading: { kind: 'choice-in', choiceIds: ['strongAcid', 'strongBase'] },
      source: `${GUIDE_EXP4}; vigorous bubbling reaction in strong acid and strong base alike (amphoteric aluminium)`,
    },
    explanation: [
      {
        id: 'polycoat-oxide-water',
        kind: 'single',
        prompt: 'Bare aluminium in plain water showed little detectable reaction. Why?',
        choices: [
          {
            id: 'oxide-film',
            text: 'A thin natural aluminium oxide film on the surface (passivation) shields the metal in plain water.',
          },
          {
            id: 'never-reacts',
            text: 'Aluminium cannot react with water or anything dissolved in it, ever.',
            feedback: 'Your other trials disprove “ever”: strong acid, strong base and copper sulfate all attacked the same bare aluminium. In plain water the oxide film holds — change the environment and it does not.',
          },
          {
            id: 'liner-water',
            text: 'The polymer liner was protecting it in the water trial.',
            feedback: 'That sample was bare — the liner had been removed. Plain-water protection here is aluminium’s own oxide film, which is a different layer from the applied polymer (next question).',
          },
        ],
        correctChoiceId: 'oxide-film',
        hint: 'The sample was bare, yet calm in water. What invisible-to-the-eye layer does aluminium grow itself?',
        feedbackCorrect: 'Right — passivation: aluminium’s own thin oxide film shields it in plain water.',
        feedbackIncorrect: 'Not quite — think about the film aluminium grows on itself, not the applied liner.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-oxide-vs-polymer',
        kind: 'single',
        prompt: 'The oxide film and the polymer liner both protect aluminium. How do they differ?',
        choices: [
          {
            id: 'layers-differ',
            text: 'The oxide is a thin natural film the aluminium grows itself; the polymer liner is an applied plastic coating from making the can.',
          },
          {
            id: 'layers-same',
            text: 'They are the same layer: the polymer liner is just the oxide with a different name.',
            feedback: 'Different origins, different materials: the oxide grows on exposed aluminium (even a bare sample has it), while the liner is manufactured plastic applied inside the can. Removing the liner leaves the oxide behind.',
          },
          {
            id: 'liner-natural',
            text: 'The polymer liner grows naturally on aluminium; the oxide is painted on at the factory.',
            feedback: 'Backwards: oxide is the natural growth; polymer liner is the factory-applied plastic. That is why the bare control still shows passivation in water.',
          },
        ],
        correctChoiceId: 'layers-differ',
        hint: 'One layer aluminium makes itself; the other is put there when the can is made.',
        feedbackCorrect: 'Right — natural oxide passivation versus an applied polymer barrier: two different protections.',
        feedbackIncorrect: 'Not quite — keep the natural film and the applied plastic separate.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-observation-first',
        kind: 'single',
        prompt: 'Which of these is a pure observation from the trials — something you could actually see?',
        choices: [
          {
            id: 'obs-dulled',
            text: '“The bare sample in vinegar dulled slightly.”',
          },
          {
            id: 'obs-oxide-gone',
            text: '“The vinegar dissolved away the oxide film.”',
            feedback: 'That is an interpretation, not something anyone saw: the film is far too thin to watch dissolving. You infer it afterwards — from the slow dulling plus what strong liquids do. Record the dull first, explain second.',
          },
          {
            id: 'obs-hydrogen-seen',
            text: '“Hydrogen gas bubbled off the strong-acid sample.”',
            feedback: 'You saw vigorous bubbling; naming the gas hydrogen is the (correct) interpretation built on the chemistry. Keep the seen bubbling and the inferred gas as separate steps.',
          },
        ],
        correctChoiceId: 'obs-dulled',
        hint: 'Ask: could a camera record it? Dulling and colour — yes. Films dissolving and gas identity — inferred.',
        feedbackCorrect: 'Right — observations first (dulling, bubbling, coating), interpretation second (oxide, hydrogen, deposition).',
        feedbackIncorrect: 'Not quite — only what your eyes/camera could record counts as the observation.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-mild-slow',
        kind: 'single',
        prompt: 'In cola and vinegar the bare sample changed slowly and subtly. What does “slow” mean here?',
        choices: [
          {
            id: 'slow-disturb',
            text: 'The weak acids slowly disturb the oxide film, so change creeps rather than bursts — slower is not the same as “never”.',
          },
          {
            id: 'no-effect',
            text: 'Cola and vinegar do nothing at all to aluminium.',
            feedback: 'The guide observations record a slow, subtle change — an effect, just a gradual one. “Little detectable” (water) and “slow/subtle” (cola/vinegar) are different results.',
          },
          {
            id: 'sugar-reacts',
            text: 'The sugar in cola is what attacks the aluminium.',
            feedback: 'Vinegar has no sugar yet shows the same slow change — the common factor is weak acidity disturbing the oxide film, not sugar.',
          },
        ],
        correctChoiceId: 'slow-disturb',
        hint: 'Compare the three mild liquids: water (little detectable), cola and vinegar (slow/subtle).',
        feedbackCorrect: 'Right — weak acids disturb passivation slowly; the film slows attack instead of stopping it forever.',
        feedbackIncorrect: 'Not quite — slow/subtle change was actually observed; it is not “nothing”.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-amphoteric',
        kind: 'single',
        prompt: 'Both strong acid and strong base attacked the aluminium vigorously. What does that tell you?',
        choices: [
          {
            id: 'amphoteric',
            text: 'Aluminium (and its oxide) is amphoteric: strong acid and strong base can both break down its protection and react with the metal.',
          },
          {
            id: 'acids-only',
            text: 'Only acids can attack metals, so the strong-base result must have been a mistake.',
            feedback: 'Both strong trials bubbled vigorously in the guide observations — that is the amphoteric pattern to explain, not an error to discard. Bases attack aluminium too.',
          },
          {
            id: 'base-nothing',
            text: 'Strong base protects aluminium the way water does.',
            feedback: 'The strong-base trial was vigorous, with bubbling and possible heat — the opposite of protected. Only the mild environments were calm.',
          },
        ],
        correctChoiceId: 'amphoteric',
        hint: 'The same metal, attacked from both ends of the pH scale.',
        feedbackCorrect: 'Right — amphoteric aluminium is attacked in strong acid and in strong base alike.',
        feedbackIncorrect: 'Not quite — both extremes attacked it; that two-sided attack is the point.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-hydrogen',
        kind: 'single',
        prompt: 'The strong acid/base samples fizzed vigorously with bubbles. What is the gas?',
        choices: [
          {
            id: 'hydrogen',
            text: 'Hydrogen gas, produced as the aluminium itself reacts once its oxide protection is gone.',
          },
          {
            id: 'oxygen',
            text: 'Oxygen bubbles split from the water by the reaction.',
            feedback: 'Bubbles are not automatically oxygen. Here the bubbling is hydrogen released as aluminium reacts in strong acid/base (as in Experiment 1, judge the gas by the chemistry, not by the fizz alone).',
          },
          {
            id: 'steam',
            text: 'Steam, because the samples boiled.',
            feedback: 'Possible warmth was noted, not boiling — and steam would condense, not stream steadily as bubbles. The sustained bubbling is hydrogen from the aluminium reacting.',
          },
        ],
        correctChoiceId: 'hydrogen',
        hint: 'The metal is being consumed in strong acid/base. What gas do metals like this release as they react?',
        feedbackCorrect: 'Right — vigorous bubbling in the strong trials is hydrogen gas from the reacting aluminium.',
        feedbackIncorrect: 'Not quite — the sustained bubbles are hydrogen produced by the reacting metal.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-liner-remains',
        kind: 'single',
        prompt: 'In the strong trials with a liner, the polymer film could be left behind as the sample reacted. Why?',
        choices: [
          {
            id: 'polymer-resists',
            text: 'The polymer resists those liquids while the aluminium beneath/around it reacts away, so the film remains — a barrier only protects while it separates metal from liquid.',
          },
          {
            id: 'liner-dissolves-first',
            text: 'The liner dissolves first and the aluminium reacts only afterwards.',
            feedback: 'Backwards: the guide pattern is the opposite — aluminium reacts vigorously and can be left as a bare polymer film. The polymer is the survivor here.',
          },
          {
            id: 'liner-stronger-metal',
            text: '“Left behind” means the liner became a stronger metal than aluminium.',
            feedback: 'The liner stays plastic film; it does not turn into metal. What changed is the aluminium around it reacted away, exposing the film that was already there.',
          },
        ],
        correctChoiceId: 'polymer-resists',
        hint: 'Which material survives strong acid/base better in this comparison — aluminium or the polymer film?',
        feedbackCorrect: 'Right — the polymer remains while aluminium reacts; barriers protect only where they stay intact.',
        feedbackIncorrect: 'Not quite — the aluminium reacts away; the resistant polymer film is what remains.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-copper-not-rust',
        kind: 'single',
        prompt: 'In copper sulfate + salt, the bare sample gained a reddish-brown coating. What is it?',
        choices: [
          {
            id: 'copper-deposit',
            text: 'Deposited copper metal from the copper sulfate — not rust. The sample is aluminium; rust is an iron corrosion product.',
          },
          {
            id: 'aluminium-rust',
            text: 'Aluminium rust, proving aluminium rusts just like iron.',
            feedback: 'Rust is specifically iron oxide. This sample contains no iron — the reddish coating is copper deposited from the solution as the aluminium reacts. Corrosion is not always rust.',
          },
          {
            id: 'paint-film',
            text: 'The polymer liner showing through, stained by the liquid.',
            feedback: 'That trial was bare aluminium — no liner. The coating grew during the trial from the copper sulfate, which is deposited copper metal.',
          },
        ],
        correctChoiceId: 'copper-deposit',
        hint: 'Where could a reddish-brown metal coating come from, if the sample itself has no iron?',
        feedbackCorrect: 'Right — deposited copper, visually separate from rust; aluminium does not form iron rust.',
        feedbackIncorrect: 'Not quite — no iron, no rust: the coating is copper deposited from the solution.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-not-just-ph',
        kind: 'single',
        prompt: 'Copper sulfate + salt is neither a strong acid nor a strong base, yet the bare sample reacted and gained copper. What does that warn against?',
        choices: [
          {
            id: 'ph-not-everything',
            text: 'pH strength alone does not decide every outcome — deposition chemistry can attack and coat a metal in a mild, salty solution too.',
          },
          {
            id: 'strongest-always',
            text: 'Only the strongest acid or base can ever affect a metal; mild solutions are always harmless.',
            feedback: 'Copper sulfate + salt is the counterexample in your own trials: not strongly acidic/basic, yet the bare aluminium reacted and was coated with copper.',
          },
          {
            id: 'salt-inert',
            text: 'Salts in solution are always inert and never take part in reactions.',
            feedback: 'Here the salt solution supplied the copper ions that deposited on the aluminium. Dissolved substances participate — ions are reactants, not spectators by default.',
          },
        ],
        correctChoiceId: 'ph-not-everything',
        hint: 'Rank the six again: which mild liquid still attacked bare aluminium?',
        feedbackCorrect: 'Right — environment chemistry matters beyond pH strength; copper-sulfate deposition is its own route.',
        feedbackIncorrect: 'Not quite — a mild salt solution reacted too; pH alone does not predict everything.',
        source: GUIDE_EXP4,
      },
      {
        id: 'polycoat-protect-panel',
        kind: 'single',
        prompt: 'A fictional aluminium panel will live outdoors in water and salty spray. Using this experiment’s model, which plan is best justified?',
        choices: [
          {
            id: 'protect-intact-maintain',
            text: 'Rely on an intact barrier coating (and the oxide beneath it), inspect it, and repair breaks — protection lasts only where the barrier stays continuous. (Game model, not engineering advice.)',
          },
          {
            id: 'protect-once-forever',
            text: 'Apply any coating once; afterwards the panel is protected forever, whatever happens to the surface.',
            feedback: 'The liner trials show the limit: protection works while the layer separates metal from liquid. Scratches and breaks reopen the path — continuity and maintenance are the point.',
          },
          {
            id: 'protect-bare-fine',
            text: 'Leave it bare: aluminium’s oxide means environments never matter.',
            feedback: 'Bare aluminium was calm only in plain water. Cola/vinegar dulled it slowly, strong acid/base attacked it vigorously, and copper sulfate coated it — outdoors means salty wet exposure, where a bare surface is not the justified choice.',
          },
        ],
        correctChoiceId: 'protect-intact-maintain',
        hint: 'Which plan keeps a barrier between metal and salty water — and keeps checking that barrier?',
        feedbackCorrect: 'Right — intact barrier plus upkeep keeps the electrolyte off the metal; breaks are where attack restarts. Real panels need standards-based coating systems beyond this game.',
        feedbackIncorrect: 'Not quite — protection depends on a continuous barrier that is maintained, not on one application or on bare metal.',
        source: GUIDE_EXP4,
      },
    ],
    sources: [GUIDE_EXP4],
    assumptions: [
      'Soda-can aluminium with its polymer liner (as supplied) versus a bare, liner-removed control, compared across the guide’s six environments (water; cola; vinegar; strong acid; strong base; copper sulfate with salt).',
      'Observations reproduce the guide’s representative outcomes (teacher guide pp. 23–28); they are example results under comparable conditions, not rates, mass losses or guarantees for every sample.',
      'Virtual bench only: the interface gives no concentrations, quantities or mixing/handling procedure, and strong acid/base reactions (bubbling, possible heat, hydrogen) are shown as observations to interpret, never as a physical reenactment.',
      '“Strong acid”/“Strong base” are the guide’s HCl/NaOH environments named generically; no concentration is modelled.',
      'Guide trials are the lined and bare samples. The scratched “damaged” sample is a separate, clearly labelled model extension (barrier break), modelled qualitatively as bare-like attack at the break with the liner intact elsewhere; its outcomes are not guide observations.',
      'The protective-choice item and the bench panel-inspection strip are simplified classroom transfer models, not engineering advice or structural safety judgements.',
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
