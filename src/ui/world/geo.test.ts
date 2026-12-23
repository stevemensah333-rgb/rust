// V3.2 expedition route geometry: one ordered polyline through the six stops,
// in official order, along the town's existing roads. Both maps draw it.
import { describe, expect, it } from 'vitest'
import { investigations } from '../../content/investigations'
import { EXPEDITION_ROUTE, LOCATION_ANCHORS, PIER, roadPaths, ROUTE_STOPS, routeLegs } from './geo'

const same = (p: readonly [number, number], a: { x: number; z: number }) => p[0] === a.x && p[1] === a.z

/** Distance from (x, z) to the segment a–b. */
function segDist(x: number, z: number, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): number {
  const dx = bx - ax
  const dz = bz - az
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - (ax + t * dx), z - (az + t * dz))
}

describe('the expedition route', () => {
  it('visits the six stops in official order', () => {
    const byNumber = [...investigations].sort((a, b) => a.number - b.number).map((i) => i.locationId)
    expect(ROUTE_STOPS).toEqual(byNumber)
    expect(ROUTE_STOPS).toEqual(['harbour', 'materials-workshop', 'shipyard', 'market', 'restoration-studio', 'plating-facility'])
  })

  it('passes every anchor, in order, starting at stop 1 and ending at stop 6', () => {
    let from = 0
    const found: number[] = []
    for (const id of ROUTE_STOPS) {
      const i = EXPEDITION_ROUTE.findIndex((p, k) => k >= from && same(p, LOCATION_ANCHORS[id]))
      expect(i, `${id} on the route after index ${from}`).toBeGreaterThanOrEqual(from)
      found.push(i)
      from = i + 1
    }
    expect(found[0]).toBe(0)
    expect(found[5]).toBe(EXPEDITION_ROUTE.length - 1)
  })

  it('is five legs, each from one stop’s anchor to the next, that join into the one polyline', () => {
    const legs = routeLegs()
    expect(legs).toHaveLength(5)
    legs.forEach((leg, i) => {
      expect([leg.from, leg.to]).toEqual([ROUTE_STOPS[i], ROUTE_STOPS[i + 1]])
      expect(same(leg.points[0]!, LOCATION_ANCHORS[leg.from])).toBe(true)
      expect(same(leg.points[leg.points.length - 1]!, LOCATION_ANCHORS[leg.to])).toBe(true)
      expect(leg.points.length).toBeGreaterThan(2)
    })
    expect(legs.flatMap((leg, i) => (i === 0 ? leg.points : leg.points.slice(1)))).toEqual(EXPEDITION_ROUTE)
  })

  it('keeps to the streets: every point between stops is on a road, a side street or the pier', () => {
    const roads = roadPaths()
    for (const leg of routeLegs()) {
      for (const [x, z] of leg.points.slice(1, -1)) {
        const onRoad = roads.some((r) => r.points.slice(1).some((b, k) => segDist(x, z, r.points[k]!, b) <= r.width / 2 + 0.5))
        const onPier = Math.abs(x - PIER.x) <= 4.5 && z >= PIER.z0 && z <= PIER.z1
        expect(onRoad || onPier, `${leg.from}→${leg.to} point ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true)
      }
    }
  })

  it('keeps a way out and the way back apart, so walked and ahead legs never overlap', () => {
    const legs = routeLegs()
    // Consecutive legs share a side street (in, then out again): their inner points stay apart.
    for (let i = 0; i < legs.length - 1; i++) {
      const a = legs[i]!.points.slice(1, -1)
      const b = legs[i + 1]!.points.slice(1, -1)
      for (const p of a) for (const q of b) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(1.5)
    }
  })
})
