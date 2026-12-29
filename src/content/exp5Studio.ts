// Experiment 5 as a game ("Operation: Iron Shield", the restoration studio).
// Story, clue and reward text only. What happens to each spoon comes from the
// lab itself, and Nanah's last questions are the lab's own reviewed items.
// Adapted from the team's Experiment 5 brief (29 Dec 2026). Changes: the lab's
// "not touching" control is part of the test, in a glass dish; the bath is
// ready, with no recipe, amounts, temperature or smell; the relay plate is
// scrap, never a real part; aluminium is the anode, not "cathodic protection".

export type SetupId = 'contact' | 'noncontact' | 'dry'
export const setupNames: Readonly<Record<SetupId, string>> = {
  contact: 'On the foil', noncontact: 'Away from the foil', dry: 'On foil, no bath',
}

/** Points come from predicting, observing, working safely and explaining. Never from tapping. */
export const STUDIO_POINTS = { predict: 20, look: 10, mitts: 20, part: 30, plate: 40, questionFirst: 20 } as const
export const STUDIO_MAX = 340
/** Questions to get right first time for the third star. */
export const STUDIO_QUESTIONS_FOR_STAR = 4

export interface StudioQuestion {
  id: string
  prompt: string
  answer: string
  choices: readonly { id: string; text: string; feedback: string }[]
}
const PARTS = { anode: 'The anode', cathode: 'The cathode', pathway: 'The metallic pathway', electrolyte: 'The electrolyte' } as const

/** Which part of ACME explains each spoon. */
export const partQuestions: readonly StudioQuestion[] = [
  {
    id: 'who', answer: 'aluminium',
    prompt: 'Look at the spoon on the foil. Which metal gave away electrons?',
    choices: [
      { id: 'silver', text: 'The silver', feedback: 'The dark tarnish on the silver gained electrons and turned back into silver. So who gave them away? Remember which metals were the most active in Experiment 2.' },
      { id: 'aluminium', text: 'The aluminium foil', feedback: 'Yes. Aluminium is much more active than silver, so the foil is the anode. The tarnish takes the electrons and turns back into silver.' },
      { id: 'none', text: 'Neither, the heat did it', feedback: 'The spoon away from the foil sat in the same hot bath, and it stayed dark. Heat alone does not explain it.' },
    ],
  },
  {
    id: 'apart', answer: 'pathway',
    prompt: 'The spoon away from the foil stayed dark. Which part of ACME was missing?',
    choices: [
      { id: 'electrolyte', text: PARTS.electrolyte, feedback: 'That spoon was in the bath, so it had an electrolyte. What did the first spoon do that this one did not?' },
      { id: 'pathway', text: PARTS.pathway, feedback: 'Yes. The metals did not touch, so the electrons had no metal to travel through.' },
      { id: 'cathode', text: PARTS.cathode, feedback: 'The silver spoon was there, ready to be the cathode. How would electrons get to it?' },
    ],
  },
  {
    id: 'dry', answer: 'electrolyte',
    prompt: 'The dry spoon was touching foil, and it still stayed dark. Which part was missing?',
    choices: [
      { id: 'pathway', text: PARTS.pathway, feedback: 'It was touching the foil, so electrons had a metal path. What did the dry dish not have?' },
      { id: 'anode', text: PARTS.anode, feedback: 'The foil was there, ready to be the anode. What did the dry dish not have?' },
      { id: 'electrolyte', text: PARTS.electrolyte, feedback: 'Yes. With no bath, ions could not move, so the loop was not complete.' },
    ],
  },
]

export const plateQuestion: StudioQuestion = {
  id: 'plate', answer: 'foil',
  prompt: 'This plate has a very thin layer of silver, and it is tarnished. How should we bring it back?',
  choices: [
    { id: 'grind', text: 'Grind off the dark layer', feedback: 'That works on the tarnish, but it takes silver away too. This layer is so thin that we could go right through it.' },
    { id: 'bath', text: 'Put it in the bath without any foil', feedback: 'Think of the spoon that was away from the foil. What happened to it?' },
    { id: 'foil', text: 'Put it in the bath, touching the foil', feedback: 'Yes. All four parts of ACME are there, and no silver is rubbed away.' },
  ],
}

