// Where things stand in the restoration studio, in world units. The picture
// and the HTML buttons over it read the same numbers.
import type { SetupId } from '../../content/exp5Studio'

type Point = { x: number; y: number }
type Box = Point & { w: number; h: number }
export interface StudioLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  /** Top edge of the workbench. */
  table: number
  /** The glass dish with the hot bath, and the dry one. */
  bath: Box
  dry: Box
  /** The cloth with the waiting spoons. */
  cloth: Box
  /** Centre of each resting spoon. */
  rest: Readonly<Record<SetupId, Point>>
  spoon: number
}

export const STUDIO_LAYOUTS: Readonly<Record<'wide' | 'tall', StudioLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600, table: 392,
    cloth: { x: 26, y: 430, w: 256, h: 150 },
    bath: { x: 312, y: 426, w: 560, h: 146 },
    dry: { x: 916, y: 426, w: 304, h: 146 },
    rest: { contact: { x: 452, y: 502 }, noncontact: { x: 732, y: 502 }, dry: { x: 1068, y: 502 } },
    spoon: 216,
  },
  tall: {
    id: 'tall', w: 440, h: 690, table: 330,
    cloth: { x: 12, y: 372, w: 186, h: 124 },
    dry: { x: 222, y: 372, w: 206, h: 124 },
    bath: { x: 12, y: 536, w: 416, h: 130 },
    rest: { contact: { x: 116, y: 602 }, noncontact: { x: 324, y: 602 }, dry: { x: 325, y: 436 } },
    spoon: 160,
  },
}
