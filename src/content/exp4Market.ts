// Experiment 4 as a game ("Operation: Iron Shield", the market stall). Story,
// clue and reward text only. What each liquid does comes from the lab itself,
// and Kwabena's last questions are the lab's own reviewed explanation items.
// Adapted from the team's Experiment 4 brief (29 Dec 2026). Changes: the lab's
// own six liquids, all needed; no pH numbers; strong acid and strong base also
// attack the coated half; the can is a virtual demonstration with no amounts;
// the vendors' thank-you drink is sealed and kept away from the bench.

export type LiquidId = 'water' | 'cola' | 'vinegar' | 'strongAcid' | 'strongBase' | 'copperSulfateSalt'
export const liquidNames: Readonly<Record<LiquidId, string>> = {
  water: 'Water', cola: 'Cola', vinegar: 'Vinegar', strongAcid: 'Strong acid', strongBase: 'Strong base', copperSulfateSalt: 'Copper sulfate + salt',
}

/** What a learner can report seeing on the bare half, in words a camera could check. */
export type SightId = 'none' | 'dull' | 'bubbles' | 'copper'
export const sights: Readonly<Record<SightId, { text: string; short: string; coated: string }>> = {
  none: { text: 'Almost no change', short: 'Little change', coated: 'The coated half has not changed either.' },
  dull: { text: 'It went a little dull, slowly', short: 'Dull, slowly', coated: 'The coated half looks as good as new.' },
  bubbles: { text: 'Lots of bubbles, and metal is going', short: 'Bubbles hard', coated: 'Look at the coated half too: metal is going from behind the coating, and a thin film is left.' },
  copper: { text: 'A reddish-brown layer grew on it', short: 'Red-brown layer', coated: 'The coated half has not changed.' },
}

/** Points come from predicting, observing, deciding safely and explaining. Never from tapping. */
export const MARKET_POINTS = { most: 30, base: 30, look: 10, safe: 30, water: 40, salt: 40, questionFirst: 15 } as const
export const MARKET_MAX = 380
/** Questions to get right first time for the third star. */
export const QUESTIONS_FOR_STAR = 8

export const canSteps = ['sand', 'open', 'hang', 'pour'] as const
export type CanStep = (typeof canSteps)[number]

