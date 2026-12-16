import { describe, expect, it } from 'vitest'
import { exploreHref, parseMissionId, parseRestored, parseRoute, routeHref } from './router'

describe('parseRoute', () => {
  it.each([
    ['', 'explore'],
    ['#', 'explore'],
    ['#/', 'explore'],
    ['#/student', 'student'],
    ['#/teacher', 'teacher'],
    ['#/data', 'data'],
    ['#teacher', 'teacher'],
    ['#/Student/', 'student'],
    ['#/student?x=1', 'student'],
    ['#/nope', 'explore'],
    ['#//', 'explore'],
  ])('parseRoute(%j) → %s', (hash, route) => {
    expect(parseRoute(hash)).toBe(route)
  })

  it('routeHref round-trips through parseRoute', () => {
    for (const r of ['explore', 'student', 'teacher', 'data'] as const) {
      expect(parseRoute(routeHref(r))).toBe(r)
    }
  })
})

describe('parseMissionId', () => {
  it.each([
    ['#/mission/shipyard', 'shipyard'],
    ['#/mission/', null],
    ['#/student', null],
    ['#/mission/Shipyard/', 'shipyard'],
    ['#/mission/shipyard?x=1', 'shipyard'],
    ['', null],
  ])('parseMissionId(%j) → %s', (hash, id) => {
    expect(parseMissionId(hash)).toBe(id)
  })
})

describe('restored hand-off', () => {
  it.each([
    ['#/?restored=shipyard', 'shipyard'],
    ['#/', null],
    ['#/?restored=', null],
    ['#/?restored=Ship%20yard', null],
    ['#/?restored=Shipyard', null],
  ])('parseRestored(%s)', (hash, id) => {
    expect(parseRestored(hash)).toBe(id)
  })
  it('does not change the route', () => {
    expect(parseRoute('#/?restored=shipyard')).toBe('explore')
  })
  it('exploreHref builds the link', () => {
    expect(exploreHref('shipyard')).toBe('#/?restored=shipyard')
    expect(exploreHref()).toBe('#/')
  })
})
