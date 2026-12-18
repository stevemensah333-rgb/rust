// Pure decisions for the landing page's progress actions, kept apart from the
// components so the resume rules can be tested without a browser.
import type { MissionProgress } from '../../data/schema'
import { missionHref, routeHref } from '../router'

/** True once this device holds any saved mission record for the landing visitor. */
export function hasSavedProgress(progress: readonly MissionProgress[] | null): boolean {
  return progress !== null && progress.length > 0
}

/**
 * Where “Continue investigation” goes: straight back into an unfinished mission
 * when one is saved, otherwise to the town, which is the progress map.
 */
export function continueHref(progress: readonly MissionProgress[] | null): string {
  const unfinished = progress?.find((p) => p.status === 'in-progress')
  return unfinished ? missionHref(unfinished.missionId) : routeHref('explore')
}

/** The counts a landing visitor sees before confirming that a backup may replace this device's data. */
export function backupCounts(backup: {
  data: { profiles: readonly unknown[]; progress: readonly unknown[] }
}): { profiles: number; progress: number } {
  return { profiles: backup.data.profiles.length, progress: backup.data.progress.length }
}
