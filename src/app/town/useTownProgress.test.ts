import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { town } from '../../content/town'
import { db, type RustCoastDb } from '../../data/db'
import type { MissionProgress } from '../../data/schema'
import { structureViews } from '../../town/townState'
import { finiteElapsed, loadTownProgress, restoreTarget } from './useTownProgress'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

function rec(profileId: string, missionId: string, status: MissionProgress['status']): MissionProgress {
  return { id: `${profileId}:${missionId}`, profileId, missionId, status, stars: status === 'solved' ? 2 : 0 } as MissionProgress
}

describe('loadTownProgress', () => {
  it("returns only the explore profile's records", async () => {
    await db.progress.bulkPut([rec('explore', 'shipyard', 'solved'), rec('someone', 'shipyard', 'in-progress')])
    const got = await loadTownProgress()
    expect(got.map((p) => p.id)).toEqual(['explore:shipyard'])
  })

  it("returns [] when the database can't be queried", async () => {
    const stub = { progress: { where: () => { throw new Error('nope') } } } as unknown as RustCoastDb
    expect(await loadTownProgress(stub)).toEqual([])
    const rejecting = {
      progress: { where: () => ({ equals: () => ({ toArray: () => Promise.reject(new Error('nope')) }) }) },
    } as unknown as RustCoastDb
    expect(await loadTownProgress(rejecting)).toEqual([])
  })
})

describe('restoreTarget', () => {
  const solved = structureViews(town, [rec('explore', 'shipyard', 'solved')])
  const unsolved = structureViews(town, [])

  it('returns the solved shipyard view', () => {
    expect(restoreTarget('#/?restored=shipyard', solved)?.structure.id).toBe('shipyard')
  })
  it('returns null for an unsolved shipyard', () => {
    expect(restoreTarget('#/?restored=shipyard', unsolved)).toBeNull()
  })
  it('returns null for a coming-soon structure', () => {
    expect(restoreTarget('#/?restored=pier', solved)).toBeNull()
  })
  it('returns null for an unknown id', () => {
    expect(restoreTarget('#/?restored=nope', solved)).toBeNull()
  })
  it('returns null with no param', () => {
    expect(restoreTarget('#/', solved)).toBeNull()
  })
})

describe('finiteElapsed', () => {
  it('treats non-finite and negative as 0', () => {
    expect(finiteElapsed(NaN)).toBe(0)
    expect(finiteElapsed(Infinity)).toBe(0)
    expect(finiteElapsed(-5)).toBe(0)
    expect(finiteElapsed(300)).toBe(300)
  })
})
