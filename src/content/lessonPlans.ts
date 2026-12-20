import type { LessonPlan } from './types'

export const lessonPlans: LessonPlan[] = [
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
]
