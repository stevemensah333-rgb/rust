import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { loadTownChallenge, saveTownChallenge } from './townChallenges'
import { SHIPYARD_ANODE_CHALLENGE_ID, type TownChallengeRecord } from '../town/challenge'

const record: TownChallengeRecord = {
  version: 1,
  challengeId: SHIPYARD_ANODE_CHALLENGE_ID,
  completed: true,
  firstTryComplete: false,
  choiceId: 'zinc-anode',
  justificationId: 'zinc-more-reactive',
  attempts: 2,
  updatedAt: 42,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('town challenge persistence (device-local meta records)', () => {
  it('no record loads as null (not done)', async () => {
    expect(await loadTownChallenge(SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
  it('a saved record round-trips, and the latest save wins', async () => {
    await saveTownChallenge({ ...record, completed: false, choiceId: 'paint-over-rust', justificationId: 'seals-out-water', attempts: 1 })
    expect((await loadTownChallenge(SHIPYARD_ANODE_CHALLENGE_ID))?.choiceId).toBe('paint-over-rust')
    await saveTownChallenge(record)
    expect(await loadTownChallenge(SHIPYARD_ANODE_CHALLENGE_ID)).toEqual(record)
  })
  it('a corrupted stored value loads as null, never as a guess', async () => {
    await db.meta.put({ key: `townChallenge:${SHIPYARD_ANODE_CHALLENGE_ID}`, value: { nope: true }, schemaVersion: 3 })
    expect(await loadTownChallenge(SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
})
