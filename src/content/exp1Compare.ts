// Content for Experiment 1's four-cup comparison and the optional "Break the
// ACME" activity. The mixing bench and the scenarios are adapted from the
// team's ampp_v2 prototype. Outcomes are NOT here: every look comes from the
// domain (src/sim/experiment.ts). ampp_v2's rust percentages, cup temperatures
// and points were left out: the cKit guide gives no numbers for them.
import type { SteelWoolMedium } from '../ui/labframe/steelWoolView'

export type ReagentId = 'water' | 'salt' | 'peroxide'

// Notes stay neutral descriptions: shown before the prediction, they must not
// give a mechanism the learner is asked about later (cKit Exp. 1 questions 3
// and 6: what peroxide contributes, what role salt plays).
export const reagents: readonly { id: ReagentId; name: string; formula: string; note: string }[] = [
  { id: 'water', name: 'Water', formula: 'H₂O', note: 'A clear liquid' },
  { id: 'salt', name: 'Table salt', formula: 'NaCl', note: 'White crystals, as used in cooking' },
  { id: 'peroxide', name: 'Hydrogen peroxide, 3%', formula: 'H₂O₂', note: 'A clear liquid, 3% strength' },
]

/** The guide's four cups (cKit Exp. 1 procedure p. 4), in the guide's order. */
export const guideCups: readonly (readonly ReagentId[])[] = [
  ['water'],
  ['water', 'salt'],
  ['peroxide'],
  ['peroxide', 'salt'],
]

/**
 * What every cup shares, so only the liquid changes (a fair test).
 * Source: cKit Exp. 1 materials list and procedure steps 1–4, p. 4: cups
 * labelled 1–4, 50 mL of liquid each, ½ tablespoon of salt in cups 2 and 4,
 * one piece of steel wool about the size of a sugar cube per cup, and the
 * same look times (procedure steps 5–7).
 */
export const fairTest = {
  title: 'Kept the same in every cup',
  same: [
    'One piece of steel wool, about the size of a sugar cube',
    '50 mL of liquid in the same kind of cup',
    'Cups 2 and 4 get the same amount of salt (½ tablespoon)',
    'The same clock and the same look times',
  ],
  changes: 'Only the liquid changes.',
} as const

/** A short role for each guide cup, from the owner's brief (24 Dec 2026): cup 1 is the comparison point. */
export const cupRole: Partial<Record<SteelWoolMedium, string>> = {
  water: 'Control',
}

/**
 * Extra cue shown with the guide example for Cup 4 once the 15–20-minute look
 * is reached. Source: cKit Experiment 1 teacher notes, p. 5 ("gaseous bubbles
 * observed in cup #4"; "the cup will feel noticeably warmer than the other
 * three"). The guide does not give a time for these notes or any temperature.
 */
export const lookCues: Partial<Record<SteelWoolMedium, string>> = {
  peroxideSalt: 'Bubbling, and noticeably warmer than the other cups',
}

