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
import type { ExperimentDefinition } from './types'

const ELECTROLYTE_RULE =
  'Simulation values noElectrolyteIn (verified primary: NPL Guide No. 5 §3.4) in src/content/simulation.ts'

const GUIDE_EXP1 =
  'cKit Experiment 1 teacher guide pp. 3–8 (proposal §6 table): qualitative steel-wool observations at 15–20 minutes and 24 hours — example outcomes, not kinetics'
const GUIDE_EXP1_PROCEDURE = 'cKit Exp. 1 procedure p. 4'
const GUIDE_EXP2 =
  'cKit Experiment 2 teacher guide example observations in copper sulfate (proposal §6 table; teacher guide pp. 9–16): Mg rapid with bubbles and copper deposit, Al delayed by its oxide film then reacting, Zn dark/red deposit, Fe reddish copper deposit, Sn slow/subtle change, Pb little visible change'
const GUIDE_EXP3 =
  'cKit Experiment 3 teacher guide illustrative potential differences vs copper in fruit juice (proposal §6 table; teacher guide pp. 17–22); values in simulation.fruitCellGuideV'
const GUIDE_EXP4 =
  'cKit Experiment 4 teacher guide pp. 23–28 (proposal §6 table): representative qualitative observations for soda-can aluminium in six environments — example outcomes, not rates'
const GUIDE_EXP5 =
  'cKit Experiment 5 teacher guide pp. 29–32 (proposal §6): dark silver-sulfide tarnish becomes less visible and the silver looks brighter when aluminium touches it in the warm electrolyte, while the aluminium can darken; the noncontact control keeps the tarnish'
