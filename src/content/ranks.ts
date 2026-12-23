// V3.2 expedition ranks (G05). The rank is read from how many official labs
// are completed (the canonical 6/6 count) and is never stored.

export interface RankDef {
  id: string
  title: string
  /** Fewest completed official labs that reach this rank. */
  minCompleted: number
  /** Plain milestone text. */
  milestone: string
}

export const ranks: readonly RankDef[] = [
  { id: 'coastal-observer', title: 'Coastal Observer', minCompleted: 0, milestone: 'You have arrived at the coast. Finish a lab to move up.' },
  { id: 'junior-investigator', title: 'Junior Investigator', minCompleted: 1, milestone: 'You finished your first lab.' },
  { id: 'harbour-detective', title: 'Harbour Detective', minCompleted: 2, milestone: 'You finished two labs.' },
  { id: 'materials-explorer', title: 'Materials Explorer', minCompleted: 3, milestone: 'You finished three labs.' },
  { id: 'coast-guardian', title: 'Coast Guardian', minCompleted: 5, milestone: 'You finished five labs. One to go.' },
  { id: 'master-of-the-coast', title: 'Master of the Coast', minCompleted: 6, milestone: 'You finished all six labs.' },
]

/** The rank for a count of completed official labs (the canonical 6/6 count). */
export function rankForCompleted(completed: number): RankDef {
  return [...ranks].reverse().find((r) => completed >= r.minCompleted) ?? ranks[0]!
}

/** The rank after this one, or null at the top. */
export function nextRankAfter(rank: RankDef): RankDef | null {
  return ranks[ranks.findIndex((r) => r.id === rank.id) + 1] ?? null
}
