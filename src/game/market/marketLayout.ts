// Where things stand at the market stall, in world units. The picture and the
// HTML buttons over it read the same numbers.
import type { LiquidId } from '../../content/exp4Market'
import { LIQUIDS } from './marketModel'

type Point = { x: number; y: number }
export interface MarketLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  /** Top edge of the counter. */
  table: number
  /** Bottom centre of the beaker, and its size. */
  beaker: Point & { w: number; h: number }
  /** Centre and radius of the magnifier. */
  loupe: Point & { r: number }
  trayBox: { x: number; y: number; w: number; h: number }
  /** Bottom centre of each jar. */
  tray: Readonly<Record<LiquidId, Point>>
  jar: number
  cell: { left: number; w: number; h: number }
  /** Bottom centre of the big beaker with the can, and its size. */
  can: Point & { w: number; h: number }
}

const grid = (x0: number, gap: number, across: number, rows: readonly number[]) =>
  Object.fromEntries(LIQUIDS.map((m, i) => [m, { x: x0 + (i % across) * gap, y: rows[Math.floor(i / across)]! }])) as Record<LiquidId, Point>

export const MARKET_LAYOUTS: Readonly<Record<'wide' | 'tall', MarketLayout>> = {
  wide: {
    id: 'wide', w: 1280, h: 600, table: 392,
    beaker: { x: 628, y: 566, w: 186, h: 250 },
    loupe: { x: 850, y: 326, r: 112 },
    trayBox: { x: 26, y: 434, w: 492, h: 146 },
    tray: grid(62, 158, 3, [504, 572]),
    jar: 58,
    cell: { left: 28, w: 154, h: 62 },
    can: { x: 640, y: 572, w: 280, h: 390 },
  },
  tall: {
    id: 'tall', w: 440, h: 690, table: 330,
    beaker: { x: 116, y: 500, w: 156, h: 214 },
    loupe: { x: 316, y: 360, r: 100 },
    trayBox: { x: 8, y: 520, w: 424, h: 162 },
    tray: grid(38, 210, 2, [568, 619, 670]),
    jar: 44,
    cell: { left: 24, w: 200, h: 46 },
    can: { x: 220, y: 660, w: 280, h: 400 },
  },
}
