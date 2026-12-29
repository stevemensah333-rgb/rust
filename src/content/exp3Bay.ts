// Experiment 3 as a game ("Operation: Iron Shield", the electrical bay). Story,
// clue and reward text only. Voltages come from the domain (fruitCellGuideV) and
// Kwesi's later questions are the lab's own reviewed explanation items.
// Adapted from the team's Experiment 3 brief (29 Dec 2026), checked against the
// official cKit Lab 3 "Fruit Juice Objective" document. Changes from the brief:
// all six metals and glass are needed; glass gives no reading while copper with
// copper is a true zero; the beacon has its own game rule and must be connected
// the right way round; no clue shows the order before the learner ranks it.
import type { MetalId } from './types'

export type SampleId = MetalId | 'glass'
export type RankedId = Exclude<MetalId, 'Cu'>

export const sampleNames: Readonly<Record<SampleId, string>> = {
  Mg: 'Magnesium', Al: 'Aluminium', Zn: 'Zinc', Fe: 'Iron nail', Sn: 'Tin', Pb: 'Lead', Cu: 'Copper', glass: 'Glass rod',
}

/** Reward amounts. Points come from thinking, never from tapping. */
export const BAY_POINTS = {
  anode: 30,
  top: 30,
  rankFirst: 100,
  rankLater: 50,
  seriesFirst: 30,
  beaconFirst: 40,
  caseFirst: 35,
  questionFirst: 15,
} as const
export const BAY_MAX = 550

/** Game money. Every finished job is paid; careful work earns more. */
export const BAY_PAY = { tests: 150, rankFirst: 100, rankLater: 50, beaconFirst: 25, beaconLater: 10, caseFirst: 25, caseLater: 10 } as const
/** Case answers to get right first time for the third star. */
export const CASES_FOR_STAR = 3
/** Our beacon's own rule, in volts. A game value: real LEDs differ, and need enough current too. */
export const BEACON_VOLTS = 5

export const introBeats: readonly { title: string; text: string }[] = [
  { title: 'Meet Mr. Battery', text: 'You use him every day. Inside him, one material gives up electrons and another takes them. Electrons run round the wire and do a job on the way. That is corrosion, put to work!' },
  { title: 'Meet Mr. Orange', text: 'We usually eat him. But his sour juice is full of ions, so it can be the electrolyte, just like the salt water in Experiment 1.' },
  { title: 'Put them together', text: 'Push two different metals into an orange, join them with a wire, and you have all four parts of ACME: anode, cathode, metallic pathway and electrolyte. The orange is now a battery.' },
]

/** One step of the series job: predict, then see. */
export interface SeriesStep {
  id: string
  kind: 'volts' | 'connect'
  oranges: number
}
export const seriesSteps: readonly SeriesStep[] = [
  { id: 'two', kind: 'volts', oranges: 2 },
  { id: 'three', kind: 'volts', oranges: 3 },
  { id: 'connect', kind: 'connect', oranges: 3 },
  { id: 'four', kind: 'volts', oranges: 4 },
]

export interface CaseQuestion {
  id: string
  scene: 'ship' | 'statue'
  prompt: string
  choices: readonly { id: string; text: string; feedback: string }[]
  answer: string
}
export const caseNames = { ship: 'Case 1: a ship that corroded', statue: 'Case 2: the Statue of Liberty' } as const
export const cases: readonly CaseQuestion[] = [
  {
    id: 'ship-which', scene: 'ship', answer: 'aluminium',
    prompt: 'The USS Independence had aluminium parts touching steel parts in seawater. Within about a year there was serious corrosion. Which metal corroded?',
    choices: [
      { id: 'aluminium', text: 'The aluminium', feedback: 'Yes. In seawater, aluminium is more active than steel, so it was the anode and gave up the electrons.' },
      { id: 'steel', text: 'The steel', feedback: 'Steel can rust, but not first here. Which of these two metals gives up electrons more easily?' },
      { id: 'both', text: 'Both, by the same amount', feedback: 'When two different metals touch in seawater, they do not share the damage. One becomes the anode.' },
    ],
  },
  {
    id: 'ship-fix', scene: 'ship', answer: 'barrier',
    prompt: 'You are the engineer. How would you protect the aluminium?',
    choices: [
      { id: 'barrier', text: 'Keep the metals apart with a barrier, and add sacrificial anodes', feedback: 'Yes. The barrier breaks the metallic pathway, and an anode such as zinc corrodes instead of the ship.' },
      { id: 'copper', text: 'Bolt copper plates onto the aluminium', feedback: 'Copper is even less active than steel, so the aluminium would corrode faster. Look for a way to break the loop.' },
      { id: 'more-steel', text: 'Add more steel parts, to share the load', feedback: 'More steel means a bigger cathode, and that pulls even more electrons from the aluminium.' },
    ],
  },
  {
    id: 'statue-which', scene: 'statue', answer: 'iron',
    prompt: 'The Statue of Liberty has a copper skin held up by an iron frame. Over the years, water got in between them. Which metal corroded?',
    choices: [
      { id: 'iron', text: 'The iron frame', feedback: 'Yes. Iron is more active than copper, so the frame became a giant anode and rusted away.' },
      { id: 'copper', text: 'The copper skin', feedback: 'The copper turned green, but that thin layer helps protect it. Look at your voltage ranking: which is higher, iron or copper?' },
      { id: 'neither', text: 'Neither, because metal this thick cannot corrode', feedback: 'Thick metal still corrodes. It only takes longer. Which of the two would be the anode?' },
    ],
  },
  {
    id: 'statue-why', scene: 'statue', answer: 'barrier-failed',
    prompt: 'The builders had put a barrier between the iron and the copper. What went wrong?',
    choices: [
      { id: 'barrier-failed', text: 'The barrier broke down and held water, so the loop was complete', feedback: 'Yes. Metal, metal and water: the statue became a battery. In the 1980s the iron bars were replaced with stainless steel.' },
      { id: 'green', text: 'The green layer on the copper spread to the iron', feedback: 'The green layer belongs to the copper and stays on it. Think about what completes an ACME loop.' },
      { id: 'sun', text: 'Sunlight heated the statue too much', feedback: 'Heat alone does not make a corrosion cell. Which part of ACME did the leaking water add?' },
    ],
  },
]

