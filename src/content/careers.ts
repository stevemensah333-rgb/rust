import type { CareerCard } from './types'

export const careers: CareerCard[] = [
  {
    id: 'marine-engineer',
    characterId: 'marine-engineer',
    role: 'Marine engineer',
    dayToDay: 'Designs, builds and looks after ships and their engines, and keeps them safe at sea.',
    studied: 'A degree in marine engineering or naval architecture, or an apprenticeship.',
    fact: 'Corrosion costs the world more than $2.5 trillion every year.',
    // All three appear in docs/science-sources.md §6.
    sources: [
      'https://www.bls.gov/ooh/architecture-and-engineering/marine-engineers-and-naval-architects.htm',
      'https://nationalcareers.service.gov.uk/job-profiles/marine-engineer',
      'https://showdaily.ampp.org/news/ampp-launches-talentforce-to-address-corrosion-industry-talent-crisis',
    ],
  },
]