export const marketText = {
  title: 'Operation: Iron Shield',
  lab: 'Experiment 4: Poly Coat',
  steps: ['Market', 'Six liquids', 'Hidden layer', 'Questions', 'Friends'],
  stepsLabel: 'Market progress',
  play: 'Play the market game',
  loading: 'Opening the market stall…',
  noGraphics: 'This device cannot draw the market, but every button still works.',
  kwabena: 'Inspector Kwabena',
  you: 'You',
  badge: 'Badge',
  badgeNo: 'Not yet',
  badgeYes: 'Yours!',
  next: 'Next',
  back: 'Back',
  hint: 'Hint',
  gained: (n: number) => `+${n} points`,

  welcomeTitle: 'Welcome to the market',
  welcome: 'I am Kwabena, the coatings inspector. Kwesi told me about you and the oranges! The market needs our help. The drinks sellers have scratched cans that are going bad, and they are worried.',
  puzzleTitle: 'The puzzle',
  puzzle: 'Cola is an acid. The can is made of aluminium. So why does the cola not eat its way out? The sellers think the paint is only there to look nice. Let us find out what a coating really does.',
  begin: 'Help the sellers',
  toSand: 'Set up the bench',

  sandTitle: 'Make a fair test',
  sand: 'This strip is cut from a can, and it is coated all over. Sand one half down to bare metal. Then each strip shows both at once: coated and bare.',
  sandGo: 'Sand one half',
  sanded: 'Now you have a coated half and a bare half. I have made six the same, one for each liquid.',
  toPredict: 'Make predictions',

  predictTitle: 'What do you think?',
  predictMost: 'Which liquid will attack bare aluminium the hardest?',
  predictBase: 'A strong base is the opposite of a strong acid. Will it attack bare aluminium too?',
  predictYes: 'Yes, it will attack it',
  predictNo: 'No, only acids attack metal',
  predictDone: 'Predictions in. Now the test.',
  toTest: 'Start testing',

  testTitle: 'Test six liquids',
  test: 'Drag a jar to the beaker, or tap it. The strip goes in, and 15 minutes pass in a few seconds.',
  testVirtual: 'Virtual bench only. Strong acids and bases burn skin and eyes.',
  testCount: (n: number) => `${n} of 6 recorded`,
  pour: (name: string) => `Test the strip in ${name.toLowerCase()}`,
  beaker: 'Beaker',
  beakerEmpty: 'Drop a jar here',
  watching: 'Watch the strip…',
  look: (name: string) => `${name}: what do you see on the bare half?`,
  lookWrong: 'Look again through the magnifier. Compare the bare half with the coated half beside it.',
  lookRight: (name: string, seen: string, coated: string) => `${name}, bare half: ${seen.charAt(0).toLowerCase()}${seen.slice(1)}. ${coated}`,
  testDone: 'All six recorded. These are example results. A real strip could look a little different.',
  coated: 'Coated',
  bare: 'Bare',
  speeded: '15 minutes, speeded up',
  sight: { none: 'Little change', dull: 'A little dull', bubbles: 'Bubbling hard', copper: 'Reddish-brown layer' } as Readonly<Record<SightId, string>>,
  toLiner: 'Look inside a can',

  logTitle: 'Market log',
  logTests: 'Write what you noticed in your own words',
  logTestsHint: 'Which result surprised you? When did the coating help?',
  logLiner: 'What would you tell the sellers about their cans?',
  logLinerHint: 'What does the paint do? What does the inside layer do?',
  logLeft: (n: number) => `${n} letters left`,
  logNeeded: 'Kwabena wants your own words. Write a line in the market log.',
  logRead: 'From your log',
  logNames: { tests: 'Tests', liner: 'Advice' } as Record<string, string>,

  panelLog: 'Coating log',
  panelLiquid: 'Liquid',
  panelBare: 'Bare half',
  cluesTitle: 'Stall clues',
  clues: ['One half coated, one half bare.', 'Same time in every liquid.', 'Say what you see first. Explain it later.'],

  canTitle: 'What is hiding in the can?',
  canWarn: 'Virtual demonstration. Never try this yourself.',
  canStart: 'This can is full and sealed. We will take away its metal and see what is left. What do we do first?',
  canNext: 'What comes next?',
  canButtons: { sand: 'Sand off the paint', open: 'Open it, empty it, fill it with water', hang: 'Hang it from a rod', pour: 'Pour in copper sulfate and salt' } as Readonly<Record<CanStep, string>>,
  canDone: {
    sand: 'Bare metal on the outside. It was smart to sand it while it was full, because a full can is stiff.',
    open: 'The pressure is gone, and there is only water inside. Now it is safe to go on.',
    hang: 'The rod holds the can by its top, so the top stays out of the liquid.',
    pour: '',
  } as Readonly<Record<CanStep, string>>,
  canUnsafe: 'Stop! The can is still sealed, and fizzy drink pushes hard from inside. With the metal gone, it could burst. Get the can ready before any pouring.',
  canHangFirst: 'If we pour now, the can will tip and its top will sink into the liquid. Hold it up first.',
  canSealedHang: 'The rod goes through the opening, but the can is still closed.',
  canSandEarly: 'That is safe, but sand it first. A full can is stiff, so the paint comes off without crushing it.',
  waterAsk: 'The liquid will take away the metal. What will happen to the water inside the can?',
  waterChoices: [
    { id: 'stays', text: 'It will stay in place. Something else holds it.' },
    { id: 'spills', text: 'It will spill out and mix with the blue liquid.' },
    { id: 'none', text: 'Nothing will happen. The metal will not react.' },
  ],
  waterReady: 'Good, you have made up your mind. Now pour.',
  waterWait: 'Hours pass in a few seconds…',
  waterRight: 'You were right!',
  waterWrong: 'A surprise!',
  waterShown: 'The aluminium is gone, but the water is still there. A thin plastic liner was inside the can all the time, and it keeps the acid in the drink away from the metal. See the reddish-brown bits at the bottom? Mr. Copper is back.',
  saltAsk: 'Copper sulfate does very little to aluminium until we add salt. What does the salt do?',
  saltChoices: [
    { id: 'chloride', text: 'Its chloride ions break through the oxide film', feedback: 'Yes. Aluminium grows its own thin oxide film. Chloride ions from the salt break it open, so the copper sulfate can reach the metal.' },
    { id: 'heat', text: 'It makes the water hot', feedback: 'The reaction can get hot, but salt alone does not heat water. Think about what is on the surface of bare aluminium, even when we cannot see it.' },
    { id: 'glue', text: 'It sticks the copper to the can', feedback: 'Copper forms there without any glue. What has to be broken before the liquid can touch the metal?' },
  ],
  toAsk: 'Answer Kwabena’s questions',
  labels: { liner: 'Plastic liner', water: 'Water', copper: 'Copper', can: 'Aluminium can' },

  questionTitle: (n: number, all: number) => `Kwabena asks: ${n} of ${all}`,
  toFriends: 'Tell the sellers',

  endTitle: 'You made friends at the market!',
  end: 'The sellers cannot stop looking at the clear liner full of water. “We thought the paint was just for looks!” they laugh. From now on they will put scratched and dented cans aside.',
  endGift: 'They give you a cold drink from a good, sealed can, well away from the test bench, and hang a new sign on your stall.',
  sign: 'Trusted quality stall',
  photoTitle: 'Our market friends',
  photoAlt: 'A framed picture of you with Inspector Kwabena and two market sellers under a striped awning.',
  badgeTitle: 'Market Friends',
  badgeFor: 'for showing how coatings protect cans',
  badgeNote: 'A game badge. It is not a professional qualification.',
  vendors: 'Market sellers',
  starList: { finish: 'Finished the job', safe: 'Made every step safe first time', questions: `Got at least ${QUESTIONS_FOR_STAR} questions right first time` },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  labDone: 'Experiment 4 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Play again',
  onward: 'Back to town',
} as const
