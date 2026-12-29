// Where things stand in the electrical bay, in world units. The picture and the
// HTML buttons over it read the same numbers.
import type { SampleId } from '../../content/exp3Bay'
import { SAMPLES } from './bayModel'

type Point = { x: number; y: number }
export interface BayLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  win: { x: number; y: number; w: number; h: number }
  /** Top edge of the workbench. */
  table: number
  /** Centre and radius of the test orange. */
  orange: Point & { r: number }
  /** Top left of the meter, and its size. */
  meter: Point & { w: number; h: number }
  /** Bottom centre of the beacon. */
  beacon: Point & { s: number }
  trayBox: { x: number; y: number; w: number; h: number }
  tray: Readonly<Record<SampleId, Point>>
  stripScale: number
  cell: { left: number; w: number }
  /** The series row: four orange centres, and the meter and beacon beside them. */
  row: { at: readonly Point[]; r: number; meter: Point & { w: number; h: number }; beacon: Point & { s: number } }
}

const grid = (x0: number, gap: number, across: number, rows: readonly number[]) =>
  Object.fromEntries(SAMPLES.map((m, i) => [m, { x: x0 + (i % across) * gap, y: rows[Math.floor(i / across)]! }])) as Record<SampleId, Point>

export const BAY_LAYOUTS: Readonly<Record<'wide' | 'tall', BayLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600,
    win: { x: 292, y: 30, w: 664, h: 232 },
    table: 396,
    orange: { x: 634, y: 484, r: 84 },
    meter: { x: 804, y: 286, w: 132, h: 224 },
    beacon: { x: 994, y: 566, s: 0.8 },
    trayBox: { x: 26, y: 446, w: 496, h: 134 },
    tray: grid(52, 119, 4, [510, 568]),
    stripScale: 0.5,
    cell: { left: 16, w: 117 },
    row: {
      at: [{ x: 110, y: 500 }, { x: 282, y: 500 }, { x: 454, y: 500 }, { x: 626, y: 500 }],
      r: 66,
      meter: { x: 734, y: 280, w: 128, h: 218 },
      beacon: { x: 930, y: 556, s: 1.35 },
    },
  },
  tall: {
    id: 'tall', w: 440, h: 690,
    win: { x: 34, y: 20, w: 372, h: 118 },
    table: 330,
    orange: { x: 142, y: 408, r: 74 },
    meter: { x: 258, y: 184, w: 130, h: 220 },
    beacon: { x: 374, y: 506, s: 0.72 },
    trayBox: { x: 8, y: 526, w: 424, h: 156 },
    tray: grid(36, 138, 3, [576, 625, 674]),
    stripScale: 0.41,
    cell: { left: 16, w: 132 },
    row: {
      at: [{ x: 62, y: 470 }, { x: 168, y: 470 }, { x: 274, y: 470 }, { x: 380, y: 470 }],
      r: 44,
      meter: { x: 62, y: 142, w: 126, h: 214 },
      beacon: { x: 320, y: 662, s: 1 },
    },
  },
}
