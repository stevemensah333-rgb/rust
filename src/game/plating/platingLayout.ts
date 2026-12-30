// Where things stand on the plating floor, in world units. The picture and
// the HTML buttons over it read the same numbers.
type Point = { x: number; y: number }
export interface PlatingLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  /** Top edge of the bench. */
  table: number
  tank: Point & { w: number; h: number }
  /** Surface of the bath. */
  level: number
  /** Top centre of the zinc strip, and its length. */
  zinc: Point & { h: number }
  /** Centre and radius of the penny; its wire rises to `wireTop`. */
  penny: Point & { r: number }
  wireTop: number
  battery: Point & { w: number; h: number }
  /** Resting places of the loose clips. */
  red: Point
  black: Point
}

export const PLATING_LAYOUTS: Readonly<Record<'wide' | 'tall', PlatingLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600, table: 392,
    tank: { x: 350, y: 336, w: 480, h: 236 }, level: 382,
    zinc: { x: 734, y: 288, h: 236 },
    penny: { x: 466, y: 482, r: 56 }, wireTop: 288,
    battery: { x: 600, y: 156, w: 196, h: 66 },
    red: { x: 552, y: 296 }, black: { x: 648, y: 296 },
  },
  tall: {
    id: 'tall', w: 440, h: 690, table: 318,
    tank: { x: 24, y: 418, w: 392, h: 246 }, level: 462,
    zinc: { x: 340, y: 376, h: 234 },
    penny: { x: 122, y: 566, r: 52 }, wireTop: 376,
    battery: { x: 220, y: 236, w: 170, h: 58 },
    red: { x: 180, y: 372 }, black: { x: 262, y: 372 },
  },
}
