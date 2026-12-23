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
    expect(await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
  it('a saved record round-trips, and the latest save wins', async () => {
    await saveTownChallenge('explore', { ...record, completed: false, choiceId: 'paint-over-rust', justificationId: 'seals-out-water', attempts: 1 })
    expect((await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID))?.choiceId).toBe('paint-over-rust')
    await saveTownChallenge('explore', record)
    expect(await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID)).toEqual(record)
  })
  it('a corrupted stored value loads as null, never as a guess', async () => {
    await db.meta.put({ key: `townChallenge:explore:${SHIPYARD_ANODE_CHALLENGE_ID}`, value: { nope: true }, schemaVersion: 3 })
    expect(await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
})

describe('per-learner scope and legacy migration (V3.2, backup v7)', () => {
  const CLASS = 'student:c1:ama'
  it('explore and class records are isolated', async () => {
    await saveTownChallenge('explore', record)
    expect(await loadTownChallenge(CLASS, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    await saveTownChallenge(CLASS, { ...record, completed: false, choiceId: 'copper-plate', justificationId: 'seals-out-water', attempts: 1 })
    expect((await loadTownChallenge(CLASS, SHIPYARD_ANODE_CHALLENGE_ID))?.completed).toBe(false)
    expect((await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID))?.completed).toBe(true)
  })
  it('the legacy device-wide key migrates to explore once, leaving no duplicate', async () => {
    await db.meta.put({ key: `townChallenge:${SHIPYARD_ANODE_CHALLENGE_ID}`, value: record, schemaVersion: 3 })
    expect(await loadTownChallenge(CLASS, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID)).toEqual(record)
    expect(await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID)).toEqual(record)
    const keys = (await db.meta.toArray()).map((m) => m.key).filter((k) => k.startsWith('townChallenge:'))
    expect(keys).toEqual([`townChallenge:explore:${SHIPYARD_ANODE_CHALLENGE_ID}`])
  })
  it('a newer scoped record is never overwritten by the legacy one', async () => {
    await saveTownChallenge('explore', { ...record, attempts: 5 })
    await db.meta.put({ key: `townChallenge:${SHIPYARD_ANODE_CHALLENGE_ID}`, value: record, schemaVersion: 3 })
    expect((await loadTownChallenge('explore', SHIPYARD_ANODE_CHALLENGE_ID))?.attempts).toBe(5)
    expect(await db.meta.get(`townChallenge:${SHIPYARD_ANODE_CHALLENGE_ID}`)).toBeUndefined()
  })
  it('a copied value under another challenge key is ignored', async () => {
    await db.meta.put({ key: 'townChallenge:explore:other', value: record, schemaVersion: 3 })
    expect(await loadTownChallenge('explore', 'other')).toBeNull()
  })
})
