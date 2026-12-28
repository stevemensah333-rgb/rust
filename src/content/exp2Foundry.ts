// Experiment 2 as a game ("Operation: Iron Shield", the foundry). Story, clue
// and reward text only: outcomes come from the domain, and Afua's later
// questions are the lab's own reviewed explanation items.
// Adapted from the team's Experiment 2 brief (28 Dec 2026). Changes from it
// follow the cKit Experiment 2 notes and the lesson that shares its dance
// story (Developing the Activity Series, ASM/CRISP): no temperature in degrees,
// aluminium starts late, tin turns cloudy, tin and lead may go in either order,
// iron takes the dance, and nothing names the solution before the reveal. The
// ship and its voyage belong to Experiment 1: here the learner is an intern
// under the materials engineer, and is paid for the work.
import type { MetalId } from './types'

export type SpecimenId = Exclude<MetalId, 'Cu'>

export const metalNames: Readonly<Record<MetalId, string>> = {
  Mg: 'Magnesium', Al: 'Aluminium', Zn: 'Zinc', Fe: 'Iron nail', Sn: 'Tin', Pb: 'Lead', Cu: 'Copper',
}

/** Reward amounts. Points come from thinking, never from tapping. */
export const FOUNDRY_POINTS = {
  prediction: 10,
  rankFirst: 150,
  rankLater: 75,
  hiddenFirst: 100,
  cardFirst: 25,
  questionFirst: 20,
} as const
export const FOUNDRY_MAX = 550

/** The intern's pay, in game money. Every finished job is paid; careful work earns more. */
export const PAY = { tests: 150, rankFirst: 100, rankLater: 50, hiddenFirst: 50, hiddenLater: 25, cardFirst: 25, cardLater: 10 } as const
/** Reactions to get right first time for the third star. */
export const CARDS_FOR_STAR = 3

export type SignId = 'coat' | 'bubbles' | 'fade' | 'cloudy' | 'late' | 'little'
export const signs: readonly { id: SignId; text: string }[] = [
  { id: 'coat', text: 'Reddish-brown coat' },
  { id: 'bubbles', text: 'Bubbles' },
  { id: 'fade', text: 'Blue fading' },
  { id: 'cloudy', text: 'Cloudy liquid' },
  { id: 'late', text: 'Slow to start' },
  { id: 'little', text: 'Little or no change' },
]

/** What the picture shows in each tube, in words, for anyone who cannot see it. The coat is not named before the reveal. */
export const sights: Readonly<Record<SpecimenId, string>> = {
  Mg: 'Bubbles stream up at once and a reddish-brown coat grows fast.',
  Al: 'Nothing happens at first. Later a reddish-brown coat grows and the blue fades.',
  Zn: 'A dark, reddish-brown coat covers the strip.',
  Fe: 'A reddish-brown coat grows on the nail.',
  Sn: 'The change is slow and slight. The liquid turns a little cloudy.',
  Pb: 'Little or no change to see.',
}
/** Short result tags, shown only once the learner has logged every tube. */
export const results: Readonly<Record<SpecimenId, string>> = {
  Mg: 'Bubbles, coat',
  Al: 'Late coat',
  Zn: 'Dark coat',
  Fe: 'Reddish coat',
  Sn: 'Slow, cloudy',
  Pb: 'Little change',
}

export const hiddenChoices: readonly { id: string; text: string; feedback: string }[] = [
  { id: 'rust', text: 'Rust', feedback: 'Rust needs iron. Zinc, magnesium and aluminium have no iron in them, yet they got the same coat.' },
  { id: 'copper', text: 'Copper', feedback: 'Yes! The coat is copper metal. It was hiding in the blue solution, which is copper sulfate. The iron nail is coated in copper too, not rust.' },
  { id: 'dirt', text: 'Dirt from the strips', feedback: 'We scrubbed every strip clean. The coat must have come out of the liquid.' },
]
export const HIDDEN_ANSWER = 'copper'

/** The dance, then what it stands for. */
export const beats: readonly { title: string; text: string }[] = [
  { title: 'A dance in the blue solution', text: 'Miss Sulfate is dancing with Mr. Copper. While he is dissolved, Mr. Copper is a copper ion: he is missing two electrons.' },
  { title: 'Mr. Iron walks in', text: 'Mr. Iron arrives alone. He is more reactive than Mr. Copper, which means he gives up electrons more easily.' },
  { title: 'The swap', text: 'Mr. Iron hands two electrons to Mr. Copper. Now Miss Sulfate dances with Mr. Iron, and Mr. Copper drops out as solid copper.' },
  { title: 'What really happened', text: 'Iron lost electrons: it was oxidised. Copper ions gained them: they were reduced. Sulfate only changed partners. The metals above copper on your list can all do this.' },
]
export const danceEquation = 'Fe + CuSO₄ → FeSO₄ + Cu'

