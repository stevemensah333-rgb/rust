import type { LessonPlan } from './types'

export const lessonPlans: LessonPlan[] = [
  {
    id: 'corrosion-exposure-acme-lesson',
    missionId: 'shipyard',
    experimentId: 'corrosion-exposure',
    title: 'Corrosion Exposure: ACME and the steel-wool comparison',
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
    id: 'fruit-juice-shipyard-lesson',
    missionId: 'shipyard',
    experimentId: 'fruit-juice-objective',
    title: 'Fruit Juice Objective: a potential difference in a fruit cell — then Kojo’s sacrificial anode',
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
    objectives: [
      'Distinguish naturally occurring aluminium oxide passivation from an applied polymer coating (the can liner).',
      'Compare soda-can aluminium — lined versus bare — across six environments: water, cola, vinegar, strong acid, strong base, copper sulfate + salt.',
      'Explain amphoteric behaviour: strong acid and strong base both attack aluminium vigorously, producing hydrogen.',
      'Distinguish deposited copper (from copper sulfate) from iron rust, and explain why pH strength alone does not predict every outcome.',
      'Justify a coating and maintenance choice for a fictional panel in salty wet exposure as a barrier-continuity model, not engineering advice.',
    ],
    steps: [
      'Predict: with the liner removed, which environment will attack the aluminium most vigorously? Commit before running.',
      'Run the bare sample in all six environments; then repeat key environments with the liner in place and compare like with like.',
      'Inspect the layer afterwards (bench vessels + recorded-observations list): oxide disturbed, dulled, attacked, copper-coated, or liner left behind.',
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
    ],
  },
]
