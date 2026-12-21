import type { LessonPlan } from './types'

export const lessonPlans: LessonPlan[] = [
  {
    id: 'corrosion-exposure-acme-lesson',
    missionId: 'shipyard',
    experimentId: 'corrosion-exposure',
    title: 'Corrosion Exposure: ACME and the steel-wool comparison',
    audience: 'Learners aged 13–18, including low-connectivity classrooms; no prior electrochemistry assumed. Pair or single-device work is fine.',
    pacingEstimate: 'Estimate 45–60 minutes: 5 minutes prediction, 20 minutes guided liquid comparisons, 15 minutes explanation, and 5–15 minutes discussion. The 24-hour look uses simulated time.',
    apparatusOverview: [
      'Four virtual containers holding identical steel wool; only the liquid changes (water, salt water, hydrogen peroxide, hydrogen peroxide + salt).',
      'Simulated clock with an early look at 15–20 minutes and a later look at 24 hours.',
      'Bench vessels and a frozen evidence notebook record colour, particles, bubbles and disintegration at each checkpoint.',
      'Labelled ACME corrosion-cell diagram: anode, cathode, metallic pathway and electrolyte.',
    ],
    virtualSequence: [
      'Set the liquid and simulated time, then commit the container prediction before running.',
      'Record the early checkpoint exactly as observed before interpreting it.',
      'Advance to 24 simulated hours and compare containers like-for-like; earlier evidence stays frozen in the notebook.',
      'Use the ACME diagram to connect the observations to anode and cathode sites, electron movement in the metal and ion movement in the electrolyte.',
      'Answer the eight explanation items, then discuss the fictional fitting choice and its limits.',
    ],
    observationExamples: [
      'Early look: salt water turns murky with small particles; peroxide + salt shows extensive fizzing in the guide example.',
      'Later look: water and salt water show visible rust; peroxide alone shows no visible rust; peroxide + salt has darkened and disintegrated.',
      'These are qualitative guide example outcomes, not corrosion rates or guarantees for every real sample.',
    ],
    misconceptions: [
      '“Bubbles prove hydrogen is being made.” Bubbles are an observation; peroxide can release oxygen, so judge corrosion from the wool itself.',
      '“The water is the cathode and the wool is the whole anode.” Both reaction sites are distributed on the metal surface.',
      '“Salt is a metal that corrodes.” Dissolved salt supplies ions that strengthen the electrolyte pathway.',
      '“Peroxide alone must rust fastest because it is strongest.” The guide example stayed clean; compare evidence, not adjectives.',
      '“Salt water corrodes at a precise multiple of plain water.” No rates are measured in this comparison.',
    ],
    discussionPrompts: [
      'What could a camera record, and what did you infer afterwards?',
      'Which comparison best isolates the effect of dissolved ions?',
      'Why does peroxide alone staying clean challenge a “strongest chemical wins” rule?',
      'What can this comparison not prove about rates, lifetimes or real coastal steel?',
      'How would keeping the fitting dry or maintaining an intact barrier affect the ACME cell in the model?',
    ],
    assessment: [
      'First prediction: which container changes most by 24 hours (peroxide + salt in the guide example).',
      'Eight explanation items cover ACME labels and roles, observation versus interpretation, condition comparison, ions, bubbles, protection and limits.',
      'Teacher import records prediction grade and choice, explanation attempts, first-try status and missed item ids as formative evidence, not a school grade.',
      'When the shipyard mission is assigned, its prediction and two explain/quiz questions travel with that mission pack.',
    ],
    sourceTrace: [
      'cKit teacher guide pp. 3–8 (qualitative steel-wool checkpoints); see GUIDE_EXP1 in src/content/experimentDefs.ts.',
      'docs/science-sources.md §7 (Experiment 1 modelling decisions).',
      'The peroxide + salt container is simulation-only; the app gives no real mixing procedure.',
    ],
    supervisedLabSafetyNote: 'Supervised-lab note: use the virtual bench by default. Any physical steel-wool comparison requires the school’s risk assessment, teacher supervision, eye protection, dilute reagents only, sharp-fibre controls and approved disposal; do not mix hydrogen peroxide with salt as a classroom demonstration.',
    objectives: [
      'Record observations (colour, particles, bubbles, disintegration) separately from mechanistic interpretation.',
      'Name the four ACME requirements of a corrosion cell and locate anode and cathode sites on one piece of steel wool.',
      'Explain how dissolved ions strengthen the electrolyte pathway and why oxygen availability matters.',
      'Compare the four guide liquids at the early and later checkpoints without inventing rates or universal claims.',
      'Justify a protective choice for a fictional coastal fitting in the game model — and state why it is not engineering advice.',
    ],
    steps: [
      'Predict: which container will show the most change by 24 hours? Commit before any trial runs.',
      'Run each liquid in turn (water, salt water, hydrogen peroxide, peroxide + salt) at the early and later checkpoints; use “Try again” to compare, keeping earlier evidence frozen in the notebook.',
      'Read the vessels and the recorded-observations list together: colour/particles are observations — say what changed before saying why.',
      'Discuss the evidence recap and the labelled corrosion-cell diagram (ACME): anode sites, cathode sites, metallic pathway, electrolyte, oxygen.',
      'Complete the explanation/assessment items (retry allowed; misconception feedback names each wrong idea, including labelling every bubble hydrogen).',
      'Plenary: what the comparison shows (conditions differ; salt strengthens the electrolyte pathway; peroxide alone stayed clean in the guide example) and what it cannot show (rates, lifetimes, universal rules).',
    ],
    safetyNotes: [
      'This is a virtual bench: the peroxide + salt container exists only in the simulation. Do not mix hydrogen peroxide with salt or other substances as a classroom demonstration of this experiment.',
      'If your school runs the physical steel-wool comparison, follow your institution’s risk assessment: teacher supervision, eye protection, small quantities of dilute reagents only, and approved disposal routes.',
      'Steel wool has sharp fibres: handle physical samples as your risk assessment directs (tweezers/gloves, fibres away from eyes and skin breaks) and clear stray fibres from benches.',
    ],
    standards: [
      'Electrochemistry: corrosion as an electrochemical cell — anode/cathode reactions, electrolytes and ionic conduction (qualitative).',
      'Working scientifically: fair comparison of conditions; distinguishing observation from inference.',
    ],
    modelLeavesOut: [
      'Checkpoint observations reproduce the cKit guide’s example outcomes (teacher guide pp. 3–8); real samples vary with concentration, temperature, wool grade and aeration. No corrosion rate, percentage or lifetime forecast is modelled.',
      'ACME is a simplified teaching model: anode and cathode sites are distributed across the surface and shift over time; passivation, films and local chemistry are omitted.',
      'Bubbles are not identified as a specific gas in the model: peroxide can release oxygen, so fizz alone is not evidence of hydrogen or of any corrosion rate.',
      'The protective-choice question is a classroom simplification (reduce wetting / keep an intact barrier). Real coastal steelwork needs coating systems, inspection regimes and standards-based engineering assessment beyond this game.',
    ],
  },
  {
    id: 'copper-displacement-lesson',
    experimentId: 'mr-copper-miss-sulfate',
    title: 'Mr. Copper and Miss Sulfate: displacement in blue copper sulfate',
    audience: 'Learners aged 13–18, including low-connectivity classrooms; no prior electrochemistry assumed — oxidation and reduction are introduced qualitatively in the lesson. Pair or single-device work is fine.',
    pacingEstimate: 'Estimate 45–60 minutes: 5 minutes prediction, 15–20 minutes of specimen trials and comparison, 15 minutes explanation, and 5–10 minutes discussion.',
    apparatusOverview: [
      'Six virtual beakers of blue copper sulfate solution, one per specimen metal (Mg, Al, Zn, Fe, Sn, Pb); only the specimen changes.',
      'Frozen evidence notebook recording each trial’s outcome and the learner’s own observation words.',
      'The guide’s copper-sulfate activity order (Mg → Al → Zn → Fe → Sn → Pb → Cu), kept visibly separate from the seawater galvanic series used for boats.',
    ],
    virtualSequence: [
      'Choose a specimen metal and commit the outcome prediction (copper coating / slow subtle change / little visible change) before running.',
      'Run the trial; record what changed (deposit, bubbles, blue fading, cloudiness) before interpreting it.',
      'Use “Try again” to run further specimens; earlier outcomes stay frozen in the notebook and on the beakers.',
      'Compare the recorded outcomes against the activity order, separating position from observed speed (aluminium passivation).',
      'Answer the eight explanation items, then discuss the seawater-series boundary.',
    ],
    observationExamples: [
      'Mg: rapid reaction — a reddish copper deposit forms and bubbles rise.',
      'Al: delayed start behind the oxide film, then copper deposits and the blue fades.',
      'Zn: a dark/reddish copper deposit forms. Fe: a reddish copper deposit forms (deposited copper, not rust).',
      'Sn: slow, subtle change — the solution clouds. Pb: little visible change in the guide interval.',
      'These are qualitative guide example outcomes (pp. 9–16), not timed rates or guarantees for every real sample.',
    ],
    misconceptions: [
      '“Fastest-looking means most reactive.” Observed rate mixes activity with surface conditions — aluminium is second in the order yet delayed by its oxide film (passivation).',
      '“Iron’s reddish coating is rust.” It is copper deposited from the solution while the iron dissolves beneath it.',
      '“Electrons swim through the solution.” The specimen hands electrons to copper ions at its surface; ions carry charge in the liquid.',
      '“Lead showed nothing, so lead is below copper.” Little visible in the interval is a rate observation; the guide places lead just above copper.',
      '“This order picks boat anodes.” A copper-sulfate displacement ranking is not the seawater galvanic series.',
    ],
    discussionPrompts: [
      'Which observations could a camera record (deposit, bubbles, fading, cloudiness), and which are interpretations (oxidation, reduction)?',
      'Why can aluminium be second in the order yet slow to show change?',
      'What does the fading blue tell you that the deposit alone does not?',
      'Where do tin and lead sit relative to copper, and what exactly did the guide observe for each?',
      'Why must the seawater galvanic series stay separate from this beaker order?',
    ],
    assessment: [
      'First prediction: copper coating / slow subtle change / little visible change against the guide outcome for the chosen specimen.',
      'Eight explanation items cover the displacement mechanism (oxidation of the specimen, reduction of copper ions), blue-fade evidence, aluminium passivation versus activity, deposit identity (copper, not rust), the Sn/Pb boundary, the activity-order sequence, and the not-seawater limit.',
      'Teacher import records prediction grade and choice, explanation attempts, first-try status and missed item ids as formative evidence, not a school grade.',
    ],
    sourceTrace: [
      'cKit teacher guide pp. 9–16 (example observations per metal; proposal §6 table); see GUIDE_EXP2 in src/content/experimentDefs.ts.',
      'docs/science-sources.md §9 (Experiment 2 modelling decisions).',
      'The order is the guide’s classroom copper-sulfate activity order — explicitly not the seawater galvanic series (§1).',
    ],
    supervisedLabSafetyNote: 'Supervised-lab note: use the virtual bench by default — the app models no preparation and needs none. Any physical copper-sulfate comparison requires the school’s risk assessment, teacher supervision, eye protection and gloves, small quantities only, no ingestion, and approved chemical disposal; copper sulfate must never be mouth-pipetted or poured away without local approval.',
    objectives: [
      'Record observations (deposit colour, bubbles, blue fading, cloudiness) separately from mechanistic interpretation.',
      'Explain displacement as oxidation of the specimen and reduction of copper ions to deposited copper metal.',
      'Order Mg → Al → Zn → Fe → Sn → Pb against copper, and separate intrinsic activity from observed rate using aluminium passivation as the case.',
      'Identify deposits correctly (copper metal; iron’s coating is not rust) and read solution colour/cloudiness as evidence.',
      'State the limits: qualitative guide outcomes in copper sulfate — not rates, and not the seawater galvanic series.',
    ],
    steps: [
      'Predict: what will mainly happen to this specimen in the copper sulfate? Commit before running.',
      'Run specimens in turn (Mg, Al, Zn, Fe, Sn, Pb); use “Try again” to compare, keeping earlier evidence frozen in the notebook.',
      'Read the beakers and the recorded-observations list together: deposit, bubbles, fading and cloudiness are observations — say what changed before saying why.',
      'Discuss the evidence: who is oxidised, who is reduced, and which changes are coatings versus solution changes.',
      'Complete the explanation/assessment items (retry allowed; misconception feedback names each wrong idea, including calling iron’s coating rust).',
      'Plenary: what the trials show (guide order and qualitative outcomes; Al delayed by passivation) and what they cannot show (rates, times, seawater rankings).',
    ],
    safetyNotes: [
      'This is a virtual bench: copper sulfate solution is a fixed simulation condition. The app gives no concentration, quantity or preparation procedure — do not have learners prepare blue copper sulfate from chemicals for this activity.',
      'If your school runs a physical copper-sulfate comparison under its own risk assessment, copper sulfate is harmful if swallowed and irritating: teacher supervision, eye protection and gloves, small quantities only, no eating or drinking at the bench, and approved disposal (never pour down the sink unless local rules allow).',
      'Metal specimens can have cut edges: handle physical strips as your risk assessment directs (tweezers/gloves if directed), wash hands afterwards, and keep specimens and solutions away from mouths and eyes.',
    ],
    standards: [
      'Electrochemistry: displacement reactions and oxidation/reduction (qualitative); the reactivity (activity) series for a named solution.',
      'Working scientifically: fair comparison with one variable changed (the specimen); distinguishing observation from inference; stating the limits of qualitative evidence.',
    ],
    modelLeavesOut: [
      'Outcomes reproduce the guide’s example observations (pp. 9–16); real specimens vary with surface preparation, concentration, temperature and time. No times, rates, masses or quantities are modelled.',
      'Oxidation/reduction are qualitative (electrons lost/gained at the surface) without half-equations, moles or balancing.',
      'Passivation is taught through aluminium’s oxide film; lead’s little-visible-change is reported as an interval observation without inventing a mechanism beyond the guide.',
      'This activity order must not be used for seawater material choices: marine galvanic rankings (with alloy-variable aluminium) are separate sourced content.',
    ],
  },
  {
    id: 'fruit-juice-shipyard-lesson',
    missionId: 'shipyard',
    experimentId: 'fruit-juice-objective',
    title: 'Fruit Juice Objective: a potential difference in a fruit cell — then Kojo’s sacrificial anode',
    audience: 'Learners aged 13–18, including low-connectivity classrooms; no prior electrochemistry assumed, with circuit vocabulary scaffolded in the lesson. Pair or single-device work is fine.',
    pacingEstimate: 'Estimate 50–65 minutes: 5 minutes prediction, 20–25 minutes of pair/control trials, 15 minutes explanation and 10 minutes discussion. The optional shipyard transfer adds 10–15 minutes.',
    apparatusOverview: [
      'Sample strips (Mg, Al, Zn, Fe, Sn, Pb, Cu and a glass control) paired against copper in fruit juice.',
      'Both meter clips attached or released, plus guide and reversed lead arrangements.',
      'Voltmeter channel for potential difference and a linked anode/cathode channel.',
      'Controls that must stay conceptually separate: glass gives no meaningful reading, copper against copper reads a true zero, and disconnected clips mean no reading.'
    ],
    virtualSequence: [
      'Choose the sample strip, clips and lead arrangement, then predict which strip is the anode.',
      'Run each guide pair against copper and record the signed potential difference.',
      'Order the readings, then run the glass, copper-identical, reversed-lead and disconnected controls.',
      'Trace electrons through the metal wire and ions through the liquid; distinguish open-circuit voltage from current.',
      'Answer the eight explanation items before transferring the principle — not the fruit-cell numbers — to Kojo’s sacrificial anode.'
    ],
    observationExamples: [
      'Guide example readings against copper: Mg 1.800 V, Al 0.920 V, Zn 0.820 V, Fe 0.550 V, Sn 0.400 V and Pb 0.280 V.',
      'For the guide metals the sample strip is the anode; reversing the leads changes the sign, not the anode.',
      'Glass is nonconductive and gives no meaningful reading; copper against copper reads a true 0 V.',
      'These fruit-juice values are illustrative classroom examples, not standard potentials or measurements from a real device.'
    ],
    misconceptions: [
      '“The juice creates voltage by itself.” Copper against copper reads zero; dissimilar strips create the potential difference.',
      '“Electrons swim through the juice.” Ions carry charge in the liquid; electrons move through metal.',
      '“Voltage flows through the wire.” Potential difference is between two points; current is the flow and is essentially absent at the voltmeter.',
      '“Swapping leads makes the other strip the anode.” It reverses the sign only.',
      '“Use the fruit-cell zinc value to size a ship anode.” Fruit-cell examples and seawater design values must stay separate.'
    ],
    discussionPrompts: [
      'Why are “no meaningful reading” for glass and “true zero” for copper against copper different results?',
      'What changes when the leads reverse, and what stays the same?',
      'Where are the charge carriers in each leg of the circuit?',
      'How can a meter show a potential difference while essentially no current flows?',
      'Which part of the fruit-cell result transfers to the shipyard, and which numbers must not?'
    ],
    assessment: [
      'First prediction: the sample strip is the anode for the guide metals; copper/glass controls are interpreted separately.',
      'Eight explanation items cover dissimilar potentials, pathways, electron direction/order, lead reversal, glass, open-circuit voltage and shipyard transfer.',
      'Teacher import records prediction grade and choice, explanation attempts, first-try status and missed item ids as formative evidence, not a school grade.',
      'When the shipyard mission is assigned, its prediction and two explain/quiz questions travel with that mission pack.'
    ],
    sourceTrace: [
      'cKit teacher guide pp. 17–22 (illustrative fruit-juice potentials against copper); see GUIDE_EXP3 in src/content/experimentDefs.ts.',
      'docs/science-sources.md §1 (adopted classroom-cell values and the separate seawater series used by the shipyard mission).',
      'Reversed-lead sign behaviour follows the guide setup recorded in the experiment definition.'
    ],
    supervisedLabSafetyNote: 'Supervised-lab note: use the virtual bench by default. Any physical fruit-cell analogue requires the school’s risk assessment, a no-tasting rule and handwashing, smoothed strip edges, an allergy-aware alternative, and correct meter terminals; never reuse fruit-cell values for real anode sizing.',
    objectives: [
      'Explain that two dissimilar metals in an electrolyte show a potential difference, and predict which strip is the anode.',
      'Describe the two pathways of a working cell: electrons through the metal wire, ions through the liquid.',
      'Distinguish open-circuit voltage from current: a voltmeter reads a potential difference while drawing essentially no current.',
      'Interpret controls honestly: a glass strip gives no meaningful reading (no complete circuit), while copper against copper reads a true zero.',
      'Transfer the principle — not the numbers — to sacrificial-anode protection of a steel hull.',
    ],
    steps: [
      'Predict: in the Fruit Juice Objective, choose which strip will be the anode before running any trial.',
      'Run the guide pairs against copper (Mg, Al, Zn, Fe, Sn, Pb) and record each potential difference; order the readings and compare with the activity series.',
      'Run the controls: the glass strip (no reading, even with clips attached) and copper against copper (true 0.000 V). Ask what each result rules out.',
      'Reverse the meter leads on one pair and observe the sign change; agree that the anode is unchanged.',
      'Discuss the evidence recap and circuit diagram: dissimilar potentials, electron/ion pathways, open-circuit voltage vs current.',
      'Complete the explanation/assessment items (retry allowed; misconception feedback names each wrong idea).',
      'Optional application: open the shipyard challenge. Use its own seawater values and design assumptions — the fruit-cell guide values are classroom examples and must not size a real anode.',
      'Plenary: what is universal here (the principle and the order of reactivity) and what is example-specific (the exact fruit-juice voltages).',
    ],
    safetyNotes: [
      'Fruit juice and metal strips are low-risk, but do not taste anything that has been in the cell; wash hands after handling.',
      'Sand/file sharp strip edges before use; dispose of used juice down the sink and wipe strips dry after the lesson.',
      'Citrus allergies: offer the sealed-juice or alternative electrolyte handling route where needed.',
      'Voltages are around a volt or less — electrically harmless — but teach correct meter handling (right terminals, no shorting with other supplies).',
    ],
    standards: [
      'Electrochemistry: galvanic cells, electrode potential difference, anode and cathode reactions (qualitative).',
      'Electric circuits: potential difference vs current; open-circuit voltage.',
    ],
    modelLeavesOut: [
      'The fruit-cell voltages are the cKit guide’s illustrative examples for strips in fruit juice (proposal §6), not standard potentials and not measurements from a real device; real readings vary with juice acidity, strip surface and oxide (especially aluminium), temperature and meter resistance.',
      'Half-equations and ion identities are treated qualitatively; no quantitative current or power model is offered.',
      'The shipyard challenge uses its own seawater galvanic values and design rules (DNV-RP-B401 context in docs/science-sources.md). Fruit-cell numbers must never be reused as ship values.',
    ],
  },
  {
    id: 'poly-coat-can-lesson',
    missionId: 'shipyard',
    experimentId: 'poly-coat',
    title: 'Poly Coat: aluminium, oxide passivation and the polymer liner',
    audience: 'Learners aged 13–18, including low-connectivity classrooms; no prior electrochemistry assumed, with acid/base and passivation vocabulary scaffolded in the lesson. Pair or single-device work is fine.',
    pacingEstimate: 'Estimate 50–70 minutes: 5 minutes prediction, 20–25 minutes comparing samples and environments, 15–20 minutes explanation and 10 minutes discussion. The damaged-sample/panel extension is optional.',
    apparatusOverview: [
      'Soda-can aluminium samples: polymer-lined as supplied, bare with the liner removed, and a clearly labelled scratched/damaged model extension.',
      'Six virtual environments: water, cola, vinegar, strong acid, strong base, and copper sulfate + salt.',
      'Recorded reaction-observation channel and a layer cross-section that follows the selected trial.',
      'Fictional panel-inspection strip for transfer; it reads recorded evidence and is not a structural safety judgement.'
    ],
    virtualSequence: [
      'Choose a sample and environment, then predict which environment attacks bare aluminium most vigorously.',
      'Run the bare sample across the environments and record only what happened to the aluminium.',
      'Repeat key environments with the liner in place and compare like-for-like.',
      'Try the labelled damaged-sample extension to locate attack at a barrier break.',
      'Answer the ten explanation items, then justify a fictional panel coating and maintenance plan.'
    ],
    observationExamples: [
      'Bare aluminium: little detectable reaction in water; slow, subtle dulling in cola/vinegar; vigorous bubbling and possible heat in strong acid or strong base; reddish-brown deposited copper in copper sulfate + salt.',
      'With the polymer liner: little detectable reaction in the mild environments, while both strong environments can react vigorously and leave the polymer film behind.',
      'Damaged-sample outcomes are a labelled model extension for barrier breaks, not guide observations.',
      'Representative qualitative guide outcomes only — no dissolution rates, mass losses or guarantees for every sample.'
    ],
    misconceptions: [
      '“Aluminium never reacts” or “the oxide and polymer liner are the same layer.” Passivation is natural; the liner is an applied polymer.',
      '“Slow change means nothing happened” or “sugar in cola attacks it.” Vinegar shows the same slow pattern; weak acids disturb the oxide slowly.',
      '“Only acids attack metals, so the strong-base result must be wrong.” Aluminium is amphoteric in these guide trials.',
      '“Bubbles are automatically oxygen” and “the reddish coating is rust.” The modelled gas is hydrogen; the coating is deposited copper, and rust is iron oxide.',
      '“Only the strongest pH matters” or “a coating protects forever.” Copper sulfate reacts without strong acid/base, and breaks in the barrier reopen the path.'
    ],
    discussionPrompts: [
      'What evidence separates aluminium’s natural oxide film from the applied polymer liner?',
      'Why do both strong acid and strong base attack the bare sample vigorously?',
      'How do you know the reddish-brown coating is deposited copper rather than rust?',
      'What does the copper-sulfate result warn against concluding from pH alone?',
      'Why does barrier continuity and maintenance matter more than “coated once”?'
    ],
    assessment: [
      'First prediction: strong acid or strong base is correct for the most vigorous bare-aluminium reaction in the guide pattern.',
      'Ten explanation items cover passivation, polymer difference, observation versus interpretation, weak-acid disturbance, amphoteric attack, hydrogen, liner-remains, deposited copper, pH limits and panel choice.',
      'Teacher import records prediction grade and choice, explanation attempts, first-try status, missed item ids and any reflection as formative evidence, not a school grade.',
      'When the shipyard mission is assigned, its prediction and two explain/quiz questions travel with that mission pack.'
    ],
    sourceTrace: [
      'cKit teacher guide pp. 23–28 (representative soda-can aluminium outcomes); see GUIDE_EXP4 in src/content/experimentDefs.ts.',
      'docs/science-sources.md §8 (Experiment 4 modelling decisions).',
      'The scratched/damaged sample and panel-inspection strip are labelled model extensions, separated from guide observations.'
    ],
    supervisedLabSafetyNote: 'Supervised-lab note: virtual bench only. Do not reenact the modelled strong-acid, strong-base or copper-sulfate trials; any physical analogue belongs only in teacher-demonstration territory under the institution’s risk assessment (with hydrogen, heat, eye-protection, dilute-quantity and approved-disposal controls).',
    objectives: [
      'Distinguish naturally occurring aluminium oxide passivation from an applied polymer coating (the can liner).',
      'Compare soda-can aluminium — lined versus bare — across six environments: water, cola, vinegar, strong acid, strong base, copper sulfate + salt.',
      'Explain amphoteric behaviour: strong acid and strong base both attack aluminium vigorously, producing hydrogen.',
      'Distinguish deposited copper (from copper sulfate) from iron rust, and explain why pH strength alone does not predict every outcome.',
      'Justify a coating and maintenance choice for a fictional panel in salty wet exposure as a barrier-continuity model, not engineering advice.',
      'Tell the guide observations apart from the labelled scratched-liner model extension, and separate what was seen from what it means.',
    ],
    steps: [
      'Predict: with the liner removed, which environment will attack the aluminium most vigorously? Commit before running.',
      'Run the bare sample in all six environments; then repeat key environments with the liner in place and compare like with like.',
      'Inspect the layer afterwards (bench vessels + recorded-observations list): oxide disturbed, dulled, attacked, copper-coated, or liner left behind.',
      'Extension (labelled in the app, not a guide result): try the scratched-liner sample and the fictional panel-inspection spots — barrier breaks are where attack concentrates.',
      'Discuss: what the polymer barrier changed, what the oxide film did, and why strong acid/base overwhelm both stories.',
      'Complete the explanation/assessment items (retry allowed; feedback targets “rust” on aluminium, acids-only thinking, and bubbles-are-oxygen).',
      'Plenary: barrier continuity is the protection principle; breaks (scratches, damage) are where attack restarts.',
    ],
    safetyNotes: [
      'Virtual bench only: strong acid/base trials (bubbling, possible heat, hydrogen gas) and the copper-sulfate trial are simulated observations. Do not reenact them; the interface gives no concentrations, quantities or mixing instructions.',
      'The hydrogen produced in the modelled strong trials is a reason the real reactions belong in fume-cupboard, teacher-demonstration territory under your institution’s risk assessment — never unsupervised student practical work.',
      'If your school runs any physical aluminium/can comparison, follow your approved risk assessment (eye protection, small quantities of dilute reagents only, teacher handling of strong acid/base, approved disposal).',
    ],
    standards: [
      'Chemistry: reactivity of aluminium, passivation by oxide film, amphoteric behaviour in strong acid/base (qualitative).',
      'Materials: barrier coatings and the difference between deposited copper, corrosion and rust.',
    ],
    modelLeavesOut: [
      'Representative guide outcomes (teacher guide pp. 23–28) under comparable conditions; no corrosion or dissolution rates, mass losses or lifetimes are modelled, and real aluminium varies with alloy, surface condition and exposure history.',
      'Half-equations are treated qualitatively (aluminium reacts; hydrogen is produced); no stoichiometry or concentration dependence is modelled.',
      'Barrier model is binary (liner intact/removed; strong environments overwhelm it leaving the film behind) — real coatings fail by defects, ageing and damage mechanisms the game simplifies.',
      'The fictional-panel choice is a classroom application of barrier continuity, not a coating specification; real panels need standards-based coating systems and inspection regimes.',
      'The scratched-liner (damaged) sample and the panel-inspection strip are model extensions for transfer — clearly separated in the app from the guide observations, with no structural safety claim.',
    ],
  },
]