export const studioText = {
  title: 'Operation: Iron Shield',
  lab: 'Experiment 5: Quick Silver',
  steps: ['Studio', 'Three spoons', 'Close-up', 'Practice plate', 'Stamp'],
  stepsLabel: 'Studio progress',
  play: 'Play the studio game',
  loading: 'Opening the studio…',
  noGraphics: 'This device cannot draw the studio, but every button still works.',
  nanah: 'Engineer Nanah',
  stampMeter: 'Stamp',
  stampNo: 'Not yet',
  stampYes: 'Yours!',
  next: 'Next',
  back: 'Back',
  hint: 'Hint',
  gained: (n: number) => `+${n} points`,

  welcomeTitle: 'Welcome to the studio',
  welcome: 'I am Nanah, an aerospace engineer. I bring old silver back to life here, and I check silver parts for aircraft. Kwabena says you know your coatings. Come and help me!',
  puzzleTitle: 'The dark spoon',
  puzzle: 'This spoon is silver, but it looks almost black. Sulfur from the air joined with the silver and made silver sulfide. We call it tarnish. I could grind it off, but that takes silver away too. Can we turn the tarnish back into silver instead?',
  begin: 'Start work',
  toPredict: 'Make predictions',

  predictTitle: 'What will happen?',
  predictIntro: 'Three dark spoons, three places. Will the tarnish fade?',
  predictAsk: {
    contact: 'Spoon 1 goes in the hot bath, touching aluminium foil. Will its tarnish fade?',
    noncontact: 'Spoon 2 goes in the same hot bath, but it does not touch the foil. Will its tarnish fade?',
    dry: 'Spoon 3 touches foil in a dry dish, with no bath. Will its tarnish fade?',
  } as Readonly<Record<SetupId, string>>,
  yes: 'Yes, it will fade',
  no: 'No, it will stay dark',
  predictDone: 'Predictions in. Let us test all three together.',
  toTest: 'Set up the spoons',

  testTitle: 'Test three spoons',
  place: 'Drag a spoon to each place, or tap a place. I have made the bath already.',
  virtual: 'Virtual bench only. This is not a recipe for cleaning silver at home.',
  spoon: 'Dark spoon',
  spoonTap: 'Dark spoon: put it in the next free place',
  empty: 'Put a spoon here',
  placeTap: (name: string) => `${name}: put a spoon here`,
  startTimer: 'Start the timer',
  soaking: 'Several minutes pass in a few seconds…',
  look: (name: string) => `${name}: what do you see?`,
  faded: 'The dark tarnish faded and the silver is bright',
  dark: 'It is still dark',
  lookWrong: 'Look at that spoon again. Compare its colour with the others.',
  lookRight: {
    contact: 'Bright silver! And look at the foil: it went darker.',
    noncontact: 'Still dark, even in the same hot bath.',
    dry: 'Still dark. Touching was not enough on its own.',
  } as Readonly<Record<SetupId, string>>,
  seen: { faded: 'Bright', dark: 'Still dark' },
  mittsAsk: 'The bath is still hot. How will you take the spoons out?',
  mittsChoices: [
    { id: 'hands', text: 'With my bare hands' },
    { id: 'towel', text: 'With a paper towel' },
    { id: 'mitts', text: 'With oven mitts' },
  ],
  mittsHands: 'Stop! Hot water and hot metal burn skin. What would protect your hands?',
  mittsTowel: 'Paper soaks up hot water and burns you even faster. What would protect your hands?',
  mittsRight: 'Safe hands. Now I pat the spoons dry with a towel. The towel only dries them: the tarnish had already changed.',
  toClose: 'Find out why',

  logTitle: 'Studio log',
  logTests: 'Write what you saw on the three spoons',
  logTestsHint: 'Which spoon changed? What was different about it?',
  logPlate: 'Why is this better than grinding for a thin silver layer?',
  logPlateHint: 'What happens to the silver each time?',
  logLeft: (n: number) => `${n} letters left`,
  logNeeded: 'Nanah wants your own words. Write a line in the studio log.',
  logRead: 'From your log',
  logNames: { tests: 'Spoons', plate: 'Plate' } as Record<string, string>,

  panelLog: 'Spoon log',
  panelPlace: 'Place',
  panelGuess: 'You said',
  panelSeen: 'You saw',
  guess: { yes: 'Fade', no: 'Stay' },
  cluesTitle: 'Studio clues',
  clues: ['Same spoons, same time.', 'Change one thing in each test.', 'Remember ACME from Experiment 1.'],

  closeTitle: 'What happened down there?',
  labels: { foil: 'Aluminium foil', silver: 'Silver spoon', bath: 'Hot bath', tarnish: 'Tarnish' },
  toPlate: 'Try it on a part',

  plateTitle: 'The practice plate',
  plate: 'This plate came out of an old switch. Its silver contacts pass signals, and dark silver can make a signal noisy. Engineers have seen this on satellites that were stored for a long time.',
  plateDone: 'The signal is clear again! This is a scrap plate, for practice only. A real aircraft part never goes in a bath like this. A specialist must decide, because water and salt left inside could damage it.',
  plateLabel: 'Scrap plate, for practice',
  signalBefore: 'Signal: noisy',
  signalAfter: 'Signal: clear',
  toAsk: 'Answer Nanah’s questions',

  questionTitle: (n: number, all: number) => `Nanah asks: ${n} of ${all}`,
  toDone: 'Show Nanah your work',

  endTitle: 'Bright work!',
  end: 'You turned tarnish back into silver, and you can say why it worked. That is what I look for in an engineer. Here is my stamp for your logbook.',
  stampFrom: 'Restoration studio',
  stampTitle: 'Surface restoration',
  stampBy: 'Approved by Nanah, aerospace engineer',
  stampNote: 'A game stamp. It is not a professional qualification.',
  keep: 'At home, leave old or valuable silver alone, and ask an expert first.',
  starList: { finish: 'Finished the job', mitts: 'Chose safe hands first time', questions: `Got at least ${STUDIO_QUESTIONS_FOR_STAR} questions right first time` },
  best: (p: number, s: number) => `Your best: ${p} points, ${s} of 3 stars`,
  labDone: 'Experiment 5 complete. Your evidence is in the notebook.',
  labOpen: 'Your game is finished, but some lab evidence could not be saved. Open the simple version to check it.',
  again: 'Play again',
  onward: 'Back to town',
} as const
