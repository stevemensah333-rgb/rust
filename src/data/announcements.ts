// V3.2 G04: "achievements already announced" on this device, per learner
// scope (`announcedAchievements:<scope>` in meta). A UI preference only, like
// `taskPreference:<scope>`: never evidence, never a grant, not in backups
// (backup.ts exports only lab sessions, field notes and application records)
// and not in teacher results. Losing it only means the current set is
// recorded again silently.
//
// Read, compare and write happen in one meta transaction, so two screens (or
// two tabs) syncing at the same moment cannot both announce the same thing.
import type { AchievementId } from '../content/achievements'
import type { RankDef } from '../content/ranks'
import { announceDiff, sanitiseAnnounced, type AnnouncedRecord, type Announcement } from '../tasks/announce'
import { achievementsFor, rankFor } from '../tasks/progression'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'
import { loadTaskEvidence } from './tasks'

export const ANNOUNCED_KEY_PREFIX = 'announcedAchievements:'
const announcedKey = (scope: string) => `${ANNOUNCED_KEY_PREFIX}${scope}`

/** The stored record for a learner, or null when none (or damaged). */
export async function loadAnnounced(scope: string, database: RustCoastDb = db): Promise<AnnouncedRecord | null> {
  try {
    return sanitiseAnnounced((await database.meta.get(announcedKey(scope)))?.value)
  } catch {
    return null
  }
}

async function writeDiff(
  scope: string,
  earned: ReadonlySet<AchievementId>,
  rank: RankDef,
  database: RustCoastDb,
  onlyIfMissing: boolean,
): Promise<Announcement> {
  return database.transaction('rw', database.meta, async () => {
    const row = await database.meta.get(announcedKey(scope))
    const stored = sanitiseAnnounced(row?.value)
    if (onlyIfMissing && stored !== null) return { achievements: [], rank: null, next: stored }
    const diff = announceDiff(stored, earned, rank)
    if (stored === null || diff.achievements.length > 0 || diff.rank !== null) {
      await database.meta.put({ key: announcedKey(scope), value: diff.next, schemaVersion: SCHEMA_VERSION })
    }
    return diff
  })
}

/**
 * What to announce for this learner now: achievements (and a higher rank)
 * that appeared since this device last announced. Records them, so they are
 * never announced again here. Never throws: a failure announces nothing.
 */
export async function syncAnnouncements(scope: string, database: RustCoastDb = db): Promise<Announcement | null> {
  try {
    const evidence = await loadTaskEvidence(scope, database)
    return await writeDiff(scope, achievementsFor(evidence), rankFor(evidence), database, false)
  } catch {
    return null
  }
}

/**
 * Records the learner's current set silently when nothing is stored yet (a
 * lab opened before any hub visit), so the lab's own new achievements are
 * announced back in the hub. Leaves an existing record alone.
 */
export async function seedAnnouncements(scope: string, database: RustCoastDb = db): Promise<void> {
  try {
    const evidence = await loadTaskEvidence(scope, database)
    await writeDiff(scope, achievementsFor(evidence), rankFor(evidence), database, true)
  } catch {
    // A missing preference is only re-seeded later.
  }
}
