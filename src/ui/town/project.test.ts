import { describe, expect, it } from 'vitest'
import { town } from '../../content/town'
import { ORIGIN, TILE, tileToWorld } from './project'
import { SPRAY_BAND } from './Terrain'

const COS30 = Math.cos(Math.PI / 6)
const SIN30 = Math.sin(Math.PI / 6)

describe('tileToWorld', () => {
  it('puts tile (0, 0) at the world origin', () => {
    expect(tileToWorld(0, 0)).toEqual(ORIGIN)
  })

  it('+1 x moves right and down by (TILE·cos30°, TILE·sin30°)', () => {
    const a = tileToWorld(3, 4)
    const b = tileToWorld(4, 4)
    expect(b.x - a.x).toBeCloseTo(TILE * COS30, 9)
    expect(b.y - a.y).toBeCloseTo(TILE * SIN30, 9)
  })

  it('+1 y moves left and down', () => {
    const a = tileToWorld(3, 4)
    const b = tileToWorld(3, 5)
    expect(b.x - a.x).toBeCloseTo(-TILE * COS30, 9)
    expect(b.y - a.y).toBeCloseTo(TILE * SIN30, 9)
  })

  it('tz lifts by exactly tz px', () => {
    const flat = tileToWorld(5, 2)
    const lifted = tileToWorld(5, 2, 37)
    expect(lifted.x).toBe(flat.x)
    expect(flat.y - lifted.y).toBeCloseTo(37, 9)
  })

  it('every structure tile in town.ts projects inside the world', () => {
    for (const s of town.structures) {
      const p = tileToWorld(s.tile.x, s.tile.y)
      expect(p.x, s.id).toBeGreaterThanOrEqual(0)
      expect(p.x, s.id).toBeLessThanOrEqual(town.world.w)
      expect(p.y, s.id).toBeGreaterThanOrEqual(0)
      expect(p.y, s.id).toBeLessThanOrEqual(town.world.h)
    }
  })

  it('every tile corner in 0..12 projects inside the world', () => {
    for (const [x, y] of [[0, 0], [12, 0], [0, 12], [12, 12]] as const) {
      const p = tileToWorld(x, y)
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(town.world.w)
      expect(p.y).toBeGreaterThanOrEqual(0)
      expect(p.y).toBeLessThanOrEqual(town.world.h)
    }
  })
})

describe('setting cues', () => {
  it('the pier sits in the spray band', () => {
    const pier = town.structures.find((s) => s.setting === 'salt-spray')
    expect(pier?.id).toBe('pier')
    const { x, y } = pier!.tile
    expect(x).toBeGreaterThanOrEqual(SPRAY_BAND.x[0])
    expect(x).toBeLessThanOrEqual(SPRAY_BAND.x[1])
    expect(y).toBeGreaterThanOrEqual(SPRAY_BAND.y[0])
    expect(y).toBeLessThanOrEqual(SPRAY_BAND.y[1])
  })
})
