import { describe, expect, it } from 'vitest'
import { missions } from './missions'
import { town } from './town'

const byId = (id: string) => {
  const s = town.structures.find((x) => x.id === id)
  if (!s) throw new Error(`${id} missing`)
  return s
}

describe('town content', () => {
  it('has the five structures from §5, in order', () => {
    expect(town.structures.map((s) => s.id)).toEqual(['shipyard', 'bridge', 'pipeline', 'pier', 'market'])
  })

  it('shipyard, bridge and pipeline are playable; pier and market are coming soon', () => {
    const status = Object.fromEntries(town.structures.map((s) => [s.id, s.availability]))
    expect(status).toEqual({
      shipyard: 'playable',
      bridge: 'playable',
      pipeline: 'playable',
      pier: 'coming-soon',
      market: 'coming-soon',
    })
  })

  it("every playable structure's missionId is its own id, and the shipyard's mission exists", () => {
    for (const s of town.structures.filter((x) => x.availability === 'playable')) {
      expect(s.missionId).toBe(s.id)
    }
    expect(missions.some((m) => m.id === byId('shipyard').missionId)).toBe(true)
  })

  it('unsolved rust follows the setting: the pier in salt spray is the rustiest, the market street the least', () => {
    const levels = town.structures.map((s) => s.unsolvedLevel)
    expect(byId('pier').unsolvedLevel).toBe(Math.max(...levels))
    expect(byId('market').unsolvedLevel).toBe(Math.min(...levels))
    for (const l of levels) {
      expect(l).toBeGreaterThan(0)
      expect(l).toBeLessThanOrEqual(1)
    }
  })

  it('ambient life is sparse', () => {
    expect(town.ambient.canoes).toBeLessThanOrEqual(3)
    expect(town.ambient.walkers).toBeLessThanOrEqual(4)
    expect(town.ambient.gulls).toBeLessThanOrEqual(3)
  })

  it('world is larger than 1366×768 but by no more than 25% each way', () => {
    expect(town.world.w).toBeGreaterThan(1366)
    expect(town.world.w).toBeLessThanOrEqual(1708)
    expect(town.world.h).toBeGreaterThan(768)
    expect(town.world.h).toBeLessThanOrEqual(960)
  })

  it('keeps tiles in a modest range and no two structures on the same tile', () => {
    const keys = new Set<string>()
    for (const s of town.structures) {
      expect(s.tile.x).toBeGreaterThanOrEqual(0)
      expect(s.tile.x).toBeLessThanOrEqual(12)
      expect(s.tile.y).toBeGreaterThanOrEqual(0)
      expect(s.tile.y).toBeLessThanOrEqual(12)
      keys.add(`${s.tile.x},${s.tile.y}`)
    }
    expect(keys.size).toBe(town.structures.length)
  })
})
