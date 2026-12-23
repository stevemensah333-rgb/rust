// V3.2 G04: what to announce when achievements (or a higher rank) newly appear.
// Pure: no React, no DOM, no storage.
//
// The stored record is a UI preference ("already announced on this device for
// this learner"), never evidence: achievements and ranks stay pure functions
// of the canonical evidence (./progression.ts). The record only grows, so a
// reload, a repeated save or restoring an older then a newer backup never
// announces the same achievement or rank twice. With nothing stored (first
// load, or a damaged record) the current set is recorded silently: old work
// gets no toast.
import { ACHIEVEMENT_IDS, type AchievementId } from '../content/achievements'
import { ranks, type RankDef } from '../content/ranks'

export interface AnnouncedRecord {
  version: 1
  /** Achievements already announced (or seeded) on this device, in display order. */
  achievements: AchievementId[]
  /** The highest rank already announced (or seeded) on this device. */
  rank: string
}

export interface Announcement {
  /** Achievements to announce now, in display order. Empty when none. */
  achievements: AchievementId[]
  /** A higher rank to announce now, or null. */
  rank: RankDef | null
  /** The record to store next. */
  next: AnnouncedRecord
}

const rankIndex = (id: string) => ranks.findIndex((r) => r.id === id)
const inOrder = (ids: Iterable<AchievementId>) => {
  const wanted = new Set(ids)
  return ACHIEVEMENT_IDS.filter((id) => wanted.has(id))
}

export function sanitiseAnnounced(value: unknown): AnnouncedRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Partial<Record<keyof AnnouncedRecord, unknown>>
  if (v.version !== 1 || !Array.isArray(v.achievements) || typeof v.rank !== 'string' || rankIndex(v.rank) < 0) return null
  const known = new Set<string>(ACHIEVEMENT_IDS)
  return { version: 1, achievements: inOrder(v.achievements.filter((id): id is AchievementId => typeof id === 'string' && known.has(id))), rank: v.rank }
}

export function announceDiff(stored: AnnouncedRecord | null, earned: ReadonlySet<AchievementId>, rank: RankDef): Announcement {
  if (stored === null) {
    return { achievements: [], rank: null, next: { version: 1, achievements: inOrder(earned), rank: rank.id } }
  }
  const already = new Set(stored.achievements)
  const fresh = inOrder([...earned].filter((id) => !already.has(id)))
  const higher = rankIndex(rank.id) > rankIndex(stored.rank)
  return {
    achievements: fresh,
    rank: higher ? rank : null,
    next: { version: 1, achievements: inOrder([...stored.achievements, ...fresh]), rank: higher ? rank.id : stored.rank },
  }
}