export interface ReactionCard {
  id: string
  strip: MetalId
  /** Look of the liquid in the picture. */
  liquid: 'clear' | 'green' | 'milky'
  /** Metal that comes out, or null for no reaction. */
  deposit: 'silver' | 'lead' | null
  reactants: string
  prompt: string
  equation: string
  why: string
  hint: string
}
export const cards: readonly ReactionCard[] = [
  { id: 'zn-mg', strip: 'Zn', liquid: 'clear', deposit: null, reactants: 'Zn + MgSO₄', prompt: 'Zinc goes into magnesium sulfate. Will they react?', equation: 'Zn + MgSO₄ → no reaction', why: 'Zinc is below magnesium, so it cannot push magnesium out.', hint: 'Find zinc and magnesium on your list. Which is higher?' },
  { id: 'al-ag', strip: 'Al', liquid: 'clear', deposit: 'silver', reactants: 'Al + AgNO₃', prompt: 'Aluminium goes into silver nitrate. Silver is even less reactive than copper. Will they react?', equation: '2Al + 6AgNO₃ → 2Al(NO₃)₃ + 6Ag', why: 'Aluminium is above silver. Aluminium is oxidised, and silver ions are reduced to silver metal.', hint: 'Silver would sit below copper. Is aluminium higher than that?' },
  { id: 'cu-fe', strip: 'Cu', liquid: 'green', deposit: null, reactants: 'Cu + FeSO₄', prompt: 'Copper goes into iron sulfate. Will they react?', equation: 'Cu + FeSO₄ → no reaction', why: 'Copper is below iron, so it cannot push iron out. This is the dance in reverse, and it does not happen.', hint: 'Find copper and iron on your list. Which is higher?' },
  { id: 'zn-pb', strip: 'Zn', liquid: 'milky', deposit: 'lead', reactants: 'Zn + PbSO₄', prompt: 'Zinc goes into lead sulfate. Will they react?', equation: 'Zn + PbSO₄ → ZnSO₄ + Pb', why: 'Zinc is above lead. Zinc is oxidised, and lead ions are reduced to lead metal. Lead sulfate hardly dissolves, so in real life this is very slow.', hint: 'Find zinc and lead on your list. Which is higher?' },
]

const money = (n: number) => `$${n.toLocaleString('en-US')}`