export const compareText = {
  activities: 'Experiment 1 activities',
  compareTab: '1. Compare four cups',
  acmeTab: (won: number, all: number) => `2. Break the ACME (${won} of ${all})`,
  acmeLocked: 'Break the ACME opens after you explain your results.',
  mixTitle: 'Mix your four cups',
  mixHint: 'Pick an ingredient, then tap a cup. Tap again to take it out. Each cup holds the same steel wool.',
  quickFill: 'Fill the guide’s four cups',
  empty: 'Empty all cups',
  virtual: 'Virtual bench only. Do not mix these chemicals without your teacher.',
  cup: (n: number) => `Cup ${n}`,
  pour: (n: number, name: string, has: boolean) => `Cup ${n}: ${has ? 'take out' : 'add'} ${name}`,
  cupEmpty: 'Empty',
  cupDry: 'Salt only. Add a liquid.',
  cupNotGuide: 'Not one of the guide’s mixes. Use water or hydrogen peroxide, not both.',
  cupRepeat: (n: number) => `Same mix as cup ${n}`,
  cupReady: 'Ready to test',
  needFour: (n: number) => `${n} of 4 different guide mixes ready.`,
  toPredict: 'Continue to prediction',
  predictTitle: 'Predict before you see any result',
  start: 'Start the clock for all four cups',
  back: 'Back to mixing',
  watchTitle: 'Compare the cups as time passes',
  clock: 'Clock for all four cups',
  noReference: 'The guide gives no example result for this look, so the bench shows none. Write what you notice, or say you could not tell.',
  // Rules version 2 (owner ruling, 23 Dec 2026; cKit Exp. 1 student question 1, p. 7): at the
  // 15–20-minute look the learner writes a note before the guide example is shown.
  noteFirst: 'Look at each cup and write what you see. Then press “Show the guide example” for that cup. Your note is locked once you see the example.',
  exampleAfterNote: 'Write your note, then press “Show the guide example”.',
  revealExample: 'Show the guide example',
  revealFor: (n: number) => `for cup ${n}`,
  revealNeedsNote: (n: number) => `Write a note for cup ${n}, or choose “I could not tell”, before you see the guide example.`,
  revealedLocked: 'You have seen the guide example, so this note is locked.',
  revealsNeeded: 'Show the guide example for every cup before you move on.',
  stillNeedsReveal: (cup: number) => `Show the guide example for cup ${cup} first. That locks its note.`,
  noteThenGuide: 'Your note, then the guide example',
  noteLabel: (n: number, look: string) => `Cup ${n} note, ${look}`,
  notePlaceholder: 'What do you notice?',
  couldNotTell: 'I could not tell for the blank cups',
  notedAsUnknown: 'Could not tell',
  lockedLook: (look: string) => `The clock has moved past the ${look}, so these notes are locked. You can read them but not change them.`,
  notesNeeded: 'Add a note for every cup before you move the clock on.',
  tableTitle: 'Side by side',
  tableCup: 'Cup',
  notYet: 'Not reached yet',
  finishHere: 'Finish this step on the bench first.',
  // What to do now, for the strip above the bench. Derived from the bench state.
  doNow: {
    mix: 'Mix the four guide cups, then continue to your prediction.',
    predict: 'Predict which cup will change most, before you see any result.',
    note: (look: string) => `Write what you notice in each cup at the ${look}.`,
    reveal: 'Press “Show the guide example” for each cup. Your note is locked when you do.',
    move: (look: string) => `Move the clock to the ${look}.`,
    save: 'Compare the four cups, then save the comparison as evidence.',
  },
  yourPrediction: 'Your prediction',
  predictionApart: 'This stays separate from what you see.',
  sourceKey: 'How to read the cups',
  sourceDrawing: 'Drawing: the bench’s picture of the guide’s example. Not a real photo.',
  sourceGuide: 'Guide example: what students saw in the cKit teacher guide.',
  sourceNote: 'Your note: what you wrote yourself.',
  guideExample: 'Guide example',
  yourNote: 'Your note',
  noGuideExample: 'No guide example for this look',
  lookCloser: 'Look closer',
  atCup: (n: number) => `at cup ${n}`,
  closeLook: 'Close',
  upClose: (n: number, name: string) => `Cup ${n} up close: ${name}`,
  contents: (formulas: string) => `Holds ${formulas}`,
  ama: {
    mix: ['Mix four different cups, so you can see what each ingredient changes.', 'Try water, water with salt, peroxide, and peroxide with salt. “Fill the guide’s four cups” does it for you.'],
    predict: ['Pick the cup you expect to change most by the 15–20-minute look. A wrong prediction is fine.'],
    watch: ['Compare the cups at the same time on the clock. What differs between two cups, and what stays the same?', 'You can go back to an earlier look at any time. Save the comparison when you are ready to explain it.'],
  },
  save: 'Save this comparison as evidence',
  notSaved: 'Nothing was saved. Finish every look up to 15–20 minutes, with a note for every cup, then try again.',
  stillNeedsNote: (cup: number, look: string) => `Cup ${cup} still needs a note at the ${look}.`,
  saved: 'All four cups are saved in your notebook. Now explain what you saw.',
  single: 'Test one cup at a time instead',
  four: 'Compare all four cups instead',
  acmeTitle: 'Break the ACME',
  acmeIntro: 'Corrosion needs all four parts of the cell. Break one part to stop it. This activity is extra practice: it does not change your experiment result.',
  acmeReview: 'These are made-up practice cases written by the Rust Coast team. They are not your results and not official AMPP material, and a teacher has not checked them yet.',
  target: 'Protect',
  hint: 'Hint',
  pickDefence: 'Choose a defence',
  stopped: 'Corrosion stopped',
  active: 'Corrosion is active',
  cellOn: 'Cell complete',
  cellOff: 'Cell broken',
  next: 'Next scenario',
  allDone: 'You stopped corrosion in all three scenarios.',
} as const

