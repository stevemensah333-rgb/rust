// How each kit metal looks on the bench: three tones, lit top / mid left / dark right (design §5).
// Greys for the silvery metals, galvanized for zinc, steel for steel, and the copper token for copper.
// These are looks, not science, and none of them is a rust-ramp colour.
import type { MetalId } from '../../content/types'
import type { IsoTones } from '../../ui/iso/IsoBlock'

export const METAL_TONES: Record<MetalId, IsoTones> = {
  Mg: { top: '#e6ebe8', left: '#bcc6c1', right: '#8d9994' },
  Al: { top: '#dfe6ea', left: '#b4c0c8', right: '#85949f' },
  Zn: { top: '#c3d3dc', left: 'var(--galvanized)', right: '#6a808e' },
  Sn: { top: '#d2d6d9', left: '#a7aeb3', right: '#79828a' },
  Pb: { top: '#9aa3ab', left: '#737c85', right: '#4f5860' },
  Cu: { top: 'var(--copper-top)', left: 'var(--copper-left)', right: 'var(--copper-right)' },
  Fe: { top: 'var(--steel-top)', left: 'var(--steel-left)', right: 'var(--steel-right)' },
}

/** The kit, in the order the tray shows it. */
export const KIT: MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
