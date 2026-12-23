// Content for Experiment 1's four-cup comparison and the optional "Break the
// ACME" activity. The mixing bench and the scenarios are adapted from the
// team's ampp_v2 prototype. Outcomes are NOT here: every look comes from the
// domain (src/sim/experiment.ts). ampp_v2's rust percentages, cup temperatures
// and points were left out: the cKit guide gives no numbers for them.
import type { SteelWoolMedium } from '../ui/labframe/steelWoolView'

export type ReagentId = 'water' | 'salt' | 'peroxide'

export const reagents: readonly { id: ReagentId; name: string; formula: string; note: string }[] = [
  { id: 'water', name: 'Water', formula: 'H₂O', note: 'Moisture with some dissolved air' },
  { id: 'salt', name: 'Table salt', formula: 'NaCl', note: 'Dissolves into ions' },
  { id: 'peroxide', name: 'Hydrogen peroxide, 3%', formula: 'H₂O₂', note: 'Can supply extra oxygen' },
]

/** The guide's four cups (cKit Exp. 1 procedure p. 4), in the guide's order. */
export const guideCups: readonly (readonly ReagentId[])[] = [
  ['water'],
  ['water', 'salt'],
  ['peroxide'],
  ['peroxide', 'salt'],
]

/** Extra cue for a look, in the guide's words. Source: cKit Experiment 1 teacher guide, Cup 4 at 15–20 minutes. */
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
  cupDry: 'Dry salt: no liquid, so no electrolyte',
  cupNotGuide: 'Not one of the guide’s mixes. Take out the water or add salt.',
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
  noteLabel: (n: number, look: string) => `Cup ${n} note, ${look}`,
  notePlaceholder: 'What do you notice?',
  couldNotTell: 'I could not tell for the blank cups',
  notedAsUnknown: 'Could not tell',
  notesNeeded: 'Add a note for every cup before you move the clock on.',
  tableTitle: 'Side by side',
  tableCup: 'Cup',
  notYet: 'Not reached yet',
  finishHere: 'Finish this step on the bench first.',
  ama: {
    mix: ['Mix four different cups, so you can see what each ingredient changes.', 'Try water, water with salt, peroxide, and peroxide with salt. “Fill the guide’s four cups” does it for you.'],
    predict: ['Pick the cup you expect to change most by 24 hours. A wrong prediction is fine.'],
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

// Scenario wording adapted from ampp_v2; needs the same educator review as the other labs.
export const acmeScenarios = [
  {
    id: 'cup',
    title: 'Steel wool in salty peroxide',
    story: 'Your fourth cup fell apart fastest. Protect a fresh piece of steel wool in the same liquid.',
    target: 'Steel wool in a small, closed lab cup',
    hint: 'A lab cup is small enough to seal or dry. Which part of the cell can you take away?',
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
  { id: 'desiccant', name: 'Drying pack', note: 'Soaks up moisture in a small closed space', leg: 'E', worksIn: ['cup'], win: 'With no liquid there is no electrolyte, so the cell stops.', fail: 'A drying pack cannot dry out wet soil or sea spray.' },
  { id: 'washer', name: 'Insulating washer', note: 'Plastic between two metals', leg: 'M', worksIn: ['pipe'], win: 'The metals no longer touch, so electrons cannot pass from the iron to the copper.', fail: 'A washer only helps where two different metals touch. Here one piece of steel holds both the anode and the cathode.' },
  { id: 'zinc', name: 'Zinc coat', note: 'A more reactive metal on the steel', leg: 'A', worksIn: ['cup', 'pipe', 'bridge'], win: 'Zinc gives up electrons more readily than iron, so the zinc corrodes and the steel is spared.', fail: '' },
  { id: 'no-oxygen', name: 'Take out the oxygen', note: 'Seal the space and remove the air', leg: 'C', worksIn: ['cup'], win: 'With no oxygen to take the electrons, the cathode reaction stops.', fail: 'You cannot seal a buried pipeline or a whole bridge away from air.' },
  { id: 'salt', name: 'Extra salt', note: 'Sprinkle more salt on the surface', leg: null, worksIn: [], win: '', fail: 'More salt means more ions. That strengthens the electrolyte and helps the cell run.' },
]