export type AcmeLeg = 'A' | 'C' | 'M' | 'E'

export const acmeLegs: Readonly<Record<AcmeLeg, { name: string; on: string; off: string }>> = {
  A: { name: 'Anode', on: 'Iron gives up electrons', off: 'Zinc corrodes instead' },
  C: { name: 'Cathode', on: 'Oxygen takes electrons', off: 'No oxygen left' },
  M: { name: 'Metallic path', on: 'Carries electrons', off: 'Insulated' },
  E: { name: 'Electrolyte', on: 'Water and ions', off: 'Kept off the metal' },
}

// Scenario wording adapted from the team's ampp_v2 prototype. Made-up practice
// cases, not observations and not official AMPP material. Still waiting for
// educator/AMPP review (issue #38); see docs/science-sources.md.
export const acmeScenarios = [
  {
    id: 'cup',
    title: 'Steel wool in salty peroxide',
    story: 'In the guide’s example, cup 4 (peroxide with salt) fell apart fastest. Protect a fresh piece of steel wool that must stay in the same liquid.',
    target: 'Steel wool kept under salty peroxide in a lab cup',
    hint: 'The wool stays under the liquid, and the peroxide keeps giving off oxygen into it. What could stop the liquid touching the steel?',
  },
  {
    id: 'pipe',
    title: 'Iron pipe bolted to a copper valve',
    story: 'An iron pipe is bolted straight to a copper valve in wet soil. The iron next to the joint is corroding.',
    target: 'Iron pipe (anode) joined to a copper valve (cathode)',
    hint: 'You cannot dry out the ground or put a pipeline in a jar. Look at where the two metals touch.',
  },
  {
    id: 'bridge',
    title: 'Steel bridge in salt spray',
    story: 'Sea wind keeps this steel bridge wet with salty spray and brings plenty of oxygen.',
    target: 'Structural steel on the coast',
    hint: 'There is no second metal to insulate here. What still works outdoors, every day?',
  },
] as const

export interface AcmeDefence {
  id: string
  name: string
  note: string
  leg: AcmeLeg | null
  worksIn: readonly string[]
  win: string
  fail: string
}

export const acmeDefences: readonly AcmeDefence[] = [
  { id: 'coating', name: 'Barrier coating', note: 'Paint, epoxy or oil over the steel', leg: 'E', worksIn: ['cup', 'pipe', 'bridge'], win: 'An unbroken coating keeps the electrolyte off the steel. It only works while it stays intact.', fail: '' },
  // Review 24 Dec 2026: no longer "works" in the cup scenario. The wool is under the liquid, so there is nothing to dry.
  { id: 'desiccant', name: 'Drying pack', note: 'Soaks up moisture in a small closed space', leg: 'E', worksIn: [], win: '', fail: 'A drying pack only helps in a small, closed, dry space. Here the steel stays wet (under liquid, in wet soil or in sea spray), so the electrolyte stays.' },
  { id: 'washer', name: 'Insulating washer', note: 'Plastic between two metals', leg: 'M', worksIn: ['pipe'], win: 'The metals no longer touch, so electrons cannot pass from the iron to the copper.', fail: 'A washer only helps where two different metals touch. Here one piece of steel holds both the anode and the cathode.' },
  { id: 'zinc', name: 'Zinc coat', note: 'A more reactive metal on the steel', leg: 'A', worksIn: ['cup', 'pipe', 'bridge'], win: 'Zinc gives up electrons more readily than iron, so the zinc corrodes and the steel is spared.', fail: '' },
  // Review 24 Dec 2026: no longer "works" in the cup scenario. cKit Exp. 1 teacher notes p. 5: the peroxide breaks down into
  // water and oxygen inside cup 4, so sealing out the air does not remove the oxygen.
  { id: 'no-oxygen', name: 'Take out the oxygen', note: 'Seal the space and remove the air', leg: 'C', worksIn: [], win: '', fail: 'Sealing out the air does not work here. In the cup, the peroxide itself gives off oxygen. And you cannot seal a buried pipe or a whole bridge away from air.' },
  { id: 'salt', name: 'Extra salt', note: 'Sprinkle more salt on the surface', leg: null, worksIn: [], win: '', fail: 'More salt means more ions. That strengthens the electrolyte and helps the cell run.' },
]
