import { describe, expect, it } from 'vitest'
import { exploreHref, missionHref, parseMissionId, parseMissionProfileId, parseRestored, parseRoute, readStudentProfileParam, routeHref, studentHref } from './router'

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

describe('class route hand-off', () => {
  const profileId = 'student:class-abc-123:ama'

  it('builds and reads class student and mission links', () => {
    expect(studentHref(profileId)).toBe('#/student?profile=student%3Aclass-abc-123%3Aama')
    expect(readStudentProfileParam(studentHref(profileId))).toBe(profileId)
    expect(missionHref('shipyard', profileId)).toBe('#/mission/shipyard?profile=student%3Aclass-abc-123%3Aama')
    expect(parseMissionProfileId(missionHref('shipyard', profileId))).toBe(profileId)
  })

  it('keeps invalid and Explore mission parameters on the Explore profile', () => {
    expect(readStudentProfileParam('#/student?profile=explore')).toBeNull()
    expect(parseMissionProfileId('#/mission/shipyard?profile=explore')).toBe('explore')
    expect(parseMissionProfileId('#/mission/shipyard?profile=other')).toBe('explore')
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
