// World colours (A04): natural coastal materials. Design values, not science.
//
// Rule kept from the design system: orange-brown rust tones appear only on
// corroding steel (RUST below, from the checked rust ramp). Nothing else in
// the world uses that hue band — roofs are corrugated zinc, painted metal or
// slate-blue; earth and timber are desaturated so orange still means damage.
// Paint violet stays a paint colour (canoes, shutters, stalls).
import { PALETTE } from '../../styles/palette'

const token = (name: string) => PALETTE.find((p) => p.token === name)?.hex ?? '#8fa3b0'

export const COLORS = {
  // Ground and water
  sand: '#ecd3a0',
  sandDry: '#dcc597',
  sandWet: '#c9b48a',
  grassDry: '#b3ad6c',
  grass: '#86a055',
  grassLush: '#5f8a44',
  earth: '#a89474',
  seabedShallow: '#8fd0c6',
  seabedDeep: '#1d5a78',
  oceanFloor: '#174b66',
  water: '#2f8fb5',
  foam: '#f4fbf9',
  // Roads and hard ground
  asphalt: '#50565b',
  roadLine: '#efe9d8',
  dirt: '#c4ad87',
  concrete: '#c9c6bc',
  concreteDark: '#9e9b92',
  kerb: '#dcd8cc',
  // Walls
  whitewash: '#f3efe4',
  cream: '#efdcae',
  paleBlue: '#a6cbe0',
  mint: '#b2d8ad',
  paleYellow: '#f1d477',
  lilac: '#cbb9e4',
  // Roofs
  zinc: '#a9b3b8',
  zincDark: '#7d898f',
  roofGreen: '#47705a',
  roofBlue: '#3f6a8a',
  roofSlate: '#5a6470',
  // Timber, trim and details
  timber: '#8d7b64',
  timberDark: '#5f5244',
  trim: '#2f3a40',
  shutterBlue: '#2f6f8f',
  shutterGreen: '#3d7a5a',
  violet: token('paint-violet'),
  window: '#2d4552',
  lamp: '#fff2c4',
  // Steel and industry
  steel: '#9eb0bb',
  steelDark: '#5e707b',
  steelPale: '#c3d0d7',
  tankWhite: '#e7ebea',
  craneYellow: '#e2c24a',
  hullBlue: '#2c5d7c',
  // Vegetation
  palmTrunk: '#8a7a5f',
  frond: '#4f8a3c',
  frondDark: '#3b6d32',
  canopy: '#4a7d3d',
  canopyDark: '#355f33',
  shrub: '#5d8a46',
  // Boats (Ghanaian painted canoes: bright bands, never rust tones)
  canoeYellow: '#f0c93a',
  canoeGreen: '#2f8f5b',
  canoeBlue: '#2a6fb0',
  canoeWhite: '#f4f1e8',
  // Protection accent (zinc anodes: the one zinc-spark glint)
  zincSpark: token('zinc-spark'),
  // Restored steel (V3.2 Task 8), from the design tokens: a paint coat, a zinc coat.
  coatPaint: token('ocean'),
  galvanized: token('galvanized'),
} as const

/** Rust tones, from the colour-vision-checked rust ramp: corrosion only. */
export const RUST = [token('rust-1'), token('rust-2'), token('rust-3')] as const
