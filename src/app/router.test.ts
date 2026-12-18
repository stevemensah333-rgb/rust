import { describe, expect, it } from 'vitest'
import { exploreHref, missionHref, parseMissionId, parseMissionProfileId, parseRestored, parseRoute, parseStudentSection, readStudentProfileParam, routeHref, studentHref, studentSectionHref } from './router'

describe('parseRoute', () => {
  // V2 §5.3: the root is the landing page; the town moved to `#/explore`.
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/home', 'home'],
    ['#/explore', 'explore'],
    ['#/Explore/', 'explore'],
    ['#/student', 'student'],
    ['#/teacher', 'teacher'],
    ['#/data', 'data'],
    ['#teacher', 'teacher'],
    ['#/Student/', 'student'],
    ['#/student?x=1', 'student'],
    ['#/nope', 'home'],
    ['#//', 'home'],
  ])('parseRoute(%j) → %s', (hash, route) => {
    expect(parseRoute(hash)).toBe(route)
  })

  it('routeHref round-trips through parseRoute', () => {
    for (const r of ['home', 'explore', 'student', 'teacher', 'data'] as const) {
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
    ['#/explore?restored=shipyard', 'shipyard'],
    ['#/explore', null],
    ['#/explore?restored=', null],
    ['#/explore?restored=Ship%20yard', null],
    ['#/explore?restored=Shipyard', null],
    // The pre-landing hand-off still parses, so the landing page can forward it.
    ['#/?restored=shipyard', 'shipyard'],
  ])('parseRestored(%s)', (hash, id) => {
    expect(parseRestored(hash)).toBe(id)
  })
  it('the restored hand-off belongs to the explore route', () => {
    expect(parseRoute('#/explore?restored=shipyard')).toBe('explore')
    expect(parseRoute('#/?restored=shipyard')).toBe('home')
  })
  it('exploreHref builds the link', () => {
    expect(exploreHref('shipyard')).toBe('#/explore?restored=shipyard')
    expect(exploreHref()).toBe('#/explore')
  })
})

describe('student hub sections', () => {
  it.each([
    ['#/student?section=experiments', 'experiments'],
    ['#/student?section=notebook', 'notebook'],
    ['#/student?section=recent', 'recent'],
    ['#/student', null],
    ['#/student?section=', null],
    ['#/student?section=Nope', null],
    ['#/explore?section=notebook', null],
  ])('parseStudentSection(%s)', (hash, section) => {
    expect(parseStudentSection(hash)).toBe(section)
  })
  it('builds hub links on the student route', () => {
    expect(studentSectionHref('experiments')).toBe('#/student?section=experiments')
    expect(parseRoute('#/student?section=notebook')).toBe('student')
  })
})
