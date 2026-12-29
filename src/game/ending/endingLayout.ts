export interface EndingLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  /** Where the quay starts. */
  quay: number
  /** The board that shows a job. */
  board: { x: number; y: number; w: number; h: number }
  /** Feet of the six engineers in lab order, then the learner. */
  feet: readonly { x: number; y: number }[]
  size: number
}
export const ENDING_LAYOUTS: Readonly<Record<'wide' | 'tall', EndingLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600, quay: 470, board: { x: 640, y: 172, w: 372, h: 248 },
    feet: [120, 285, 450, 830, 995, 1160, 640].map((x) => ({ x, y: 572 })), size: 2.15,
  },
  tall: {
    id: 'tall', w: 440, h: 690, quay: 430, board: { x: 220, y: 170, w: 330, h: 220 },
    feet: [[78, 520], [220, 520], [362, 520], [60, 668], [167, 668], [380, 668], [273, 668]].map(([x, y]) => ({ x: x!, y: y! })), size: 1.5,
  },
}
