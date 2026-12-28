// Experiment 1 as a playable voyage ("Operation: Iron Shield"). Story, crew,
// report and reward text only: chemistry comes from the domain, and the
// Captain's questions are the lab's own reviewed explanation items.
// Adapted from the team's Iron Shield brief (28 Dec 2026). Changes from the
// brief follow the cKit Experiment 1 teacher guide: no temperatures in degrees,
// bubbles only in cup 4, and the guide's own look times.
import type { SteelWoolMedium } from '../ui/labframe/steelWoolView'

export type CrewId = 'anode' | 'cathode' | 'metallic' | 'electrolyte'

export const crew: readonly { id: CrewId; name: string; line: string }[] = [
  { id: 'anode', name: 'Anode', line: 'I give electrons away. When iron does that, the metal starts to rust right where I stand.' },
  { id: 'cathode', name: 'Cathode', line: 'I collect the electrons. Oxygen and water take them from me.' },
  { id: 'metallic', name: 'Metallic path', line: 'I am the metal itself. I carry electrons from the anode to the cathode.' },
  { id: 'electrolyte', name: 'Electrolyte', line: 'I am the liquid. My ions carry charge and close the loop. Fewer ions, slower corrosion.' },
]

/** Reward amounts. Points come from thinking, never from tapping. */
export const POINTS = {
  prediction: 100,
  spotFirst: 50,
  questionFirst: 25,
  threatFirst: 100,
  threatLater: 50,
  protection: 100,
} as const

export const GAME_BUDGET = 5000
/** Story rule: money the ship needs to enter harbour. */
export const HARBOUR_RESERVE = 1500
export const HULL_START = 78
export const HULL_LOSS = 3
export const HULL_FLOOR = 40

export interface Threat {
  id: string
  text: string
  feedback: string
}

export const threats: readonly Threat[] = [
  { id: 'fresh', text: 'Fresh water with very few ions', feedback: 'Look at cup 1 again. With few ions, change was slow.' },
  { id: 'oxygen', text: 'Oxygen-rich water with no salt', feedback: 'Look at cup 3 again. Extra oxygen without salt showed no visible rust.' },
  { id: 'salt-oxygen', text: 'Salt water with plenty of oxygen, as at the waterline', feedback: 'Yes. Ions and oxygen together drove the fastest change, as in cup 4.' },
]
export const CORRECT_THREAT = 'salt-oxygen'

export type FixId = 'paint' | 'zinc' | 'current'

/** Game prices, not real ones. */
export const fixes: readonly { id: FixId; name: string; price: number; how: string; result: string }[] = [
  { id: 'paint', name: 'Barrier paint', price: 1500, how: 'Keeps the electrolyte off the steel while it stays unbroken.', result: 'The paint keeps salt water off the steel. The crew must keep checking it for scratches.' },
  { id: 'zinc', name: 'Zinc anodes', price: 2600, how: 'Zinc corrodes instead of the steel, until it is used up.', result: 'The zinc gives up electrons instead of the steel. It will need replacing when it is used up.' },
  { id: 'current', name: 'Impressed current', price: 4400, how: 'A power supply pushes current to protect the hull.', result: 'The current protects the hull while the power stays on.' },
]

/** Extra cue for the 15–20-minute look. Source: cKit Experiment 1 teacher guide, cup 4. */
export const warmCup: SteelWoolMedium = 'peroxideSalt'

export const quickNotes = ['No change I can see', 'Something changed'] as const

const money = (n: number) => `$${n.toLocaleString('en-US')}`

