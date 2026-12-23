// Persistence for town-challenge (application) records, in the device-local
// `meta` table under `townChallenge:<scope>:<challengeId>` keys — the same
// table and per-learner pattern as experiment sessions and Field Scan notes.
// `<scope>` is 'explore' or a class profile id, so independent and class
// learners never share a decision. Challenge records are not lab results and
// never change the six official investigations; they travel in .rustcoast
// backups since file v7. Loads never throw: a missing or unreadable record is
// simply "not done yet".
//
// Before V3.2 the record was one device-wide key, `townChallenge:<id>`, and
// belonged to the explore town only. That key is migrated to the explore
// scope the first time it is read (or exported), once and without a copy.
import { validTownChallengeRecord, type TownChallengeRecord } from '../town/challenge'
import { db, type RustCoastDb } from './db'
import { EXPLORE_PROFILE_ID } from './records'
import { SCHEMA_VERSION } from './schema'

export const TOWN_CHALLENGE_KEY_PREFIX = 'townChallenge:'
export const townChallengeKey = (scope: string, challengeId: string) => `${TOWN_CHALLENGE_KEY_PREFIX}${scope}:${challengeId}`
const legacyKeyOf = (challengeId: string) => `${TOWN_CHALLENGE_KEY_PREFIX}${challengeId}`

/** Splits a scoped key into scope and challenge id; null for the legacy (unscoped) shape or anything else. */
export function parseTownChallengeKey(key: string): { scope: string; challengeId: string } | null {
  if (!key.startsWith(TOWN_CHALLENGE_KEY_PREFIX)) return null
  const rest = key.slice(TOWN_CHALLENGE_KEY_PREFIX.length)
  const cut = rest.lastIndexOf(':')
  if (cut <= 0 || cut === rest.length - 1) return null
  return { scope: rest.slice(0, cut), challengeId: rest.slice(cut + 1) }
}

/**
 * Moves legacy device-wide records (explore's, before V3.2) to the explore
 * scope. Idempotent: a legacy key is always removed, and an existing scoped
 * record is never overwritten by it. Never throws.
 */
export async function migrateLegacyTownChallenges(database: RustCoastDb = db): Promise<void> {
  try {
    await database.transaction('rw', database.meta, async () => {
      const rows = await database.meta.where('key').startsWith(TOWN_CHALLENGE_KEY_PREFIX).toArray()
      for (const row of rows) {
        if (parseTownChallengeKey(row.key) !== null) continue
        const challengeId = row.key.slice(TOWN_CHALLENGE_KEY_PREFIX.length)
        const valid = validTownChallengeRecord(row.value, challengeId)
        if (valid) {
          const target = townChallengeKey(EXPLORE_PROFILE_ID, challengeId)
          if (!(await database.meta.get(target))) {
            await database.meta.put({ key: target, value: valid, schemaVersion: SCHEMA_VERSION })
          }
        }
        // A legacy value that fails validation is no evidence; drop it with the rest.
        await database.meta.delete(row.key)
      }
    })
  } catch {
    // Left in place; the next read tries again.
  }
}

/** The recorded result for a challenge in one learner's scope, or null when none (or unreadable) exists. */
export async function loadTownChallenge(
  scope: string,
  challengeId: string,
  database: RustCoastDb = db,
): Promise<TownChallengeRecord | null> {
  try {
    if (scope === EXPLORE_PROFILE_ID && (await database.meta.get(legacyKeyOf(challengeId)))) {
      await migrateLegacyTownChallenges(database)
    }
    const record = await database.meta.get(townChallengeKey(scope, challengeId))
    if (!record) return null
    return validTownChallengeRecord(record.value, challengeId)
  } catch {
    return null
  }
}

// Saves to one learner's challenge run one after another, so a quick save
// followed by another cannot land out of order.
const saveQueue = new Map<string, Promise<void>>()

export function saveTownChallenge(
  scope: string,
  record: TownChallengeRecord,
  database: RustCoastDb = db,
): Promise<void> {
  const key = townChallengeKey(scope, record.challengeId)
  const previous = saveQueue.get(key) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(async () => {
    await database.meta.put({ key, value: record, schemaVersion: SCHEMA_VERSION })
  })
  saveQueue.set(key, run)
  void run.finally(() => {
    if (saveQueue.get(key) === run) saveQueue.delete(key)
  })
  return run
}

/** Every valid scoped record on the device (after migrating the legacy key), for backup export. */
export async function listTownChallenges(database: RustCoastDb = db): Promise<{ profileId: string; record: TownChallengeRecord }[]> {
  await migrateLegacyTownChallenges(database)
  const rows = await database.meta.where('key').startsWith(TOWN_CHALLENGE_KEY_PREFIX).toArray()
  const out: { profileId: string; record: TownChallengeRecord }[] = []
  for (const row of rows) {
    const parsed = parseTownChallengeKey(row.key)
    if (!parsed) continue
    const record = validTownChallengeRecord(row.value, parsed.challengeId)
    if (record) out.push({ profileId: parsed.scope, record })
  }
  return out.sort((a, b) => (a.profileId + ':' + a.record.challengeId).localeCompare(b.profileId + ':' + b.record.challengeId))
}
