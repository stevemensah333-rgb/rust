import type { Character } from './types'

/** Skin tones are never rust-ramp colours: rust is only for corrosion. */
export const characters: Character[] = [
  { id: 'mentor', name: 'Engineer Ama', role: 'Corrosion engineer', skin: '#6A4532' },
  { id: 'marine-engineer', name: 'Kojo', role: 'Marine engineer', skin: '#3B2A22' },
]
