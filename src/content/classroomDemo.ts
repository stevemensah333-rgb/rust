// Clearly fictional demo content, shown only in the Teacher sample view and
// never written to the class or results tables. The rows use the same fields
// as real results files (src/classroom/demo.ts turns them into results), so
// the sample dashboard is the real dashboard with made-up students.

export interface DemoLab {
  experimentId: string
  /** First prediction, by its choice id in the lab. */
  predicted: string
  right: boolean
  finished: boolean
  /** Unfinished labs: how many of the lab's evidence checks are done. */
  checks?: number
  /** Explanation questions wrong on the first try, by item id. */
  missed?: readonly string[]
  reflection?: string
}

const EXP1 = 'corrosion-exposure'
const EXP2 = 'mr-copper-miss-sulfate'
const EXP3 = 'fruit-juice-objective'
const EXP4 = 'poly-coat'

export const classroomDemo = {
  className: 'Harbour Year 9',
  // Yaw has sent no file yet, so the table shows that too.
  nicknames: ['Ama', 'Kojo', 'Esi', 'Kofi', 'Akua', 'Yaw'],
  experimentIds: [EXP1, EXP2, EXP3, EXP4],
} as const

export const classroomDemoWork: Readonly<Record<string, readonly DemoLab[]>> = {
  Ama: [
    { experimentId: EXP1, predicted: 'peroxideSalt', right: true, finished: true, reflection: 'Sample: Cup 4 changed first. I think salt and oxygen work together.' },
    { experimentId: EXP2, predicted: 'deposit', right: true, finished: true, missed: ['displacement-al-delay'] },
    { experimentId: EXP3, predicted: 'sample', right: true, finished: true },
    { experimentId: EXP4, predicted: 'strongAcid', right: true, finished: true, missed: ['polycoat-amphoteric'] },
  ],
  Kojo: [
    { experimentId: EXP1, predicted: 'saltWater', right: false, finished: true, missed: ['exposure-oxygen-bubbles', 'exposure-electrolyte-ions'] },
    { experimentId: EXP2, predicted: 'nothing', right: false, finished: false, checks: 5 },
  ],
  Esi: [
    { experimentId: EXP1, predicted: 'peroxideSalt', right: true, finished: true, missed: ['exposure-oxygen-bubbles'] },
    { experimentId: EXP2, predicted: 'deposit', right: true, finished: true, missed: ['displacement-fe-not-rust', 'displacement-order'] },
    { experimentId: EXP3, predicted: 'copper', right: false, finished: true, missed: ['fruit-juice-pathways'], reflection: 'Sample: I thought copper would corrode, but it was the other metal every time.' },
  ],
  Kofi: [
    { experimentId: EXP1, predicted: 'saltWater', right: false, finished: true, missed: ['exposure-oxygen-bubbles'], reflection: 'Sample: Salt water was slower than I expected at 15 minutes.' },
    { experimentId: EXP2, predicted: 'deposit', right: true, finished: true },
    { experimentId: EXP3, predicted: 'sample', right: true, finished: false, checks: 4 },
  ],
  Akua: [{ experimentId: EXP1, predicted: 'water', right: false, finished: false, checks: 8 }],
}
