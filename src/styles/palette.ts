// The Rust Coast palette (design §9). tokens.css defines the same values as CSS
// variables; contrast.test.ts checks they match.

export interface PaletteColour {
  token: string
  name: string
  hex: string
  role: string
}

export const PALETTE: PaletteColour[] = [
  { token: 'harbour', name: 'Harbour blue', hex: '#1E6FA8', role: 'Sea, primary interface' },
  { token: 'harbour-right', name: 'Harbour dark', hex: '#14507B', role: 'Primary action background (semantic --action)' },
  { token: 'spray', name: 'Spray', hex: '#BFE6EE', role: 'Sky, light backgrounds' },
  { token: 'sand', name: 'Sand', hex: '#F2D7A0', role: 'Land, warm surfaces' },
  { token: 'galvanized', name: 'Galvanized', hex: '#8FA3B0', role: 'Clean metal' },
  { token: 'rust-1', name: 'Rust 1', hex: '#E8A15B', role: 'Corrosion only: fresh rust' },
  { token: 'rust-2', name: 'Rust 2', hex: '#C8632A', role: 'Corrosion only' },
  { token: 'rust-3', name: 'Rust 3', hex: '#8A3A1C', role: 'Corrosion only' },
  { token: 'rust-4', name: 'Rust 4', hex: '#4A2312', role: 'Corrosion only: deep rust' },
  { token: 'paint-violet', name: 'Paint violet', hex: '#6A4FA3', role: 'Painted wood and fabric only (canoes, umbrellas, walls); never steel, never interface' },
  { token: 'zinc-spark', name: 'Zinc spark', hex: '#3FE0C5', role: 'Protection and electrons, the one bright accent' },
  { token: 'ink', name: 'Charcoal ink', hex: '#202326', role: 'Text and outlines (V3.1 charcoal)' },
  { token: 'ink-soft', name: 'Ink soft', hex: '#4B5157', role: 'Secondary text on warm white and paper' },
  { token: 'crimson', name: 'Crimson', hex: '#C8102E', role: 'The one primary action and current objective; interface only, never scenery or apparatus' },
  { token: 'crimson-deep', name: 'Crimson deep', hex: '#9E0B23', role: 'Primary action hover and pressed' },
  { token: 'warm-white', name: 'Warm white', hex: '#F8F7F3', role: 'Page ground (V3.1)' },
  { token: 'warm-sunk', name: 'Warm sunk', hex: '#EFEDE6', role: 'Sunken surfaces, wells and table stripes' },
  { token: 'steel', name: 'Steel', hex: '#A4ADB4', role: 'Quiet lines, HUD secondary text on charcoal; never text on light grounds' },
  { token: 'ocean', name: 'Ocean', hex: '#245C7A', role: 'Links and information' },
  { token: 'paper', name: 'Paper', hex: '#FFFFFF', role: 'Text on blue, page ground (added in the style guide)' },
  { token: 'notebook', name: 'Notebook paper', hex: '#F9F6ED', role: 'Reading surface, journal pages (V2 §4.2)' },
]

const hex = (token: string) => PALETTE.find((c) => c.token === token)!.hex

/** Every text-on-background pairing the interface uses. Each must pass AA for body text. */
export const TEXT_PAIRS = [
  { name: 'Ink on paper', fg: hex('ink'), bg: hex('paper') },
  { name: 'Ink on spray', fg: hex('ink'), bg: hex('spray') },
  { name: 'Ink on sand', fg: hex('ink'), bg: hex('sand') },
  { name: 'Ink on galvanized', fg: hex('ink'), bg: hex('galvanized') },
  { name: 'Ink on zinc spark', fg: hex('ink'), bg: hex('zinc-spark') },
  { name: 'Ink on rust 1 (label on fresh rust)', fg: hex('ink'), bg: hex('rust-1') },
  { name: 'Paper on harbour blue (primary button)', fg: hex('paper'), bg: hex('harbour') },
  { name: 'Paper on ink', fg: hex('paper'), bg: hex('ink') },
  { name: 'Paper on rust 3 (label on deep rust)', fg: hex('paper'), bg: hex('rust-3') },
  { name: 'Ink on notebook paper', fg: hex('ink'), bg: hex('notebook') },
  { name: 'Paper on harbour dark (primary action)', fg: hex('paper'), bg: hex('harbour-right') },
  { name: 'Secondary ink on notebook', fg: hex('ink-soft'), bg: hex('notebook') },
  { name: 'Paper on rust 4 (danger action)', fg: hex('paper'), bg: hex('rust-4') },
  { name: 'Paper on crimson (primary action)', fg: hex('paper'), bg: hex('crimson') },
  { name: 'Paper on crimson deep (primary hover)', fg: hex('paper'), bg: hex('crimson-deep') },
  { name: 'Ink on warm white (page text)', fg: hex('ink'), bg: hex('warm-white') },
  { name: 'Secondary ink on warm white', fg: hex('ink-soft'), bg: hex('warm-white') },
  { name: 'Secondary ink on warm sunk', fg: hex('ink-soft'), bg: hex('warm-sunk') },
  { name: 'Ocean link on warm white', fg: hex('ocean'), bg: hex('warm-white') },
  { name: 'Ocean link on paper', fg: hex('ocean'), bg: hex('paper') },
  { name: 'Warm white on charcoal (HUD)', fg: hex('warm-white'), bg: hex('ink') },
  { name: 'Steel on charcoal (HUD secondary)', fg: hex('steel'), bg: hex('ink') },
  { name: 'Crimson text on warm white (objective label)', fg: hex('crimson'), bg: hex('warm-white') },
]

/** The one paint tone, violet (lit top, mid left, dark right). Paint green was dropped on 2026-12-16 by the
 * owner: its hue sat within 30 degrees of zinc spark. Zinc spark stays the only cyan or teal in the town.
 * Used by the colour-vision check and the style guide. */
export const PAINT_TONES: { token: string; hex: string }[] = [
  { token: 'paint-violet-top', hex: '#8A71C4' },
  { token: 'paint-violet-left', hex: '#6A4FA3' },
  { token: 'paint-violet-right', hex: '#4A347A' },
]

/** What paint must never be mistaken for: every rust step and zinc spark. */
export const PAINT_MUST_DIFFER = PALETTE.filter((c) => c.token.startsWith('rust') || c.token === 'zinc-spark')

/** Game value: the smallest CIEDE2000 allowed between a paint tone and rust or zinc spark, in any vision. */
export const PAINT_MIN_DE = 15

/** Game value: the smallest CIELAB hue gap (degrees, normal vision) allowed between a paint tone and zinc spark. */
export const PAINT_MIN_HUE = 30
