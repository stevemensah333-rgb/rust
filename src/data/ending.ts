// What the summer ending shows for one learner: read only, nothing is saved.
// Whether it opens comes from the official labs; the points come from the games.
import { experimentDefFor } from '../content/experimentDefs'
import { summerLabs } from '../content/ending'
import { budgetLeft } from '../game/voyage/voyageModel'
import { loadBay } from './bays'
import { db, type RustCoastDb } from './db'
import { loadFoundry } from './foundries'
import { loadMarket } from './markets'
import { loadPlating } from './platings'
import { loadStudio } from './studios'
import { loadTaskProjection } from './tasks'
import { loadVoyage } from './voyages'

export interface Summer {
  done: number
  total: number
  /** Best game in each lab, in order. Null when the lab was done without the game. */
  best: readonly ({ points: number; stars: number } | null)[]
  points: number
  stars: number
  /** Experiment 1's game budget, when that voyage has reached harbour. */
  budget: number | null
}

/** Best points and stars from the six games. Rewards only: they never change the official count. */
export async function loadGameTotals(profileId: string, database: RustCoastDb = db): Promise<Pick<Summer, 'best' | 'points' | 'stars' | 'budget'>> {
  const [d1, d2, d3, d4, d5, d6] = summerLabs.map((l) => experimentDefFor(l.experimentId)!)
  const [voyage, ...rest] = await Promise.all([
    loadVoyage(profileId, d1!, database),
    loadFoundry(profileId, d2!, database),
    loadBay(profileId, d3!, database),
    loadMarket(profileId, d4!, database),
    loadStudio(profileId, d5!, database),
    loadPlating(profileId, d6!, database),
  ])
  const best = [voyage, ...rest].map((r) => r?.best ?? null)
  const sum = (key: 'points' | 'stars') => best.reduce((n, b) => n + (b?.[key] ?? 0), 0)
  return {
    best,
    points: sum('points'),
    stars: sum('stars'),
    budget: voyage?.current.step === 'dock' ? budgetLeft(voyage.current) : null,
  }
}

export async function loadSummer(profileId: string, database: RustCoastDb = db): Promise<Summer> {
  const [projection, games] = await Promise.all([loadTaskProjection(profileId, database), loadGameTotals(profileId, database)])
  return { done: projection.official.completed, total: projection.official.total, ...games }
}
