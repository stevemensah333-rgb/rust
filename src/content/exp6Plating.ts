// Experiment 6 as a game ("Operation: Iron Shield", the plating floor). Story,
// clue and reward text only. What each circuit does to the penny comes from the
// lab itself, and Kobena's last questions are the lab's own reviewed items.
// Adapted from the team's Experiment 6 brief (29 Dec 2026). Kept from it: the
// recap of Experiments 1 to 5, gloves, wiring, both sides of the penny, power
// off before lifting, rinse and pat dry, and the bonus round (zinc on silver,
// then stray current). Changes: the learner wires the leads and tests reversed
// and no power; no recipe, amounts, strengths or thickness; the bonus is extra
// and never counts towards the lab. The team's epilogue comes in its own file.

export type RunId = 'correct' | 'reversed' | 'no-power' | 'long'
export const runNames: Readonly<Record<RunId, string>> = {
  correct: 'Red on zinc, side A', reversed: 'Leads swapped', 'no-power': 'Battery off', long: 'Side B, much longer',
}
/** What the learner can report seeing on the penny. */
export type SightId = 'bright' | 'duller' | 'copper'
export type GuessId = 'zinc-coating-on-penny' | 'coating-on-zinc-electrode' | 'no-zinc-coating-on-penny'

/** Points come from deciding, predicting, observing and explaining. Never from tapping. */
export const PLATING_POINTS = { prep: 20, wire: 40, guess: 10, look: 10, lift: 20, dry: 20, bonus: 30, questionFirst: 15 } as const
export const PLATING_MAX = 390
/** Questions to get right first time for the third star. */
export const PLATING_QUESTIONS_FOR_STAR = 6

export interface PlatingQuestion {
  id: string
  prompt: string
  answer: string
  choices: readonly { id: string; text: string; feedback: string }[]
}

export const prepQuestion: PlatingQuestion = {
  id: 'prep', answer: 'gloves',
  prompt: 'How should we get the penny ready?',
  choices: [
    { id: 'hands', text: 'Clean it, then carry it over in my bare hands', feedback: 'Skin leaves oil on the metal, and zinc does not stick well to oil. How can we keep it clean?' },
    { id: 'gloves', text: 'Put on gloves, clean it, and keep my skin off it', feedback: 'Yes. No oil on the penny, and nothing from the bath on your skin.' },
    { id: 'skip', text: 'Put it straight in. The bath will clean it.', feedback: 'Dirt and oil stay in the way, so the coating would be patchy. What should happen first?' },
  ],
}
export const liftQuestion: PlatingQuestion = {
  id: 'lift', answer: 'off',
  prompt: 'Both sides are done. How do we take the penny out?',
  choices: [
    { id: 'fast', text: 'Lift it out quickly with the power still on', feedback: 'The bubbles are hydrogen, and hydrogen can burn. A spark from a live wire is the last thing we want here.' },
    { id: 'off', text: 'Break the circuit first, wait for the bubbles to stop, then lift', feedback: 'Yes. Power off first, every time. No live wire near the hydrogen, and the coating stays clean.' },
    { id: 'zinc', text: 'Push it across onto the zinc strip', feedback: 'Then the penny would touch the zinc, and we could not say what the battery did. What should we switch off?' },
  ],
}
export const dryQuestion: PlatingQuestion = {
  id: 'dry', answer: 'pat',
  prompt: 'We rinse it straight away in clean water. How do we dry it?',
  choices: [
    { id: 'rub', text: 'Rub it hard until it shines', feedback: 'This coating is very thin, so rubbing could take it off again.' },
    { id: 'leave', text: 'Leave it wet', feedback: 'You know what water does to metal! Dry it, but be gentle.' },
    { id: 'pat', text: 'Pat it gently with a soft towel', feedback: 'Yes. Gentle hands keep a thin coating in place.' },
  ],
}
/** The bonus round: zinc on silver, then stray current. */
export const bonusQuestions: readonly PlatingQuestion[] = [
  {
    id: 'silver', answer: 'zinc',
    prompt: 'This ring is real silver. We hang it where the penny was, with the same bath and the same wiring. What will the new layer be made of?',
    choices: [
      { id: 'silver', text: 'More silver', feedback: 'Where would new silver come from? Only one metal is dissolving into this bath.' },
      { id: 'zinc', text: 'Zinc', feedback: 'Yes. The zinc strip feeds the bath, so the layer is zinc. Look closely: it is a little greyer than the silver under it.' },
      { id: 'copper', text: 'Copper from the wire', feedback: 'The wire is on the negative side, so it is not the metal that dissolves. Which strip is the anode?' },
    ],
  },
  {
    id: 'stray', answer: 'gone',
    prompt: 'Now I lift the black wire so it hovers just above the coated ring, without touching. What will happen to the zinc under the tip?',
    choices: [
      { id: 'more', text: 'The zinc gets thicker there', feedback: 'The wire is not touching, so it is the wire tip that pulls zinc in now. Where would that zinc come from?' },
      { id: 'gone', text: 'The zinc is pulled off there', feedback: 'Yes! The current leaves the coating under the tip, and the zinc goes with it. Some of it settles again beside the bare spot. That is stray current corrosion.' },
      { id: 'same', text: 'Nothing, because the wire is not touching', feedback: 'The bath still carries current across the gap. What happens to a metal where current leaves it?' },
    ],
  },
  {
    id: 'pipe', answer: 'out',
    prompt: 'Current can leak from an electric railway into a buried pipe. Where does the pipe lose metal?',
    choices: [
      { id: 'in', text: 'Where the current goes in', feedback: 'The metal is safe where current goes in. Think of the bare spot under the wire: was current going in or out there?' },
      { id: 'out', text: 'Where the current comes out', feedback: 'Yes. Where the current leaves, the pipe is the anode and loses metal. Engineers give the current a safe wire to go home by.' },
      { id: 'all', text: 'Everywhere, by the same amount', feedback: 'Stray current does its damage in one place. Watch where the current leaves the pipe.' },
    ],
  },
]