export const voyageText = {
  title: 'Operation: Iron Shield',
  labName: 'Experiment 1: Corrosion Exposure',
  steps: ['Crew', 'Test bench', 'Captain', 'Harbour'],
  stepsLabel: 'Voyage progress',
  points: 'Points',
  stars: 'Stars',
  starsText: (n: number) => `${n} of 3 stars`,
  budget: 'Game budget',
  hull: 'Hull',
  hullText: (n: number) => `Hull ${n}%, game meter`,
  money,
  simple: 'Simple version',
  simpleHint: 'No animation. Works with every screen reader.',
  play: 'Play the voyage',
  loading: 'Getting the ship ready…',
  noGraphics: 'This device cannot draw the ship, but every button still works.',
  captain: 'Captain Efua',
  ama: 'Engineer Ama',

  introTitle: 'Meet the ACME crew',
  intro: 'We are stuck at sea and the hull is rusting. Corrosion needs a crew of four. Tap each one to find out what it does.',
  introCount: (n: number) => `${n} of 4 met`,
  introDone: 'That is the full loop. Take away any one of them and corrosion stops.',
  toBench: 'Go to the test bench',
  meet: (name: string) => `Meet the ${name.toLowerCase()}`,

  /** Short names for the cup tags. */
  short: ['Water', 'Salt water', 'Peroxide', 'Peroxide + salt'],
  boardTitle: 'ACME notes',
  board: ['Steel wool is the anode, cathode and metallic path.', 'The liquid is the electrolyte.'],
  boardAfter: ['Weak electrolyte: slow corrosion.', 'Salt and oxygen: fastest.'],

  pourTitle: 'Fill the four cups',
  pour: 'The same steel wool sits in every cup. Tap each cup to pour in its liquid.',
  pourCount: (n: number) => `${n} of 4 cups filled`,
  pourCup: 'pour it in',
  cup: (n: number) => `Cup ${n}`,
  virtual: 'Virtual bench only. Do not mix these chemicals without your teacher.',
  toPredict: 'All filled. Make a prediction',

  predictTitle: 'Place your prediction',
  predict: 'Before the clock starts: which cup will show the most change by 24 hours? Tap it.',
  predictCup: 'will change the most',
  startClock: 'Start the clock',

  noteTitle: (look: string) => look,
  note: (n: number, liquid: string) => `Look closely at cup ${n}, ${liquid.toLowerCase()}. What do you notice?`,
  noteUnsure: 'I could not tell',
  noteRest: 'Same for the other cups',
  noteWhy: 'The guide gives no example for this moment, so the bench keeps the wool as it was.',
  noteDone: 'Logged for all four cups.',
  clock: 'Clock for all four cups',

  spotTitle: 'Spot the difference',
  spot: 'Things are happening! Tap the cup that changed the most.',
  spotCup: 'changed the most',
  spotWrong: 'Compare it with the others. Which wool is falling apart?',
  spotRight: 'Cup 4. Salt and peroxide together: bubbling, falling apart, and noticeably warmer than the other cups.',
  overnight: 'Wait until 24 hours',
  overnightDone: 'After 24 hours, plain water has rusted too. Only peroxide without salt still shows no visible rust.',
  toCaptain: 'Report to the Captain',

  questionTitle: (n: number, all: number) => `The Captain asks: ${n} of ${all}`,
  hint: 'Hint',
  carryOn: 'Next',

  threatTitle: 'Name the threat',
  threat: 'So which sea condition attacks our hull fastest?',
  fixTitle: 'Protect the hull',
  fix: `Choose one protection. Keep at least ${money(HARBOUR_RESERVE)} so we can pay to enter harbour.`,
  fixLeft: (n: number) => `leaves ${money(n)}`,
  fixShort: 'Under the harbour reserve',
  fixNote: 'Game prices, not real ones.',
  sail: 'Protect the hull and sail',

  dockTitle: 'Safe in harbour',
  dockSailing: 'Sailing for harbour…',
  dock: 'Everyone is ashore. Good work, engineer.',
  starList: { finish: 'Finished the voyage', threat: 'Named the threat first time', budget: 'Protected the hull and kept the harbour reserve' },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  lab: 'Experiment 1 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Sail again',
  onward: 'Back to town',
  gained: (n: number) => `+${n} points`,
  wrong: `The hull took damage: -${HULL_LOSS}%`,
} as const