const GUIDE_EXP6 =
  'cKit Experiment 6 teacher guide pp. 33–38 (proposal §6): a silver-coloured zinc coating forms on a copper penny under external power when zinc is the positive anode and the penny is the negative cathode; reversed polarity prevents the intended coating on the penny, hydrogen bubbles may occur, and prolonged plating can look duller in the guide example'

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
      {
        id: 'initial-look',
        label: 'What you noticed at the start',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['medium'],
        lookId: 'initial',
        source: 'Learner observation at the initial look (cKit Exp. 1 procedure step 5). The guide prints no example for this look, so nothing is shown or checked against a reference.',
      },
      {
        id: 'five-minute-look',
        label: 'What you noticed at 5 minutes',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['medium'],
        lookId: 'five-minutes',
        source: 'Learner observation at the 5-minute look (cKit Exp. 1 procedure step 6). The guide prints no example for this look, so nothing is shown or checked against a reference.',
      },
      {
        id: 'fifteen-twenty-look',
        label: 'What you noticed at 15–20 minutes',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['medium'],
        lookId: 'fifteen-twenty',
        source: 'Learner observation at the 15–20-minute look (cKit Exp. 1 procedure step 6; student question 1, p. 7: "Note signs of chemical reaction or change after 5 minutes and after 20 minutes"). Written before the guide example for this look is shown, and never checked against it.',
      },
    ],
    prediction: {
      id: 'exposure-most-change',
      // Asks about the required 15–20-minute look: the 24-hour look is optional (cKit Exp. 1 procedure step 7).
      prompt: 'Which container will show the most change by the 15–20-minute look?',
      choices: [
        { id: 'water', text: 'Water' },
        { id: 'saltWater', text: 'Salt water' },
        { id: 'peroxide', text: 'Hydrogen peroxide' },
        { id: 'peroxideSalt', text: 'Hydrogen peroxide + salt' },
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
    looks: [
      { id: 'initial', label: 'Initial look', minutes: 0, noReference: true, source: `${GUIDE_EXP1_PROCEDURE} step 5` },
      { id: 'five-minutes', label: '5-minute look', minutes: 5, noReference: true, source: `${GUIDE_EXP1_PROCEDURE} step 6` },
      { id: 'fifteen-twenty', label: '15–20-minute look', minutes: 15, maxMinutes: 20, source: `${GUIDE_EXP1_PROCEDURE} step 6; example observations p. 4` },
      { id: 'overnight', label: '24-hour look (optional)', minutes: 1440, optional: true, source: `${GUIDE_EXP1_PROCEDURE} step 7 (optional); example observations p. 4` },
    ],
    completion: {
      conditions: [
        { id: 'water', label: 'Water', match: { medium: 'water' }, evidence: [{ kind: 'learner-note', channelId: 'initial-look' }, { kind: 'learner-note', channelId: 'five-minute-look' }, { kind: 'learner-note', channelId: 'fifteen-twenty-look', fromRulesVersion: 2 }, { kind: 'reading', channelId: 'early-observation', lookId: 'fifteen-twenty' }, { kind: 'reading', channelId: 'late-observation', lookId: 'overnight', optional: true }] },
        { id: 'saltWater', label: 'Salt water', match: { medium: 'saltWater' }, evidence: [{ kind: 'learner-note', channelId: 'initial-look' }, { kind: 'learner-note', channelId: 'five-minute-look' }, { kind: 'learner-note', channelId: 'fifteen-twenty-look', fromRulesVersion: 2 }, { kind: 'reading', channelId: 'early-observation', lookId: 'fifteen-twenty' }, { kind: 'reading', channelId: 'late-observation', lookId: 'overnight', optional: true }] },
        { id: 'peroxide', label: 'Hydrogen peroxide', match: { medium: 'peroxide' }, evidence: [{ kind: 'learner-note', channelId: 'initial-look' }, { kind: 'learner-note', channelId: 'five-minute-look' }, { kind: 'learner-note', channelId: 'fifteen-twenty-look', fromRulesVersion: 2 }, { kind: 'reading', channelId: 'early-observation', lookId: 'fifteen-twenty' }, { kind: 'reading', channelId: 'late-observation', lookId: 'overnight', optional: true }] },
        { id: 'peroxideSalt', label: 'Hydrogen peroxide + salt', match: { medium: 'peroxideSalt' }, evidence: [{ kind: 'learner-note', channelId: 'initial-look' }, { kind: 'learner-note', channelId: 'five-minute-look' }, { kind: 'learner-note', channelId: 'fifteen-twenty-look', fromRulesVersion: 2 }, { kind: 'reading', channelId: 'early-observation', lookId: 'fifteen-twenty' }, { kind: 'reading', channelId: 'late-observation', lookId: 'overnight', optional: true }] },
      ],
      explanation: 'required',
      // Rules version 2 (owner ruling, 23 Dec 2026): a learner note at the
      // 15–20-minute look, written before the guide example (cKit Exp. 1
      // student question 1, p. 7). Only trials stamped with version 2 need it;
      // older, unstamped trials keep version 1 rules, so no completed or
      // mastered record goes back to attempted.
      rulesVersion: 2,
      source: `${GUIDE_EXP1_PROCEDURE}: four cups (water; salt water; 3% peroxide; peroxide + salt), initial observations, then after 5 minutes and after 15 or 20 minutes; overnight is optional. Student question 1 (p. 7) asks for observations after 5 and after 20 minutes`,
      gaps: [
        'The guide prints no example observation for the initial or 5-minute looks (its photos are labelled initial, 10 and 20 minutes). Those looks are the learner\'s own notes; the bench shows no reference for them.',
      ],
    },
    sources: [GUIDE_EXP1],
    assumptions: [
      'Identical virtual steel-wool containers under the same conditions except the liquid (water; salt water; hydrogen peroxide; hydrogen peroxide with salt) — the guide’s comparison setup.',
      'Checkpoint observations reproduce the guide example pattern (teacher guide pp. 3–8); they are not fixed outcomes for every real sample and not corrosion kinetics. No corrosion rate, percentage or forecast is modelled for this experiment.',
      'Virtual bench only: this interface gives no real-world mixing procedure and none is needed — the peroxide+salt container exists only here.',
      'Simulated time is a teaching clock: the early look needs 15+ simulated minutes (guide interval 15–20), the later look 24 simulated hours (1440 minutes).',
      'ACME is a simplified model: on corroding steel, anode and cathode sites are distributed across the surface.',
      'The protective-choice question applies the model to a fictional coastal fitting (reduce wetting or keep an intact barrier). It is a classroom simplification, not engineering advice for real steelwork.',
    ],
    challengeLink: {
      challengeId: 'pier-protection',
      openLabel: 'Try the pier decision',
      relationship:
        'The pier decision in the town uses this lab’s idea: rust needs water and air touching the steel. You choose how to protect the steel legs of the Rusting Pier in the sea. It uses no numbers from this lab.',
      separateAssumptions: [
        'The decision is a simplified classroom model of protecting steel in seawater (docs/science-sources.md §7 and Topics 3–5). It shows no real corrosion rates, sizes or costs, and it needs educator review.',
        'The decision’s result is recorded on its own and never changes this lab’s observations or completion.',
      ],
    },
  },
  {
    experimentId: 'mr-copper-miss-sulfate',
    // C07: the explanation ranks all six metals (and its hint states the order), so it
    // opens only after every metal has been observed — no reference order before comparison.
    explainAfterAllConditions: true,
    // The specimen source is the guide's copper-sulfate activity order — deliberately
    // not a seawater galvanic-series source: this ranking belongs to displacement in
    // copper sulfate, a different condition and purpose from marine galvanic coupling.
    variables: [
      {
        id: 'specimenMetal',
        label: 'Metal specimen',
        kind: 'metal',
        required: true,
        // Alphabetical by name (aluminium, iron/steel, lead, magnesium, tin,
        // zinc), never the activity order: the order is the learner's
        // discovery and is revealed only after all six are observed (V3.1).
        options: ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn'],
        source: GUIDE_EXP2,
      },
    ],
    channels: [
      {
        id: 'displacement',
        label: 'What happens in the copper sulfate',
        derivation: 'displacement-expectation',
        unit: '—',
        reads: ['specimenMetal'],
        source: GUIDE_EXP2,
        assumption:
          'Guide example outcomes in copper sulfate solution (teacher guide pp. 9–16): Mg rapid with bubbles and a reddish copper deposit; Al delayed behind its oxide film, then depositing copper as the blue fades; Zn dark/red deposit; Fe reddish copper deposit; Sn slow, subtle and cloudy; Pb little visible change in the guide interval. “How fast” stays qualitative — no times or rates are quantified, and observed speed is not the activity order (aluminium is the passivation case).',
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
        id: 'displacement-redox',
        kind: 'single',
        prompt: 'Copper metal appears on the specimen. What is happening on each side?',
        choices: [
          {
            id: 'both-change',
            text: 'The specimen metal is oxidised: it loses electrons and dissolves into the solution as ions. The copper ions gain those electrons (reduction) and are deposited as copper metal on the specimen.',
          },
          {
            id: 'copper-alone',
            text: 'The copper ions gain electrons from the solution itself and turn into metal; the specimen metal does nothing.',
            feedback: 'Electrons have to come from somewhere — here they come from the specimen metal, which is oxidised (dissolves) as the copper is deposited. If the specimen did nothing, no copper would appear.',
          },
          {
            id: 'electrons-swim',
            text: 'Electrons travel through the blue solution from the specimen to the copper ions.',
            feedback: 'Electrons do not swim through the solution: at the metal surface the specimen hands electrons to copper ions where they meet. In the liquid, ions carry the charge — electrons stay in the metal and at its surface.',
          },
        ],
        correctChoiceId: 'both-change',
        hint: 'One side loses electrons, the other gains them. Which side is disappearing into the solution?',
        feedbackCorrect: 'Right — displacement is a handover: the specimen is oxidised (loses electrons, dissolves as ions) and copper ions are reduced (gain electrons, deposit as metal).',
        feedbackIncorrect: 'Not quite — the specimen supplies the electrons; copper ions take them at the surface and deposit.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-blue-fade',
        kind: 'single',
        prompt: 'With aluminium, after its delayed start, the blue colour gradually fades. What does the fading tell you?',
        choices: [
          {
            id: 'ions-leave',
            text: 'The blue is dissolved copper ions. As they deposit onto the specimen as copper metal, fewer remain dissolved — so the blue fades.',
          },
          {
            id: 'bleach',
            text: 'The aluminium bleaches the solution, like a dye remover.',
            feedback: 'Nothing is bleaching the solution. The colour belongs to the dissolved copper ions themselves: as they leave the solution to become the deposit, the blue weakens.',
          },
          {
            id: 'evaporates',
            text: 'The copper sulfate solution is evaporating away.',
            feedback: 'Evaporation would concentrate what remains, not fade it — and no heating is happening. The blue fades because copper ions are leaving the solution as metal on the specimen.',
          },
        ],
        correctChoiceId: 'ions-leave',
        hint: 'What gives copper sulfate solution its blue colour — and where does that copper end up?',
        feedbackCorrect: 'Right — fading blue means dissolved copper ions are leaving the solution (deposited as copper metal on the specimen). Colour is evidence of what the ions are doing.',
        feedbackIncorrect: 'Not quite — the blue belongs to dissolved copper ions; fading tracks them leaving the solution as deposit.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-al-delay',
        kind: 'single',
        prompt: 'Aluminium sits second in the activity order, yet magnesium looked faster. How can both be true?',
        choices: [
          {
            id: 'film-delays',
            text: 'Activity order is about tendency to react; observed speed also depends on the surface. Aluminium’s own oxide film delays its start (passivation), even though the metal underneath is highly reactive.',
          },
          {
            id: 'fastest-most-active',
            text: 'The fastest-looking metal must be the most reactive, so aluminium really belongs lower in the order.',
            feedback: 'Observed speed and activity are different measures. Magnesium visibly starts fastest; aluminium is held back by its oxide film first — that delay is passivation, not low activity.',
          },
          {
            id: 'al-below-zinc',
            text: 'Aluminium is actually below zinc in the order, and its deposit came from something else.',
            feedback: 'The guide places aluminium second, above zinc. Its later reaction is the film being got through — the position stays, the start is delayed.',
          },
        ],
        correctChoiceId: 'film-delays',
        hint: 'Two different questions: how reactive is the metal, and how fast does change show? What coats aluminium before it can react?',
        feedbackCorrect: 'Right — intrinsic activity (order) is not observed rate. Passivation delays aluminium’s visible start without moving it down the order.',
        feedbackIncorrect: 'Not quite — separate “how reactive” (order) from “how fast it shows”: aluminium’s oxide film delays the showing.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-fe-not-rust',
        kind: 'single',
        prompt: 'Iron comes out coated reddish-brown, and a learner calls the coating rust. What is wrong with that?',
        choices: [
          {
            id: 'copper-not-rust',
            text: 'The coating is copper metal deposited from the solution while the iron dissolves beneath it. Rust is iron oxide from corrosion in air/water — this coating arrived from the copper sulfate.',
          },
          {
            id: 'always-rust',
            text: 'Nothing is wrong: iron in a liquid always rusts reddish-brown.',
            feedback: 'Iron in water can rust, but here the solution supplies copper ions and the coating grows as the iron underneath dissolves. The same reddish metal appears on magnesium and zinc too — it came from the solution.',
          },
          {
            id: 'iron-became-copper',
            text: 'The iron itself turned into copper where it touched the solution.',
            feedback: 'Metals do not transmute in a beaker. Iron atoms leave the surface as ions; copper atoms arrive from the solution and build the coating. The specimen under the coating is being consumed, not converted.',
          },
        ],
        correctChoiceId: 'copper-not-rust',
        hint: 'Where could a reddish-brown metal coating come from? What is the blue solution full of?',
        feedbackCorrect: 'Right — deposited copper, a displacement coating — not rust. The iron is dissolving (oxidised) underneath it.',
        feedbackIncorrect: 'Not quite — the reddish coating is copper deposited from the solution as the iron dissolves beneath.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-sn-pb-boundary',
        kind: 'single',
        prompt: 'Tin changed slowly and the solution clouded; lead showed little visible change in the guide interval. What is the honest reading?',
        choices: [
          {
            id: 'near-copper-rate',
            text: 'Both sit just above copper in the guide’s activity order. Slow/subtle (tin) and little-visible-in-this-interval (lead) describe observed rate — not a place below copper.',
          },
          {
            id: 'lead-below',
            text: 'Lead showed nothing, so lead must sit below copper and can never displace it.',
            feedback: 'A short interval with little visible change is a rate observation, not a position proof. The guide order places lead just above copper; “little seen in this interval” is the honest claim — and it is not the same as “below copper”.',
          },
          {
            id: 'tin-thick-copper',
            text: 'Tin’s cloudiness is a thick copper coating forming, like magnesium’s deposit.',
            feedback: 'Cloudy solution is not a coating: the guide describes tin as slow and subtle with little obvious deposit. Cloudiness is its own observation — do not relabel it as a copper layer.',
          },
        ],
        correctChoiceId: 'near-copper-rate',
        hint: 'Compare position in the order with speed of visible change. What did the guide actually claim for tin and lead?',
        feedbackCorrect: 'Right — near the copper boundary, small differences show up as rate differences. Keep “little visible in this interval” separate from “below copper”.',
        feedbackIncorrect: 'Not quite — tin and lead sit just above copper in the guide order; what differs here is observed rate in the interval.',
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
        // C08: the guide's reference order lists tin above lead, but in the guide
        // interval both show little visible change near the copper boundary (see
        // 'displacement-sn-pb-boundary': a rate observation, not a position). The
        // learner's evidence cannot separate them, so either order is accepted;
        // the feedback still states the reference order.
        equivalentGroups: [['sn', 'pb']],
        hint: 'Start with the metal that reacted fastest. Then think about aluminium: did it start late because it is less active, or because of its oxide film?',
        feedbackCorrect:
          'Right — your order fits the evidence. The cKit guide’s reference order is Mg, Al, Zn, Fe, Sn, Pb against copper. Aluminium sits second even though its oxide film delays the visible reaction. Tin and lead changed so little here that your bench cannot separate them; the guide lists tin first.',
        feedbackIncorrect: 'Not quite — magnesium is most reactive, then aluminium (delayed by its oxide film), zinc, iron, tin, and lead last of the six.',
        source: GUIDE_EXP2,
      },
      {
        id: 'displacement-not-seawater',
        kind: 'single',
        prompt: 'Can this copper-sulfate activity order be used to choose a sacrificial anode for Kojo’s boat?',
        choices: [
          {
            id: 'different-ranking',
            text: 'No. This order ranks metals by displacing copper in copper sulfate. Seawater galvanic behaviour is a different ranking (the seawater series places steel and aluminium differently, and aluminium varies by alloy), so boat choices need the seawater values — not this classroom order.',
          },
          {
            id: 'any-liquid',
            text: 'Yes — activity order is activity order, whatever the liquid.',
            feedback: 'The ranking is tied to its environment: displacing copper ions in a beaker is not the same condition as coupled metals in seawater. The app keeps the seawater galvanic series separate for exactly this reason.',
          },
          {
            id: 'tin-lead-fittings',
            text: 'Yes, for tin and lead at least — they barely reacted here, so they would make safe boat fittings.',
            feedback: 'Barely reacting in copper sulfate says nothing about seawater coupling — tin is a known local-corrosion trap against steel in seawater. Boat material choices need the seawater series and its evidence, not this beaker order.',
          },
        ],
        correctChoiceId: 'different-ranking',
        hint: 'What exactly was ranked here — and in what liquid? Where does the app keep the seawater ranking?',
        feedbackCorrect: 'Right — a copper-sulfate classroom order is not a seawater design ranking. Kojo’s anode choice uses the seawater galvanic series and its own values.',
        feedbackIncorrect: 'Not quite — this order belongs to copper sulfate displacement; seawater couplings follow the separate galvanic series.',
        source: GUIDE_EXP2,
      },
    ],
    completion: {
      conditions: [
        { id: 'al', label: 'Aluminium', match: { specimenMetal: 'Al' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
        { id: 'fe', label: 'Iron', match: { specimenMetal: 'Fe' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
        { id: 'pb', label: 'Lead', match: { specimenMetal: 'Pb' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
        { id: 'mg', label: 'Magnesium', match: { specimenMetal: 'Mg' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
        { id: 'sn', label: 'Tin', match: { specimenMetal: 'Sn' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
        { id: 'zn', label: 'Zinc', match: { specimenMetal: 'Zn' }, evidence: [{ kind: 'reading', channelId: 'displacement' }, { kind: 'learner-note', channelId: 'observed-change' }] },
      ],
      explanation: 'required',
      source: 'cKit Exp. 2 procedure steps 4–6: each of the six metals in the blue solution, observations recorded (5–10 minutes), metals ranked by reactivity (the ranking is the explanation sequence item)',
    },
    sources: [GUIDE_EXP2],
    assumptions: [
      'Copper sulfate solution is a fixed condition of this experiment def, not a variable; the virtual bench gives no concentration, quantity or preparation procedure, and none is needed.',
      'Outcomes are the teacher guide’s example observations (pp. 9–16): Mg rapid with bubbles and a reddish copper deposit; Al delayed by its oxide film then depositing copper as the blue fades; Zn dark/red deposit; Fe reddish copper deposit; Sn slow, subtle and cloudy; Pb little visible change in the guide interval.',
      '“Fast” is qualitative only (rapid / delayed / slow / little): no times, rates or quantities are modelled. Observed speed is not the activity order — aluminium’s delay is passivation, and tin/lead sit just above copper, so their subtle/little observations are rate statements, not positions below copper.',
      'This classroom activity series for copper sulfate (Mg → Al → Zn → Fe → Sn → Pb → Cu) is not the marine galvanic series used elsewhere in the app: the liquid, the purpose and aluminium’s/steel’s places differ (aluminium alloys vary in seawater). No boat or fitting choice should be derived from this beaker order.',
      'Deposits are deposited copper metal; the iron trial’s reddish coating is explicitly not rust. Oxidation (the specimen dissolves) and reduction (copper deposits) are taught qualitatively — electron bookkeeping without quantities; balanced equations and moles are outside this lab.',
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
        // Alphabetical by name, then the copper comparison and the glass
        // control: the rack never hints at the guide's voltage order.
        options: ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn', 'Cu', 'glass'],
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
        prompt: 'Transfer: Kojo bolts a zinc block to his steel hull in seawater (the shipyard challenge is its own model). Which metal corrodes, and what must you not do?',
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
        source: `${GUIDE_EXP3}; the shipyard challenge is its own decision model (see challengeLink)`,
      },
    ],
    completion: {
      conditions: [
        { id: 'al', label: 'Copper and aluminium', match: { sampleStrip: 'Al', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'fe', label: 'Copper and iron', match: { sampleStrip: 'Fe', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'pb', label: 'Copper and lead', match: { sampleStrip: 'Pb', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'mg', label: 'Copper and magnesium', match: { sampleStrip: 'Mg', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'sn', label: 'Copper and tin', match: { sampleStrip: 'Sn', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'zn', label: 'Copper and zinc', match: { sampleStrip: 'Zn', clipsAttached: true }, evidence: [{ kind: 'reading', channelId: 'potential-difference' }] },
        { id: 'glass', label: 'Copper and glass rod (control)', match: { sampleStrip: 'glass', clipsAttached: true }, evidence: [{ kind: 'no-reading', channelId: 'potential-difference', reason: 'nonconductive' }] },
      ],
      explanation: 'required',
      source: 'cKit Exp. 3 procedure steps 4–9 and sample data table: copper with each other metal (magnesium, aluminium, zinc, iron, tin, lead) and the glass-rod control, voltage recorded for each, metals ranked',
      gaps: ['Extension 1 (series circuit) and Extension 2 (LED) are optional in the guide and not modelled.'],
    },
    sources: [GUIDE_EXP3, ELECTROLYTE_RULE],
    assumptions: [
      'Readings are the cKit guide’s illustrative potential differences for each sample strip paired with copper in fruit juice (Mg 1.800 V, Al 0.920 V, Zn 0.820 V, Fe 0.550 V, Sn 0.400 V, Pb 0.280 V) — examples for this cell, not universal electrode potentials or measurements on a real device.',
      'The glass strip is the non-conductive control: with the clips attached there is still no complete circuit, so the meter shows no meaningful reading — distinct from a disconnected meter and from the copper-vs-copper true zero.',
      'Reversing the leads reverses the sign of the reading; it does not change which strip is the anode.',
      'The copper sample strip is the identical-metal comparison (labelled extension): the same metal on both sides reads a true 0.00 V.',
      'The fruit juice is a fixed condition of this def (the orange electrolyte in the cell), not a variable.',
    ],
    challengeLink: {
      challengeId: 'shipyard-anode',
      openLabel: 'Try the shipyard challenge',
      relationship:
        'The shipyard challenge in the town uses this cell’s idea: when two metals touch in a liquid, the more reactive one corrodes first. You choose how to protect Kojo’s steel boat in seawater. It uses no numbers from this lab.',
      separateAssumptions: [
        'The challenge is a simplified classroom decision model of galvanic protection in seawater (docs/science-sources.md Topics 1 and 4). It shows no real corrosion rates, anode sizes or costs.',
        'The challenge’s result is recorded on its own and never changes this lab’s readings or completion.',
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
    completion: {
      conditions: [
        { id: 'water', label: 'Water', match: { environment: 'water', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
        { id: 'cola', label: 'Cola', match: { environment: 'cola', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
        { id: 'vinegar', label: 'Vinegar', match: { environment: 'vinegar', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
        { id: 'strongAcid', label: 'Strong acid', match: { environment: 'strongAcid', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
        { id: 'strongBase', label: 'Strong base', match: { environment: 'strongBase', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
        { id: 'copperSulfateSalt', label: 'Copper sulfate + salt', match: { environment: 'copperSulfateSalt', sample: ['lined', 'bare'] }, evidence: [{ kind: 'reading', channelId: 'reaction-observation' }] },
      ],
      explanation: 'required',
      source: 'cKit Exp. 4 procedure steps 4–7 and student observations: a can strip in each of the six solutions, observed after 10–15 minutes (the scratched sample is a model extension and does not count)',
      gaps: [
        'Guide steps 6–7 ask for initial and 10–15-minute observations; the model gives one representative outcome per solution, so the initial look is not separately evidenced yet.',
      ],
    },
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
    // The tarnished silver item, aluminium contact and warm electrolyte are
    // fixed parts of the guide's virtual setup, not learner-chosen metals.
    // The learner chooses only the arrangement (contact / the guide's
    // noncontact control / a dry touching pair) and the virtual soak time.
    // No electrolyte recipe, quantity, temperature value or smell prompt is
    // given anywhere.
    variables: [
      {
        id: 'arrangement',
        label: 'Bench arrangement (virtual)',
        kind: 'option',
        required: true,
        options: ['contact', 'noncontact', 'dry'],
        source: `${GUIDE_EXP5}; the dry pair is a labelled validity control for the electrolyte's role (proposal §6: a connected path and electrolyte allow the processes), not a separate guide observation`,
      },
    ],
    channels: [
      {
        id: 'reversal',
        label: 'Tarnish change expected',
        derivation: 'tarnish-reversal-expectation',
        unit: '—',
        reads: ['arrangement'],
        source: GUIDE_EXP5,
        assumption:
          'Qualitative expectation only. Touching aluminium in the electrolyte reduces the silver-compound tarnish at the surface so it becomes less visible; the noncontact control and the dry pair leave it in place. No kinetics, temperature coefficient, timescale or finish measurement is modelled.',
      },
      {
        id: 'silver-appearance',
        label: 'What the silver looks like after the soak',
        derivation: 'quick-silver-appearance',
        unit: '—',
        reads: ['arrangement'],
        source: GUIDE_EXP5,
        assumption:
          'The guide example supports a brighter silver with much less visible tarnish and aluminium that can darken. Virtual soak presets are app comparison checkpoints only — never guide times, speeds or measured finishes.',
      },
      {
        id: 'tarnish-observed',
        label: 'What you saw on the silver',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['arrangement'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'quick-silver-lift',
      prompt: 'Will the dark tarnish become less visible on the silver?',
      choices: [
        { id: 'tarnish-lifts', text: 'Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten' },
        { id: 'tarnish-stays', text: 'No — the tarnish should stay with this arrangement' },
      ],
      grading: { kind: 'channel-value', channelId: 'reversal' },
      source: `${GUIDE_EXP5}; contact plus electrolyte completes the electrochemical path, the noncontact control breaks it`,
    },
    explanation: [
      {
        id: 'quick-silver-contact-path',
        kind: 'single',
        prompt: 'Why does the aluminium touching the silver matter in the guide arrangement?',
        choices: [
          {
            id: 'path-complete',
            text: 'Touching completes an electrical path, and the electrolyte lets ions carry charge, so electrons can flow from the aluminium to the silver surface.',
          },
          {
            id: 'scrubs-off',
            text: 'The aluminium rubs the tarnish off like sandpaper as soon as it touches.',
            feedback: 'No rubbing is needed here: the control below shows touching matters electrically, not as sandpaper. The change is chemical — electrons move through the touching path while ions carry charge in the electrolyte.',
          },
          {
            id: 'warmth-only',
            text: 'The warm electrolyte alone melts the tarnish away, whatever touches the silver.',
            feedback: 'The noncontact control tests exactly that: same electrolyte, no touching path — and the tarnish stays. Warmth alone is not the explanation in this model.',
          },
        ],
        correctChoiceId: 'path-complete',
        hint: 'Think about what is missing in the noncontact control: the touching electron path.',
        feedbackCorrect: 'Right — contact plus electrolyte completes the pathway for electrons and ions; break the path and the tarnish stays.',
        feedbackIncorrect: 'Not quite — compare the touching arrangement with the noncontact control: the path is what changes.',
        source: GUIDE_EXP5,
      },
      {
        id: 'quick-silver-reduction',
        kind: 'single',
        prompt: 'What happens to the dark tarnish compound itself?',
        choices: [
          {
            id: 'compound-reduced',
            text: 'The silver compound (mainly silver sulfide) gains electrons at the surface — reduction — and changes back to silver metal, so the dark tarnish becomes less visible.',
          },
          {
            id: 'bulk-silver-removed',
            text: 'A top layer of the silver itself is polished away, carrying the tarnish with it.',
            feedback: 'The bulk silver is not rubbed or polished away. The tarnish compound at the surface is chemically reduced back to silver metal — that is why the same item can look brighter without losing its silver.',
          },
          {
            id: 'new-silver-plated',
            text: 'Fresh silver is plated onto the item from the electrolyte, burying the tarnish underneath.',
            feedback: 'No silver is deposited from the electrolyte here (contrast Exp6). The silver already in the tarnish compound is reduced back to silver metal at the surface.',
          },
        ],
        correctChoiceId: 'compound-reduced',
        hint: 'Reduction means gaining electrons. Which material gains them at the silver surface?',
        feedbackCorrect: 'Right — the tarnish compound is reduced to silver metal at the surface; the dark look fades because the compound changed, not because silver was removed.',
        feedbackIncorrect: 'Not quite — follow the electrons: the silver compound gains them (reduction) and becomes silver metal again.',
        source: GUIDE_EXP5,
      },
      {
        id: 'quick-silver-aluminium-oxidation',
        kind: 'single',
        prompt: 'What happens to the aluminium, and why does it matter?',
        choices: [
          {
            id: 'aluminium-oxidised',
            text: 'Aluminium atoms give up electrons (oxidation) as the reaction proceeds, so the aluminium can look darker — it is changed chemically, not just used as a scrubber.',
          },
          {
            id: 'aluminium-unchanged',
            text: 'The aluminium is unchanged; it is only a reusable pad that lets the warmth work.',
            feedback: 'The aluminium does change: it gives up electrons (oxidation) and can look darker. That paired change is evidence this is chemistry, not scrubbing.',
          },
          {
            id: 'aluminium-coats-silver',
            text: 'Aluminium melts or spreads a bright coating over the tarnish.',
            feedback: 'No aluminium coating forms on the silver. Aluminium loses electrons at its surface; the silver compound gains electrons at its surface.',
          },
        ],
        correctChoiceId: 'aluminium-oxidised',
        hint: 'Oxidation is losing electrons. Where do the electrons reaching the silver surface come from?',
        feedbackCorrect: 'Right — aluminium is oxidised (gives up electrons) and can darken, while the tarnish compound is reduced at the silver.',
        feedbackIncorrect: 'Not quite — the electrons come from the aluminium: it is oxidised, which is why it can darken.',
        source: GUIDE_EXP5,
      },
      {
        id: 'quick-silver-control',
        kind: 'single',
        prompt: 'What does the noncontact control show?',
        choices: [
          {
            id: 'control-shows-path-needed',
            text: 'With the same electrolyte and soak but no touching path, the tarnish stays — so the contact/electron pathway is needed, not warmth alone.',
          },
          {
            id: 'control-shows-warmth',
            text: 'If the tarnish lifts in the control too, warmth and electrolyte alone explain the result.',
            feedback: 'That is exactly what the control tests: it keeps warmth and electrolyte but breaks the touching path. In the guide outcome the tarnish stays there, so warmth alone does not explain the lift.',
          },
          {
            id: 'control-unneeded',
            text: 'A control adds nothing, because brightening on contact could just as well be scrubbing.',
            feedback: 'The control is what separates the ideas: scrubbing and warmth do not need a touching electron path, but the guide outcome needs contact — chemistry, not abrasion.',
          },
        ],
        correctChoiceId: 'control-shows-path-needed',
        hint: 'The control changes one thing only: aluminium nearby in the electrolyte, but not touching.',
        feedbackCorrect: 'Right — breaking the path while keeping the bath leaves the tarnish in place, isolating contact as the deciding condition.',
        feedbackIncorrect: 'Not quite — the control isolates the touching path; without it, the tarnish stays.',
        source: GUIDE_EXP5,
      },
      {
        id: 'quick-silver-limits',
        kind: 'single',
        prompt: 'What is the sensible conclusion for a real tarnished object?',
        choices: [
          {
            id: 'professional-assessment',
            text: 'This model shows a chemical-reduction explanation for a fictional item; valuable, antique or mixed-material objects need professional assessment — it is not universal cleaning advice.',
          },
          {
            id: 'always-safe',
            text: 'This proves the method is always safe to use on silver antiques and jewellery at home.',
            feedback: 'The virtual guide example does not make a real item safe to treat. Valuable or mixed objects can be damaged by generic recipes — they need professional assessment.',
          },
          {
            id: 'stronger-rubbing',
            text: 'Brighter means some bulk silver was removed, so stronger rubbing would clean even better.',
            feedback: 'Brightness here comes from the tarnish compound being reduced back to silver metal, not from removing bulk silver. Rubbing harder is the wrong lesson — and can damage real silver.',
          },
        ],
        correctChoiceId: 'professional-assessment',
        hint: 'What does the virtual model not prove about real, valuable objects?',
        feedbackCorrect: 'Right — a qualitative virtual explanation for a fictional item, with professional assessment for real valuables.',
        feedbackIncorrect: 'Not quite — the model explains the fictional item; it does not license a universal real-world cleaning recipe.',
        source: `${GUIDE_EXP5}; proposal §6 application caution: valuable artifacts and mixed materials need professional assessment, not generic cleaning advice`,
      },
    ],
    completion: {
      conditions: [
        { id: 'contact', label: 'Aluminium touching the silver', match: { arrangement: 'contact' }, evidence: [{ kind: 'reading', channelId: 'reversal', minMinutes: 1 }, { kind: 'learner-note', channelId: 'tarnish-observed' }] },
        { id: 'noncontact', label: 'Aluminium not touching (control)', match: { arrangement: 'noncontact' }, evidence: [{ kind: 'reading', channelId: 'reversal', minMinutes: 1 }] },
        { id: 'dry', label: 'Dry pair (control)', match: { arrangement: 'dry' }, evidence: [{ kind: 'reading', channelId: 'reversal', minMinutes: 1 }], optional: true },
      ],
      explanation: 'required',
      source: 'cKit Exp. 5 procedure steps 5–7 and teacher notes: tarnished silver on aluminium foil in the hot salt/baking-soda water for several minutes, then observed; the notes say the silver and aluminium must be in contact, so the noncontact control is required for the comparison',
    },
    sources: [GUIDE_EXP5],
    assumptions: [
      'A tarnished silver item, an aluminium contact and a warm virtual electrolyte are fixed parts of the guide setup; the learner chooses only the arrangement (contact / noncontact control / dry pair) and the virtual soak checkpoints.',
      'Only the contact vs noncontact comparison is presented as the guide comparison. The dry touching pair is a clearly labelled validity control showing the electrolyte’s role (proposal §6: a connected path and electrolyte allow the processes); its stays-tarnished outcome is the logical negation, not a separate guide observation.',
      '“Tarnish” here is mainly silver sulfide (dark silver compound). In the contact arrangement it is reduced at the surface back to silver metal and becomes less visible; bulk silver is not removed, and the aluminium can darken as it is oxidised. Time and finish are qualitative: no kinetics, temperature effect, timescale or measured brightness is modelled, and soak presets are app checkpoints, not guide times.',
      'Virtual bench only: the interface gives no electrolyte recipe, composition, quantity or temperature value, no smell prompt (the physical guide mentions an odour — deliberately omitted), and no real cleaning procedure. This is not universal cleaning advice: valuable, antique or mixed-material objects need professional assessment.',
      'No external battery drives this cell (contrast Exp6 electroplating): the aluminium–silver couple in the electrolyte is the electrochemical source in the guide arrangement.',
    ],
  },
  {
    experimentId: 'silver-pennies',
    // The penny, zinc electrode, electrolyte and external battery are fixed
    // parts of the guide's virtual setup, not learner-chosen metals. The
    // learner chooses the circuit arrangement; simulated minutes supply the
    // powered-duration comparison. No electrolyte composition, concentration,
    // quantity or assembly procedure is given anywhere.
    variables: [
      {
        id: 'circuitMode',
        label: 'Circuit arrangement (virtual)',
        kind: 'option',
        required: true,
        options: ['correct', 'reversed', 'no-power', 'disconnected'],
        source: `${GUIDE_EXP6}; correct polarity is zinc to the positive terminal (anode) and penny to the negative terminal (cathode)`,
      },
    ],
    channels: [
      {
        id: 'plating',
        label: 'Coating expected on the penny',
        derivation: 'plating-circuit',
        unit: '—',
        reads: ['circuitMode'],
        source: GUIDE_EXP6,
        assumption:
          'Qualitative externally driven electrolysis expectation only. Correct polarity deposits zinc at the penny cathode; reversed polarity, no power and an incomplete circuit prevent the intended zinc coating on the penny. No current, deposition rate or coating thickness is modelled.',
      },
      {
        id: 'penny-appearance',
        label: 'What the penny looks like after the powered run',
        derivation: 'plating-appearance',
        unit: '—',
        reads: ['circuitMode'],
        source: GUIDE_EXP6,
        assumption:
          'The guide example supports a silver-coloured zinc coating, possible hydrogen bubbles and a duller look after prolonged plating. Simulated-minute bands are virtual comparison checkpoints only — never measured thickness.',
      },
      {
        id: 'coating-observed',
        label: 'What you saw on the penny',
        derivation: 'learner-recorded',
        unit: '—',
        reads: ['circuitMode'],
        source: 'Learner observation recorded at the bench; the domain stores and validates it, it does not measure it.',
      },
    ],
    prediction: {
      id: 'silver-pennies-outcome',
      prompt: 'With this circuit arrangement and powered duration, what will happen to the copper penny?',
      choices: [
        { id: 'zinc-coating-on-penny', text: 'A silver-coloured zinc coating forms on the penny' },
        { id: 'coating-on-zinc-electrode', text: 'The zinc coating forms on the zinc electrode instead' },
        { id: 'no-zinc-coating-on-penny', text: 'No zinc coating forms on the penny' },
      ],
      grading: { kind: 'channel-value', channelId: 'plating' },
      source: `${GUIDE_EXP6}; deposition happens at the cathode, so polarity and a complete powered circuit decide where the intended coating can form`,
    },
    explanation: [
      {
        id: 'silver-pennies-polarity',
        kind: 'single',
        prompt: 'In the correct arrangement, which electrode is the anode and which is the cathode?',
        choices: [
          {
            id: 'zn-anode-penny-cathode',
            text: 'Zinc is the anode connected to the positive terminal (+), and the copper penny is the cathode connected to the negative terminal (−).',
          },
          {
            id: 'penny-anode-zn-cathode',
            text: 'The copper penny is the anode (+), and zinc is the cathode (−), so zinc coats the zinc electrode.',
            feedback: 'That reverses the guide arrangement. Zinc is oxidised at the positive anode; the penny is the negative cathode where zinc deposits.',
          },
          {
            id: 'both-cathodes',
            text: 'Both electrodes are cathodes because the battery pushes electrons into both.',
            feedback: 'A powered electrolysis cell has opposite electrode roles: oxidation at the anode and reduction at the cathode. Zinc is the anode here; the penny is the cathode.',
          },
        ],
        correctChoiceId: 'zn-anode-penny-cathode',
        hint: 'Name the terminal signs as well as the roles: anode (+) zinc, cathode (−) penny.',
        feedbackCorrect: 'Right — zinc is the positive anode and the penny is the negative cathode in the correct arrangement.',
        feedbackIncorrect: 'Not quite — the correct pairing is zinc anode (+) with penny cathode (−).',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-cathode',
        kind: 'single',
        prompt: 'What happens at the penny during correct plating?',
        choices: [
          {
            id: 'zinc-ions-reduced',
            text: 'Zinc ions gain electrons at the penny surface (reduction) and deposit as zinc metal, forming a silver-coloured coating over copper that is still underneath.',
          },
          {
            id: 'copper-becomes-silver',
            text: 'Copper atoms in the penny turn into silver atoms where the coating appears.',
            feedback: 'Atoms do not transmute in the cell. Zinc ions from the electrolyte deposit as a new zinc layer; the bulk penny underneath remains copper.',
          },
          {
            id: 'zinc-atoms-stick-whole',
            text: 'Whole zinc atoms travel through the liquid and stick to the penny without gaining electrons.',
            feedback: 'The charge carriers in the electrolyte are ions, and deposition is reduction: zinc ions gain electrons at the cathode surface and become zinc metal there.',
          },
        ],
        correctChoiceId: 'zinc-ions-reduced',
        hint: 'The penny is the cathode. Reduction is gaining electrons — what gains them at its surface?',
        feedbackCorrect: 'Right — zinc ions are reduced at the penny cathode and deposit as zinc metal over the copper.',
        feedbackIncorrect: 'Not quite — at the cathode, zinc ions gain electrons and deposit as zinc metal; the copper penny remains underneath.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-anode',
        kind: 'single',
        prompt: 'What happens at the zinc electrode in the correct arrangement?',
        choices: [
          {
            id: 'zinc-oxidised',
            text: 'Zinc atoms lose electrons (oxidation) and enter the electrolyte as zinc ions, replacing ions deposited at the penny.',
          },
          {
            id: 'zinc-plated',
            text: 'Zinc ions gain electrons on the zinc electrode, so the zinc electrode plates itself.',
            feedback: 'Gaining electrons is reduction at a cathode. In the correct arrangement the zinc electrode is the anode, where zinc loses electrons and is oxidised.',
          },
          {
            id: 'zinc-inert',
            text: 'The zinc electrode is only a support and does not take part chemically.',
            feedback: 'The zinc electrode is the anode reactant: zinc atoms are oxidised to zinc ions as the external source drives the cell.',
          },
        ],
        correctChoiceId: 'zinc-oxidised',
        hint: 'Oxidation happens at the anode. What does metallic zinc lose there?',
        feedbackCorrect: 'Right — the zinc anode is oxidised: zinc atoms lose electrons and enter the electrolyte as ions.',
        feedbackIncorrect: 'Not quite — at the zinc anode, zinc loses electrons (oxidation) and dissolves as ions.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-external-drive',
        kind: 'single',
        prompt: 'Why does this plating need an external battery?',
        choices: [
          {
            id: 'source-drives-electrolysis',
            text: 'The external source supplies energy and drives the electron flow, so this is electrolysis rather than a spontaneous galvanic cell.',
          },
          {
            id: 'battery-magnetises-zinc',
            text: 'The battery magnetises zinc atoms so they are attracted to the penny.',
            feedback: 'Plating is not magnetism. The source drives charged-particle processes: oxidation at the anode, electron movement in the external circuit, and reduction at the cathode.',
          },
          {
            id: 'battery-lights-indicator',
            text: 'The battery only powers a lamp to show that the electrodes are present.',
            feedback: 'The battery is the energy source for the whole driven cell. Without external energy there is no intended zinc deposition in this setup.',
          },
        ],
        correctChoiceId: 'source-drives-electrolysis',
        hint: 'Compare Exp3: a galvanic fruit cell runs by itself. This plating cell is driven.',
        feedbackCorrect: 'Right — external electrical energy drives electrolysis; unlike a galvanic cell, the reaction does not run itself.',
        feedbackIncorrect: 'Not quite — the battery drives electrolysis on purpose; this is not a spontaneous galvanic action.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-controls',
        kind: 'multiple',
        prompt: 'Which arrangements prevent the intended zinc coating on the penny?',
        choices: [
          {
            id: 'correct-arrangement',
            text: 'Correct polarity with external power on and a complete circuit',
            feedback: 'That is the arrangement that plates the penny: zinc anode (+), penny cathode (−), power on.',
          },
          { id: 'reversed-arrangement', text: 'Reversed polarity, so the penny is no longer the cathode' },
          { id: 'no-power-control', text: 'No-power control: the external source is off' },
          { id: 'incomplete-circuit', text: 'Incomplete/invalid connection: the circuit is not complete' },
        ],
        correctChoiceIds: ['reversed-arrangement', 'no-power-control', 'incomplete-circuit'],
        hint: 'For the intended coating you need all three: correct polarity, power on, and a complete circuit.',
        feedbackCorrect: 'Right — reversing polarity, switching power off, or leaving the circuit incomplete each prevents the intended coating on the penny.',
        feedbackIncorrect: 'Not quite — the coating needs correct polarity, external power and a complete circuit together.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-not-silver',
        kind: 'single',
        prompt: 'The penny now looks silver. What has actually happened?',
        choices: [
          {
            id: 'zinc-coating-copper-underneath',
            text: 'A silver-coloured zinc coating now covers the penny. The coating is zinc metal and the bulk penny underneath is still copper.',
          },
          {
            id: 'penny-became-silver',
            text: 'The penny has become a silver penny, all the way through.',
            feedback: 'Only the surface changed. Zinc deposited on the outside; the penny was not converted into silver and its bulk identity remains copper.',
          },
          {
            id: 'silver-ions-deposited',
            text: 'Silver ions from the electrolyte deposited as silver metal.',
            feedback: 'The deposited metal is zinc supplied by the zinc-ion electrolyte/electrode system, not silver. “Silver” describes the coating’s colour, not its identity.',
          },
        ],
        correctChoiceId: 'zinc-coating-copper-underneath',
        hint: 'Colour names the look. Which metal was deposited, and what is still underneath?',
        feedbackCorrect: 'Right — a zinc coating makes the penny look silver; underneath, it is still a copper penny.',
        feedbackIncorrect: 'Not quite — the coating is zinc metal on a copper penny, not silver metal or a transformed penny.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-duration',
        kind: 'single',
        prompt: 'After a prolonged powered run the coating looks duller. What is the safe conclusion?',
        choices: [
          {
            id: 'guide-example-duller-not-thickness',
            text: 'In the guide example, prolonged plating can look duller. Appearance and duration alone do not provide a measured coating thickness.',
          },
          {
            id: 'duration-equals-thickness',
            text: 'Twice the powered time always means exactly twice the measured thickness.',
            feedback: 'No source in this lab supports that conversion. Duration is a virtual comparison condition here, not a thickness measurement.',
          },
          {
            id: 'duller-is-silver-tarnish',
            text: 'Duller means the new silver coating has tarnished like household silver.',
            feedback: 'The coating is zinc, not silver. The guide example describes a duller plated look after prolonged plating; do not relabel it as silver tarnish.',
          },
        ],
        correctChoiceId: 'guide-example-duller-not-thickness',
        hint: 'Separate the guide’s qualitative appearance observation from any measured thickness claim.',
        feedbackCorrect: 'Right — prolonged plating can look duller in the guide example, but duration or dullness is not a measured thickness.',
        feedbackIncorrect: 'Not quite — keep the guide’s duller-appearance observation qualitative; it does not measure thickness.',
        source: GUIDE_EXP6,
      },
      {
        id: 'silver-pennies-bubbles',
        kind: 'single',
        prompt: 'Small bubbles may be seen near the penny during correct plating. What is the safest interpretation?',
        choices: [
          {
            id: 'hydrogen-may-occur',
            text: 'Hydrogen bubbles may occur near the cathode; by themselves they do not prove the coating’s thickness or identity.',
          },
          {
            id: 'bubbles-prove-silver',
            text: 'Bubbles prove that the penny has turned into silver.',
            feedback: 'Bubbles do not identify the coating metal. The deposited coating is zinc on copper; “may occur” is also weaker than proof.',
          },
          {
            id: 'electrons-escape-through-liquid',
            text: 'The bubbles are electrons escaping from the penny through the electrolyte.',
            feedback: 'Electrons travel in the metal/external circuit and are handed over at surfaces. Ions carry charge through the electrolyte; bubbles are a separate possible cathode observation.',
          },
        ],
        correctChoiceId: 'hydrogen-may-occur',
        hint: 'Treat bubbles as a possible observation, not as a measuring instrument.',
        feedbackCorrect: 'Right — hydrogen bubbles may occur, but they do not by themselves prove thickness or turn the coating into silver.',
        feedbackIncorrect: 'Not quite — bubbles may occur near the cathode, but they are not proof of silver, thickness, or electrons swimming through the liquid.',
        source: GUIDE_EXP6,
      },
    ],
    completion: {
      conditions: [
        { id: 'correct', label: 'Correct wiring (penny on the negative lead)', match: { circuitMode: 'correct' }, evidence: [{ kind: 'reading', channelId: 'plating', minMinutes: 1 }, { kind: 'learner-note', channelId: 'coating-observed' }] },
        { id: 'reversed', label: 'Reversed wiring (control)', match: { circuitMode: 'reversed' }, evidence: [{ kind: 'reading', channelId: 'plating', minMinutes: 1 }], optional: true },
        { id: 'no-power', label: 'No power (control)', match: { circuitMode: 'no-power' }, evidence: [{ kind: 'reading', channelId: 'plating', minMinutes: 1 }], optional: true },
      ],
      explanation: 'required',
      source: 'cKit Exp. 6 procedure steps 2–9: the penny on the negative (black) lead and zinc on the positive (red) lead, powered contact, then the plating checked; reversed and no-power runs are app controls, recorded but not required',
    },
    sources: [GUIDE_EXP6],
    assumptions: [
      'The copper penny, zinc electrode, electrolyte and external battery are fixed parts of the virtual guide setup. The app gives no electrolyte composition, concentration, quantity or real battery/chemical assembly recipe.',
      'Outcomes are qualitative guide expectations: with correct polarity and a complete powered circuit, zinc ions are reduced at the penny cathode and deposit as a silver-coloured zinc coating; the penny’s bulk remains copper. Hydrogen bubbles may occur, and prolonged plating can look duller in the guide example.',
      'Controls are explicit: reversed polarity makes the penny the anode rather than the deposition cathode, no power removes the external drive, and an incomplete circuit prevents the intended driven deposition on the penny. The model does not claim detailed side reactions beyond preventing the intended coating.',
      'Simulated-minute bands are virtual comparison checkpoints for powered duration, not guide times, rates or thickness measurements. Longer virtual duration is never converted into a measured coating thickness.',
      'No stray-current extension is included in this official core lab; it is deferred rather than mixed into the guide-verified polarity/control comparisons.',
    ],
  },
]

/** The definition for an official experiment id, if one exists. */
export function experimentDefFor(experimentId: string): ExperimentDefinition | undefined {
  return experimentDefs.find((d) => d.experimentId === experimentId)
}