export const platingText = {
  title: 'Operation: Iron Shield',
  lab: 'Experiment 6: Silver Pennies',
  steps: ['Recap', 'Wire it up', 'Four runs', 'Bonus round', 'Sign-off'],
  stepsLabel: 'Plating floor progress',
  play: 'Play the plating floor game',
  loading: 'Opening the plating floor…',
  noGraphics: 'This device cannot draw the plating floor, but every button still works.',
  kobena: 'Engineer Kobena',
  signMeter: 'Sign-off',
  signNo: 'Not yet',
  signYes: 'Signed!',
  next: 'Next',
  back: 'Back',
  hint: 'Hint',
  gained: (n: number) => `+${n} points`,

  beats: [
    { title: 'Welcome to the plating floor', text: 'I am Kobena, the manufacturing engineer. This is your last lab, and everything you learned this summer meets here. Nanah says you make silver shine. Today you will make a copper penny look like silver.' },
    { title: 'What you bring with you', text: 'ACME from the harbour. Active metals from Afua’s foundry. Plus and minus from Kwesi’s oranges. Coatings from Kwabena’s market. And with Nanah, you saw a metal come back when it gained electrons. You need all five today.' },
    { title: 'The other way round', text: 'With the oranges, corrosion gave us electricity. Now we spend electricity from a battery to put metal on: a very thin coat of zinc. This is called electroplating.' },
  ],
  begin: 'Start the last lab',
  toPrep: 'Go to the bench',

  prepTitle: 'Get ready',
  toWire: 'Wire the battery',
  virtual: 'Virtual bench only. This is not a recipe, and the bath would burn skin.',

  wireTitle: 'Wire it up',
  wire: 'The penny must be the cathode, so zinc can land on it. Where does the red + lead go? Drag it, or tap a place. The black lead goes to the other one.',
  wireHint: 'Think of ACME: the anode is the metal that dissolves.',
  redLead: 'Red + lead',
  redTap: 'Red + lead: choose where it goes',
  zinc: 'Zinc strip',
  penny: 'Copper wire to the penny',
  connect: (name: string) => `${name}: connect the red + lead`,
  wiredCorrect: 'Red is on the zinc, and black is on the wire to the penny.',
  wiredReversed: 'Red is on the wire to the penny, and black is on the zinc.',
  toRuns: 'Go on',

  runTitle: (n: number) => `Run ${n} of 4`,
  setup: {
    correct: 'Red + is on the zinc, and black − is on the wire to the penny. Side A faces the zinc.',
    reversed: 'A fresh penny. The leads are swapped: red + is on the penny’s wire, and black − is on the zinc.',
    'no-power': 'A fresh penny, and red + is on the zinc again. But this time the battery is off.',
    long: 'Back to our coated penny. Flip it to side B, and leave the power on much longer.',
  } as Readonly<Record<RunId, string>>,
  guessAsk: 'What will happen?',
  guesses: [
    { id: 'zinc-coating-on-penny', text: 'A silver-coloured coat forms on the penny' },
    { id: 'coating-on-zinc-electrode', text: 'The coat forms on the zinc strip instead' },
    { id: 'no-zinc-coating-on-penny', text: 'No zinc coat forms on the penny' },
  ],
  start: 'Start the run',
  running: 'Time passes quickly…',
  look: 'What do you see on the penny?',
  sights: [
    { id: 'copper', text: 'Still copper-coloured, no coat' },
    { id: 'bright', text: 'A bright, silver-coloured coat' },
    { id: 'duller', text: 'A silver-coloured coat, but duller' },
  ],
  lookWrong: 'Look at the penny again. Compare it with the zinc strip.',
  lookRight: {
    correct: 'Look at that! And there may be small bubbles of hydrogen near the penny.',
    reversed: 'No coat. Swap the leads and the penny is not the cathode any more, so zinc does not land on it.',
    'no-power': 'No coat. Without the battery, nothing drives the zinc across.',
    long: 'A coat again, but this one looks duller. Longer is not always prettier.',
  } as Readonly<Record<RunId, string>>,
  nextRun: { reversed: 'Swap the leads', correct: 'Swap the leads', 'no-power': 'Switch the battery off', long: 'Flip the penny' } as Readonly<Record<RunId, string>>,
  toLift: 'Finish the penny',
  liftTitle: 'Finish the penny',

  logTitle: 'Plating log',
  logRuns: 'Write what you saw in the four runs',
  logRunsHint: 'Which runs put a coat on the penny? What was different?',
  logBonus: 'What did stray current do to the zinc coat?',
  logBonusHint: 'Where did the zinc go missing?',
  logLeft: (n: number) => `${n} letters left`,
  logNeeded: 'Kobena wants your own words. Write a line in the plating log.',
  logRead: 'From your log',
  logNames: { runs: 'Runs', bonus: 'Bonus' } as Record<string, string>,

  panelLog: 'Run log',
  panelRun: 'Run',
  panelSeen: 'Penny',
  short: { bright: 'Bright coat', duller: 'Duller coat', copper: 'No coat' } as Readonly<Record<SightId, string>>,
  /** The picture in words, for screen readers and for devices that cannot draw. */
  inWords: { bright: 'pale, shiny and silvery now', duller: 'pale grey, without much shine', copper: 'pinkish, the same as before' } as Readonly<Record<SightId, string>>,
  cluesTitle: 'Kobena’s rules',
  clues: ['No flames. Hydrogen can burn.', 'Keep the steel clips out of the bath.', 'The penny must not touch the zinc.'],
  labels: { zinc: 'Zinc strip', penny: 'Penny', sideA: 'Side A', sideB: 'Side B', ring: 'Silver ring', battery: 'Battery', off: 'Battery: off', on: 'Battery: on' },

  bonusTitle: 'Bonus round',
  bonusIntro: 'You have finished the penny. Do you want a harder one? This round gives extra points. You can also skip it.',
  bonusGo: 'Play the bonus round',
  bonusSkip: 'Skip to Kobena’s questions',
  bonusCount: (n: number) => `Bonus ${n} of 3`,
  strayLabels: { wire: 'Black − wire', zinc: 'Zinc coat', silver: 'Silver' },
  pipeLabels: { rail: 'Electric railway', in: 'Current goes in', out: 'Current comes out', pipe: 'Steel pipe' },
  toAsk: 'Answer Kobena’s questions',

  questionTitle: (n: number, all: number) => `Kobena asks: ${n} of ${all}`,
  many: 'There is more than one right answer. Choose all of them.',
  check: 'Check my answer',
  toDone: 'Hand in your report',

  endTitle: 'Signed off!',
  end: 'You wired it, tested it and explained it. The penny looks like silver, but you know it is copper with a thin coat of zinc. That is six labs, and all of them are done.',
  cardFrom: 'Plating floor',
  cardTitle: 'Final lab signed off',
  cardBy: 'Kobena, manufacturing engineer',
  cardNote: 'A game sign-off. It is not a professional qualification.',
  starList: { finish: 'Finished the job', wire: 'Wired the battery right first time', questions: `Got at least ${PLATING_QUESTIONS_FOR_STAR} questions right first time` },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  labDone: 'Experiment 6 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Play again',
  onward: 'Back to town',
} as const
