// V3.2 achievements (G04). Text only: whether one is earned is a pure
// function of existing evidence (src/tasks/progression.ts). Nothing here is
// stored, scored or counted, and none of them can change the official 6/6.
// Plain words, sentence case, about a 13-year-old reading level.

export const ACHIEVEMENT_IDS = [
  'keen-observer',
  'corrosion-detective',
  'metal-master',
  'circuit-explorer',
  'protection-specialist',
  'field-researcher',
  'scientific-thinker',
  'harbour-protector',
] as const

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number]

export interface AchievementDef {
  id: AchievementId
  title: string
  /** One plain line saying how to earn it. */
  howToEarn: string
  /** Display order, 1-based. */
  order: number
}

export const achievements: readonly AchievementDef[] = [
  { id: 'keen-observer', title: 'Keen observer', howToEarn: 'Write down what you see in a lab, in your own words.', order: 1 },
  { id: 'corrosion-detective', title: 'Corrosion detective', howToEarn: 'Finish the Rusting Pier lab.', order: 2 },
  { id: 'metal-master', title: 'Metal master', howToEarn: 'Finish the Mr. Copper and Miss Sulfate lab.', order: 3 },
  { id: 'circuit-explorer', title: 'Circuit explorer', howToEarn: 'Finish the Fruit Juice Objective lab.', order: 4 },
  { id: 'protection-specialist', title: 'Protection specialist', howToEarn: 'Choose a good way to protect a metal, in a lab question or a town decision.', order: 5 },
  { id: 'field-researcher', title: 'Field researcher', howToEarn: 'Save a real observation you made yourself, by writing it or with a photo.', order: 6 },
  { id: 'scientific-thinker', title: 'Scientific thinker', howToEarn: 'Make a prediction in a lab, then show you can tell what you saw from what it means.', order: 7 },
  { id: 'harbour-protector', title: 'Harbour protector', howToEarn: 'Protect the ship’s hull in the Rusting Pier game and reach harbour.', order: 8 },
]

export function achievementDefFor(id: AchievementId): AchievementDef {
  return achievements.find((a) => a.id === id)!
}