const money = (n: number) => `$${n.toLocaleString('en-US')}`
const volts = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n).toFixed(3)}\u00a0V`

export const bayText = {
  title: 'Operation: Iron Shield',
  lab: 'Experiment 3: Fruit Juice Objective',
  steps: ['Orange lab', 'Ranking', 'Beacon', 'Real cases', 'Payday'],
  stepsLabel: 'Electrical bay progress',
  play: 'Play the electrical bay game',
  loading: 'Opening the electrical bay…',
  noGraphics: 'This device cannot draw the electrical bay, but every button still works.',
  kwesi: 'Engineer Kwesi',
  you: 'You',
  pay: 'Pay',
  money,
  volts,
  next: 'Next',
  back: 'Back',
  of: (n: number, all: number) => `${n} of ${all}`,
  hint: 'Hint',

  welcomeTitle: 'Welcome to the electrical bay',
  welcome: 'I am Kwesi, the marine electrical engineer. Afua says you did great work in the foundry, so you have been promoted! Our emergency beacon is dead, and we have no batteries. All we have is a crate of oranges.',
  welcomeWhy: 'Until now, corrosion was the enemy. Today it comes to the rescue.',
  begin: 'Start the job',
  toRoll: 'Get an orange',

  rollTitle: 'Roll the orange',
  roll: 'Roll it firmly on the bench. That breaks up the inside and lets the juice flow, so ions can move through it.',
  rollGo: 'Roll the orange',
  rolled: 'Lots of juice now. I have pushed in a copper strip: that one stays. Next we choose what goes beside it.',
  virtual: 'Virtual bench only. Never eat an orange that has had metal in it.',
  toPredict: 'Make predictions',

  predictTitle: 'What do you think?',
  predictAnode: 'When a test metal sits beside the copper, which one will corrode and give up electrons?',
  predictSample: 'The test metal',
  predictCopper: 'The copper',
  predictTop: 'Which metal will give the biggest voltage with copper?',
  predictTopHint: 'Think back to Afua’s foundry.',
  predictDone: 'Predictions in. Let us find out.',
  toTest: 'Start testing',

  testTitle: 'Test each strip',
  test: 'Drag a strip into the orange, or tap it. Read the meter, then record it.',
  testCount: (n: number) => `${n} of 8 recorded`,
  put: (name: string) => `Put ${name.toLowerCase()} in the orange`,
  orange: 'Orange',
  orangeEmpty: 'Drop a strip here',
  meter: 'Voltmeter',
  noReading: 'No reading',
  screenEmpty: '- - -',
  record: 'Record this reading',
  swap: 'Swap the leads',
  negative: 'The reading is negative, so the leads are the wrong way round. Swap them: red goes to the copper, black to the test metal.',
  swapped: 'Now it is positive. Swapping the leads changed the sign, not the metals. The test metal is still the one that corrodes.',
  readingPositive: (name: string, v: string) => `${name} with copper: ${v}.`,
  readingZero: 'Copper with copper: 0.000 V. A true zero, because both strips are the same metal.',
  readingNone: 'Glass with copper: no reading. Glass does not conduct, so there is no complete circuit. That is not the same as a true zero.',
  testDone: 'All eight recorded. These are example readings. A real orange would give slightly different numbers.',
  redOn: { sample: 'Red lead on the test strip', copper: 'Red lead on the copper' },
  logTitle: 'Bay log',
  logTests: 'Write what you noticed in your own words',
  logTestsHint: 'Which strip surprised you? What did glass and copper do?',
  logRank: 'What does a bigger voltage tell you about a metal?',
  logRankHint: 'Compare the top and the bottom of your ranking.',
  logLeft: (n: number) => `${n} letters left`,
  logNeeded: 'Kwesi wants your own words. Write a line in the bay log.',
  logRead: 'From your log',
  logNames: { tests: 'Tests', rank: 'Ranking' } as Record<string, string>,
  toRank: 'Rank the metals',

  panelLog: 'Voltage log',
  panelPair: 'With copper',
  panelVolts: 'Voltage',
  panelRank: 'Voltage ranking',
  rankTitle: 'Rank by voltage',
  rank: 'Put the biggest voltage at the top. Drag a metal to a place, or tap the metal and then the place.',
  rankMost: 'Biggest voltage',
  rankLeast: 'Smallest voltage',
  rankFree: 'Metals to rank',
  rankEmpty: 'empty',
  rankPlace: (n: number) => `Place ${n}`,
  rankCheck: 'Check my ranking',
  rankWrong: (n: number) => `Not yet: ${n} of 6 in the right place. Look at the first digit after the point, then the next one.`,
  rankRight: 'That is the same order as Afua’s ranking in the foundry! And look at tin and lead. In the test tubes nobody could tell them apart, but the meter can.',
  toSeries: 'Wire up the beacon',

  seriesTitle: 'Wake up the beacon',
  seriesWhy: (one: string) => `The beacon needs at least ${BEACON_VOLTS} V. One orange with magnesium and copper gives ${one}. If we join oranges in a row, copper to magnesium, their voltages add up. That is called a series circuit.`,
  seriesAsk: (n: number, one: string) => `One orange gives ${one}. What will ${n} oranges in series give?`,
  seriesNow: (n: number, v: string) => `${n} oranges: ${v}.`,
  seriesDark: `Not enough for our beacon yet. It needs ${BEACON_VOLTS} V.`,
  seriesEnough: 'That is enough. Now connect the beacon.',
  seriesMore: 'Four oranges, and the beacon is as bright as it gets!',
  seriesWrong: 'Not quite. Each orange adds the same amount. Add them up.',
  connectAsk: 'The beacon is an LED, so it only works one way round. Where does its + wire go?',
  connectCopper: 'To the copper end',
  connectMagnesium: 'To the magnesium end',
  connectWrong: 'Still dark. An LED only lets current through one way. On the meter, which strip had the red + lead when the reading was positive?',
  connectRight: 'It is alight! The copper end is the + end. Magnesium gives up electrons, and they pass through the beacon on their way round to the copper.',
  seriesNote: 'Voltage is only half the story. A real LED also needs enough current, and an orange gives very little. That is why some real orange batteries stay dark.',
  toCases: 'Look at two real cases',

  caseTitle: (n: number) => `Real case question ${n} of ${cases.length}`,
  caseAdvice: 'Same science, bigger metal.',
  toAsk: 'Answer Kwesi’s last questions',

  questionTitle: (n: number, all: number) => `Kwesi asks: ${n} of ${all}`,
  orderHow: 'Tap the steps in order. Tap one again to take it back.',
  orderCheck: 'Check the order',

  toPay: 'Hand in your report',
  payTitle: 'The dock is safe!',
  payText: 'You turned oranges into a battery, lit the beacon and explained two real cases. Here is your pay, and something for your wall.',
  paySlip: 'Your pay slip',
  payLines: { tests: 'Testing eight strips', rank: 'Ranking by voltage', beacon: 'Lighting the beacon', cases: 'Solving two real cases' },
  payTotal: 'Total pay',
  payNote: 'Game money, not real money.',
  starList: { finish: 'Finished the job', rank: 'Ranked the metals first time', cases: `Got at least ${CASES_FOR_STAR} case answers right first time` },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  labDone: 'Experiment 3 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Play again',
  onward: 'Back to town',
  gained: (n: number) => `+${n} points`,

  certTitle: 'Certificate of completion',
  certTo: 'Awarded to',
  certIntern: 'Shipyard intern',
  certFor: 'for making electricity from corrosion and lighting the emergency beacon',
  certStamp: 'Shipyard galvanic specialist',
  certPoints: 'Experiment 3 points',
  certAll: 'Best points, Experiments 1 to 3',
  certSign: 'Kwesi, marine electrical engineer',
  certNote: 'A game certificate. It is not a professional qualification.',

  cluesTitle: 'Bay clues',
  clues: ['Orange juice is the electrolyte.', 'Red lead to copper, black lead to the test metal.', 'Minus sign? Swap the leads.'],
  layers: { water: 'Seawater', trapped: 'Trapped salty water', zinc: 'Zinc anode', newBarrier: 'Barrier', barrier: 'Old barrier', aluminium: 'Aluminium', steel: 'Steel', iron: 'Iron frame', copper: 'Copper skin' },
} as const
