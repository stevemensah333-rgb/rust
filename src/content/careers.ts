import type { CareerCard } from './types'

export const careers: CareerCard[] = [
  {
    id: 'marine-engineer',
    characterId: 'marine-engineer',
    role: 'Marine engineer',
    dayToDay: 'Designs, builds and looks after ships and their engines, and keeps them safe at sea.',
    // UK routes include a Level 3 Advanced Apprenticeship and Royal Navy routes (science-sources §6, NCS).
    studied: 'A degree in marine engineering or naval architecture, or an apprenticeship.',
    fact: 'Corrosion costs the world more than $2.5 trillion every year.',
    // All three appear in docs/science-sources.md §6.
    sources: [
      'https://www.bls.gov/ooh/architecture-and-engineering/marine-engineers-and-naval-architects.htm',
      'https://nationalcareers.service.gov.uk/job-profiles/marine-engineer',
      'https://showdaily.ampp.org/news/ampp-launches-talentforce-to-address-corrosion-industry-talent-crisis',
    ],
  },
  {
    id: 'corrosion-engineer',
    characterId: 'mentor',
    role: 'Corrosion engineer',
    dayToDay:
      'Assesses where corrosion threatens steel, ships and pipelines, chooses coatings or protection systems, and checks that the protection works.',
    // AMPP ladder: technician entry without a degree, technologist steps with experience (science-sources §6).
    studied: 'AMPP\'s corrosion ladder can start without a degree; later steps build on experience.',
    fact:
      'The Statue of Liberty\'s copper skin and iron frame acted like a battery once their insulation broke down, so the frame had to be largely replaced.',
    sources: [
      'https://ampp.org/corrosion-technologist',
      'https://www.nist.gov/nist-time-capsule/fixed-life-nist-help/statue-liberty-still-stands-tall-thanks-science',
    ],
  },
  {
    id: 'materials-engineer',
    characterId: 'materials-engineer',
    role: 'Materials engineer',
    dayToDay:
      'Tests and chooses materials for new products, and investigates failures — checking how metals and coatings stand up to heat, corrosion and chemicals.',
    studied: 'Usually a degree in materials science or engineering, with technician and apprenticeship routes too.',
    fact: 'Materials engineers test how materials resist heat, corrosion and chemical attack before they are trusted in a product.',
    sources: [
      'https://www.bls.gov/ooh/architecture-and-engineering/materials-engineers.htm',
      'https://nationalcareers.service.gov.uk/job-profiles/materials-engineer',
    ],
  },
  {
    id: 'coatings-inspector',
    characterId: 'coatings-inspector',
    role: 'Coatings inspector',
    dayToDay:
      'Checks protective coatings on bridges, pipelines, tanks and ships — testing thickness and whether the coating sticks properly.',
    // AMPP CIP 1 needs no prerequisite and no degree (science-sources §6).
    studied: 'No degree needed to start: AMPP\'s first coatings-inspector course has no prerequisite.',
    fact: 'Coatings inspectors work wherever steel must not rust — marine, pipeline, energy and transport jobs.',
    sources: [
      'https://blogs.ampp.org/protectperform/start-your-corrosion-career',
      'https://ampp.org/cip-1',
    ],
  },
  {
    id: 'cp-technician',
    characterId: 'cp-technician',
    role: 'Cathodic protection technician',
    dayToDay:
      'Installs, tests and maintains systems that use electricity to control corrosion on buried pipelines and harbour steelwork.',
    // AMPP CP ladder starts at testing level with little experience needed (science-sources §6).
    studied: 'Work often starts with testing; AMPP\'s cathodic-protection ladder builds experience step by step.',
    fact: 'A carefully kept small voltage can protect a buried pipeline from rusting underground.',
    sources: [
      'https://ampp.org/education/cathodic-protection-roles-and-responsibilities',
      'https://www.ampp.org/cp-tester',
    ],
  },
]

/** The real-work card tied to each official lab's concept (Exp5 deliberately has none: no sourced role fits tarnish reversal without inventing one). */
export const CAREER_BY_EXPERIMENT: Record<string, string> = {
  'corrosion-exposure': 'corrosion-engineer',
  'mr-copper-miss-sulfate': 'materials-engineer',
  'fruit-juice-objective': 'marine-engineer',
  'poly-coat': 'coatings-inspector',
  'silver-pennies': 'cp-technician',
}

export function careerForExperiment(experimentId: string): CareerCard | undefined {
  const id = CAREER_BY_EXPERIMENT[experimentId]
  return id ? careers.find((c) => c.id === id) : undefined
}

/**
 * One short line per mapping: how this lab's science shows up in the job.
 * Wording reuses each card's own dayToDay / fact above (same sources, science-sources §6); no new facts.
 */
export const CAREER_LINK_BY_EXPERIMENT: Record<string, string> = {
  'corrosion-exposure':
    'You compared how steel rusts in different conditions. A corrosion engineer checks where corrosion threatens steel and that the protection works.',
  'mr-copper-miss-sulfate':
    'You watched metals meet a copper sulfate solution. Materials engineers check how metals stand up to chemicals before they are trusted in a product.',
  'fruit-juice-objective':
    // Reuses the Exp3 reviewed transfer item (experimentDefs fruit-juice-objective, zinc block on a steel hull).
    'Two different metals in one liquid act like a battery, as in your fruit cell. On a steel ship hull, a zinc block uses the same idea: the zinc corrodes so the steel does not. Marine engineers keep ships like this safe at sea.',
  'poly-coat':
    'You tested a protective coating. Coatings inspectors check coatings on bridges, pipelines, tanks and ships, including whether the coating sticks properly.',
  'silver-pennies':
    'You used a powered circuit to coat a penny. Cathodic protection technicians also use electricity to control corrosion, on buried pipelines and harbour steelwork.',
}

export function careerLinkForExperiment(experimentId: string): string | undefined {
  return CAREER_LINK_BY_EXPERIMENT[experimentId]
}
