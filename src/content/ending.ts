// The summer ending: totals from the six games, ten jobs, and a goodbye.
// Adapted from the team's epilogue brief (29 Dec 2026). Kept: the ten jobs and
// their order, the summer total, the return to the map. Changes: totals come
// from each game's own save; each job links only to what its labs really show
// (Experiment 5 is not cathodic protection, and chrome, gold and rechargeable
// cells are not in the games). Sources: docs/science-sources.md.

export type EngineerId = 'ama' | 'afua' | 'kwesi' | 'kwabena' | 'nanah' | 'kobena'
/** In the order of the experiments. */
export const summerLabs: readonly { experimentId: string; name: string; who: EngineerId; engineer: string }[] = [
  { experimentId: 'corrosion-exposure', name: 'Corrosion Exposure', who: 'ama', engineer: 'Ama' },
  { experimentId: 'mr-copper-miss-sulfate', name: 'Mr. Copper and Miss Sulfate', who: 'afua', engineer: 'Afua' },
  { experimentId: 'fruit-juice-objective', name: 'Fruit Juice Objective', who: 'kwesi', engineer: 'Kwesi' },
  { experimentId: 'poly-coat', name: 'Poly Coat', who: 'kwabena', engineer: 'Kwabena' },
  { experimentId: 'quick-silver', name: 'Quick Silver', who: 'nanah', engineer: 'Nanah' },
  { experimentId: 'silver-pennies', name: 'Silver Pennies', who: 'kobena', engineer: 'Kobena' },
]

export type JobId = 'hull' | 'materials' | 'marine-electrical' | 'pipeline' | 'packaging' | 'aerospace' | 'plating' | 'automotive' | 'battery' | 'electronics'
export interface Job {
  id: JobId
  title: string
  sector: string
  /** What the person does, in a sentence or two. */
  does: string
  /** Experiment number (1 to 6) and what in it belongs to this job. */
  from: readonly { lab: 1 | 2 | 3 | 4 | 5 | 6; text: string }[]
}

export const jobs: readonly Job[] = [
  {
    id: 'hull', title: 'Naval Corrosion and Hull Integrity Engineer', sector: 'Ships and defence',
    does: 'Works out where a ship could corrode, and plans how to protect its hull with paint, zinc or a small current.',
    from: [{ lab: 1, text: 'what salt water and oxygen do to steel' }, { lab: 3, text: 'why two different metals on one ship can cause trouble' }],
  },
  {
    id: 'materials', title: 'Materials and Metallurgy Specialist', sector: 'Materials science',
    does: 'Tests metals, helps to choose the right one for a job, and finds out why a part failed.',
    from: [{ lab: 2, text: 'putting metals in order, from most active to least active' }],
  },
  {
    id: 'marine-electrical', title: 'Marine Electrical Engineer', sector: 'Ships',
    does: 'Designs and checks the power systems on a ship, so that lights, pumps and radios keep working at sea.',
    from: [{ lab: 3, text: 'plus, minus and the voltage from two different metals' }],
  },
  {
    id: 'pipeline', title: 'Cathodic Protection and Pipeline Engineer', sector: 'Energy, water and harbours',
    does: 'Uses zinc or a small electric current to stop buried pipes and harbour steel from corroding.',
    from: [{ lab: 1, text: 'zinc that corrodes so the steel does not have to' }, { lab: 3, text: 'which metal becomes the anode' }, { lab: 6, text: 'stray current, in the bonus round' }],
  },
  {
    id: 'packaging', title: 'Food and Packaging Quality Inspector', sector: 'Food and shops',
    does: 'Checks products and packaging, and takes out anything that does not meet the rules before it is sold.',
    from: [{ lab: 4, text: 'how a thin coating keeps a liquid away from the metal' }],
  },
  {
    id: 'aerospace', title: 'Aerospace Surface Finishing Engineer', sector: 'Aircraft and space',
    does: 'Chooses and checks the thin finishes that protect aircraft parts and keep electrical contacts clean.',
    from: [{ lab: 5, text: 'what tarnish is, and how it can turn back into silver' }],
  },
  {
    id: 'plating', title: 'Manufacturing Electroplating Engineer', sector: 'Factories',
    does: 'Runs the baths that put a thin metal coat on parts, and makes sure that every batch comes out right.',
    from: [{ lab: 6, text: 'using a battery to put zinc on copper' }],
  },
  {
    id: 'automotive', title: 'Automotive Coatings Engineer', sector: 'Cars',
    does: 'Tests paint and metal coats on car parts, for example with a salty spray, so that cars last longer.',
    from: [{ lab: 4, text: 'a painted half and a bare half, side by side' }, { lab: 6, text: 'a metal coat on another metal' }],
  },
  {
    id: 'battery', title: 'Battery and Electrochemical Cell Engineer', sector: 'Energy',
    does: 'Designs, tests and improves batteries, from the metals inside them to the liquid or paste between.',
    from: [{ lab: 3, text: 'a battery made from fruit, and which metals give more voltage' }],
  },
  {
    id: 'electronics', title: 'Electronics and PCB Plating Technician', sector: 'Electronics',
    does: 'Puts thin metal coats on circuit boards (PCBs) and connectors, so that signals pass well and the metal does not corrode.',
    from: [{ lab: 5, text: 'why dark silver is a problem for contacts' }, { lab: 6, text: 'plating with the leads the right way round' }],
  },
]

export const endingText = {
  title: 'Operation: Iron Shield',
  lab: 'Your summer internship',
  play: 'See your summer ending',
  locked: 'Finish all six labs to see your summer ending.',
  lockedTitle: 'Your summer is not over yet',
  lockedCount: (done: number, all: number) => `You have finished ${done} of ${all} labs.`,
  toTasks: 'Choose your next lab',
  toTown: 'Back to the town',
  leave: 'Leave the summer ending',
  loading: 'Getting your summer ready…',
  failed: 'Your summer could not be opened. Your labs are safe. Please go back and try again.',
  noGraphics: 'This device cannot draw the harbour, but every button still works.',
  points: 'Points',
  stars: 'Stars',
  starsOf: (n: number, all: number) => `${n} of ${all}`,
  budget: 'Harbour budget left',
  money: (n: number) => `$${n.toLocaleString('en-GB')}`,

  welcomeTitle: 'All six labs are done!',
  welcome: 'What a summer! Six engineers taught you, and you kept your own records. Here is everything you did.',
  tableLab: 'Lab',
  tableWith: 'With',
  tableBest: 'Your best game',
  best: (points: number, stars: number) => `${points} points, ${stars} of 3 stars`,
  labDone: 'Lab done',
  toJobs: 'See 10 jobs that use this',

  jobCount: (n: number, all: number) => `Job ${n} of ${all}`,
  sector: 'Where',
  does: 'What they do',
  from: 'What you know already',
  fromLab: (n: number, engineer: string) => `Experiment ${n}, with ${engineer}`,
  back: 'Back',
  next: 'Next job',
  toBye: 'Say goodbye',

  byeTitle: 'Thank you for this summer',
  bye: 'You started with rust in four small cups. Now you can say why metal corrodes, and how people stop it. That is what engineers do.',
  byeRoutes: 'Some of these jobs need a university degree. Others start with a short course, or with training at work. Ask a teacher which subjects help.',
  byeFrom: 'From Ama, Afua, Kwesi, Kwabena, Nanah and Kobena',
  again: 'See the jobs again',
} as const
