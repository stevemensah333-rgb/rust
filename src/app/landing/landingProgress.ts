// Pure decisions for the landing page's progress actions, kept apart from the
// components so the resume rules can be tested without a browser.
import { routeHref } from '../router'

/**
 * Where Start and Continue go (V3.1): the central expedition hub, the town.
 * The hub holds the one active objective and the resume action, so the
 * landing page never jumps past it into a single mission or lab.
 */
export function continueHref(): string {
  return routeHref('explore')
}

/** The counts a landing visitor sees before confirming that a backup may replace this device's data. */
export function backupCounts(backup: {
  data: { profiles: readonly unknown[]; experimentSessions?: readonly unknown[] }
}): { profiles: number; progress: number } {
  return { profiles: backup.data.profiles.length, progress: backup.data.experimentSessions?.length ?? 0 }
}
