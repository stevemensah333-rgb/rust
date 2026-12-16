import { useEffect, useState } from 'react'
import { db, type RustCoastDb } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { MissionProgress } from '../../data/schema'
import { parseRestored } from '../router'
import type { StructureView } from '../../town/townState'

/** Game value: if saved progress hasn't arrived after this long (a stuck IndexedDB), draw the town unsolved. */
export const TOWN_LOAD_TIMEOUT_MS = 2000

/** The explore profile's saved progress. Never throws or hangs: any failure, or no answer in time, gives []. */
export async function loadTownProgress(database: RustCoastDb = db, timeoutMs = TOWN_LOAD_TIMEOUT_MS): Promise<MissionProgress[]> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<MissionProgress[]>((resolve) => {
    timer = setTimeout(() => resolve([]), timeoutMs)
  })
  const load = (async () => {
    try {
      return await database.progress.where('profileId').equals(EXPLORE_PROFILE_ID).toArray()
    } catch {
      return []
    }
  })()
  try {
    return await Promise.race([load, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Null while loading, then the saved records (possibly empty). A new `refreshKey` (e.g. the route)
 * loads again, keeping the last records on show until the new ones arrive.
 */
export function useTownProgress(refreshKey?: unknown): MissionProgress[] | null {
  const [progress, setProgress] = useState<MissionProgress[] | null>(null)
  useEffect(() => {
    let live = true
    void loadTownProgress().then((p) => {
      if (live) setProgress(p)
    })
    return () => {
      live = false
    }
  }, [refreshKey])
  return progress
}

/** The structure named by ?restored=, only if it exists, is playable and is solved. */
export function restoreTarget(hash: string, views: StructureView[]): StructureView | null {
  const id = parseRestored(hash)
  if (id === null) return null
  const view = views.find((v) => v.structure.id === id)
  if (!view || view.structure.availability !== 'playable' || view.status !== 'solved') return null
  return view
}

/** Elapsed time for the animation: non-finite or negative counts as 0. */
export function finiteElapsed(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? ms : 0
}
