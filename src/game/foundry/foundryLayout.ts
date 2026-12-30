// Where things stand in the foundry, in world units. The picture and the HTML
// buttons over it read the same numbers.
import type { SpecimenId } from '../../content/exp2Foundry'
import { SPECIMENS } from './foundryModel'

export interface FoundryLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  win: { x: number; y: number; w: number; h: number }
  /** Bottom centre of each tube. */
  tubes: readonly { x: number; y: number }[]
  tubeScale: number
  /** Bottom centre of each strip while it waits in the tray. */
  tray: Readonly<Record<SpecimenId, { x: number; y: number }>>
  trayBox: { x: number; y: number; w: number; h: number }
  stripScale: number
  /** A strip's button: from this far left of the strip, this wide, so it covers the name too. */
  cell: { left: number; w: number }
  /** Middle of the free area left of the ranking panel. */
  mid: { x: number; y: number }
}
export const TUBE_W = 74
export const TUBE_H = 236
export const STRIP_W = 30
export const STRIP_H = 104

const spread = (x0: number, gap: number, rows: readonly number[]) =>
  Object.fromEntries(SPECIMENS.map((m, i) => {
    const across = SPECIMENS.length / rows.length
    return [m, { x: x0 + (i % across) * gap, y: rows[Math.floor(i / across)]! }]
  })) as Record<SpecimenId, { x: number; y: number }>

export const FOUNDRY_LAYOUTS: Readonly<Record<'wide' | 'tall', FoundryLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600,
    win: { x: 226, y: 24, w: 740, h: 104 },
    tubes: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 276 + i * 128, y: 398 })),
    tubeScale: 1,
    tray: spread(262, 122, [578]),
    trayBox: { x: 212, y: 474, w: 768, h: 114 },
    stripScale: 0.88,
    cell: { left: 24, w: 120 },
    mid: { x: 596, y: 330 },
  },
  tall: {
    id: 'tall', w: 440, h: 690,
    win: { x: 34, y: 18, w: 372, h: 62 },
    tubes: [{ x: 84, y: 272 }, { x: 220, y: 272 }, { x: 356, y: 272 }, { x: 84, y: 508 }, { x: 220, y: 508 }, { x: 356, y: 508 }],
    tubeScale: 0.74,
    tray: spread(36, 138, [628, 675]),
    trayBox: { x: 8, y: 576, w: 424, h: 108 },
    stripScale: 0.41,
    cell: { left: 16, w: 132 },
    mid: { x: 220, y: 330 },
  },
}
