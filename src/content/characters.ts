import type { Character } from './types'

/** Skin tones are never rust-ramp colours: rust is only for corrosion. */
export const characters: Character[] = [
  { id: 'mentor', name: 'Engineer Ama', role: 'Corrosion engineer', skin: '#6A4532' },
  { id: 'marine-engineer', name: 'Kojo', role: 'Marine engineer', skin: '#3B2A22' },
  { id: 'materials-engineer', name: 'Afua', role: 'Materials engineer', skin: '#8A5A3B' },
  { id: 'electrical-engineer', name: 'Kwesi', role: 'Marine electrical engineer', skin: '#50362a' },
  { id: 'coatings-inspector', name: 'Kwabena', role: 'Coatings inspector', skin: '#5D4037' },
  { id: 'aerospace-engineer', name: 'Nanah', role: 'Aerospace engineer', skin: '#4A3228' },
  { id: 'manufacturing-engineer', name: 'Kobena', role: 'Manufacturing engineer', skin: '#3F2C22' },
  { id: 'cp-technician', name: 'Abena', role: 'Cathodic protection technician', skin: '#7A4A2B' },
]