export const foundryText = {
  title: 'Operation: Iron Shield',
  /** The official name gives the hidden metal away, so it waits for the reveal. */
  labBefore: 'Experiment 2: The mystery blue solution',
  labAfter: 'Experiment 2: Mr. Copper and Miss Sulfate',
  steps: ['Test tubes', 'Ranking', 'Reactions', 'Payday'],
  stepsLabel: 'Foundry progress',
  play: 'Play the foundry game',
  loading: 'Lighting up the foundry…',
  noGraphics: 'This device cannot draw the foundry, but every button still works.',
  afua: 'Engineer Afua',
  you: 'You',
  pay: 'Pay',
  money,

  cleanTitle: 'Your first day at the foundry',
  clean: 'Welcome, intern! I am Afua, the materials engineer, and you are working with me today. Six metals have come in. Your job is to spot how each one changes in this blue solution, and tell me which ones react most easily.',
  cleanWhy: 'Metals grow a thin skin of oxide in air. Scrub it off first, or it gets in the way.',
  scrub: 'Scrub the strips with steel wool',
  virtual: 'Virtual bench only. Do not try this without your teacher.',

  loadTitle: 'Load the test tubes',
  load: 'The strips are clean and shiny. Drag each one into a test tube, or tap a strip and then a tube.',
  loadCount: (n: number) => `${n} of 6 tubes loaded`,
  held: (name: string) => `${name} picked up. Now tap a tube.`,
  strip: (name: string) => `Pick up ${name.toLowerCase()}`,
  tube: (n: number) => `Tube ${n}`,
  emptyTube: 'Empty',
  dropIn: 'put it here',
  toPredict: 'All loaded. Make predictions',

  predictTitle: 'What will happen?',
  predict: (n: number, name: string) => `Tube ${n}: ${name.toLowerCase()}. What do you expect to see?`,
  predictChoices: [
    { id: 'deposit', text: 'A new coat forms on it' },
    { id: 'slow', text: 'A slow, small change' },
    { id: 'nothing', text: 'Little or no change' },
  ] as const,
  predictRest: 'Same for the rest',
  predictDone: 'Six predictions in. Watch all the tubes: which one starts first?',
  start: 'Start the 10-minute timer',

  watchTitle: 'Watch closely',
  watching: 'Ten minutes, speeded up. Which tube starts first? Does any start late?',
  noteTitle: 'Record what you see',
  note: (n: number, name: string) => `Tube ${n}: ${name.toLowerCase()}. Tick everything you see.`,
  record: 'Record this tube',
  unsure: 'I could not tell',
  replay: 'Watch again',
  recorded: (n: number) => `${n} of 6 tubes recorded`,
  noteDone: 'All six recorded. The magnesium tube also feels warmer than the others.',
  logTitle: 'Foundry log',
  logTubes: 'Write what you saw in your own words',
  logTubesHint: 'Which metals changed most? Which were hard to tell apart?',
  logRank: 'Why did you choose this order?',
  logRankHint: 'Say what you saw that helped you decide.',
  logLeft: (n: number) => `${n} letters left`,
  logNeeded: 'Afua wants your own words. Write a line in the foundry log.',
  logRead: 'From your log',
  logNames: { tubes: 'Tubes', rank: 'Ranking' } as Record<string, string>,
  toRank: 'Rank the metals',

  rankTitle: 'Rank the metals',
  rank: 'Put the most reactive metal at the top. Drag a metal to a place, or tap the metal and then the place.',
  rankPanel: 'Reactivity ranking',
  rankMost: 'Most reactive',
  rankLeast: 'Least reactive',
  rankPick: (name: string) => `Pick up ${name.toLowerCase()} to rank it`,
  rankPlace: (n: number) => `Place ${n}`,
  rankEmpty: 'empty',
  rankFree: 'Metals to rank',
  rankCheck: 'Check my ranking',
  rankWrong: (n: number) => `Not yet: ${n} of 6 in the right place. Think about aluminium. Was it slow because it is not reactive, or because its oxide skin held it back?`,
  rankRight: 'Your ranking fits the evidence. Aluminium is second: its tough oxide skin only delayed it. Tin and lead changed so little that these tubes cannot separate them, so either order counts. Other tests put tin just above lead.',

  hiddenTitle: 'There is a seventh metal',
  hidden: 'Look at the reddish-brown coat on four of your strips. None of them started that colour. So what is it?',
  slot7: 'Place 7',
  slot7Hint: 'Hidden metal',
  toStory: 'See how it got there',

  beatOf: (n: number) => `${n} of ${beats.length}`,
  back: 'Back',
  nextBeat: 'Next',
  toCards: 'Try some reactions',
  names: { Cu: 'Mr. Copper', SO4: 'Miss Sulfate', Fe: 'Mr. Iron' },

  cardTitle: (n: number) => `Will it react? ${n} of ${cards.length}`,
  cardYes: 'Yes, they react',
  cardNo: 'No reaction',
  cardRight: 'Right.',
  cardWrong: 'Not quite.',
  carryOn: 'Next',
  hint: 'Hint',

  questionTitle: (n: number, all: number) => `Afua asks: ${n} of ${all}`,

  toPay: 'Hand in your report',
  payTitle: 'Well done, intern!',
  payText: 'You spotted every change, put the metals in order and found the copper hiding in the blue solution. That is real materials engineering. Here is your pay.',
  paySlip: 'Your pay slip',
  payLines: { tests: 'Testing six metals', rank: 'Ranking the metals', hidden: 'Finding the hidden metal', cards: 'Predicting four reactions' },
  payTotal: 'Total pay',
  payNote: 'Game money, not real money.',
  starList: { finish: 'Finished the job', rank: 'Ranked the metals first time', cards: `Got at least ${CARDS_FOR_STAR} reactions right first time` },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  lab: 'Experiment 2 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Play again',
  onward: 'Back to town',
  gained: (n: number) => `+${n} points`,

  boardTitle: 'Signs to look for',
  board: ['Bubbles', 'A new solid', 'A colour change', 'Warmth'],
  boardAfterTitle: 'Remember',
  boardAfter: ['Fast does not always mean most reactive.', 'A coat can come from the liquid.'],
} as const
