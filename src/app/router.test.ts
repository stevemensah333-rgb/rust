import { describe, expect, it } from 'vitest'
import { experimentHref, exploreHref, missionHref, notebookHref, parseExperimentId, parseExperimentProfileId, parseMissionId, parseMissionProfileId, parseNotebookId, parseNotebookProfileId, parseRestored, parseRoute, parseShellScope, parseTasksProfileId, tasksHref, parseStudentSection, readStudentProfileParam, routeHref, studentHref, studentSectionHref } from './router'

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
    ['#/tasks', 'tasks'],
    ['#/tasks?profile=student%3Ac%3Aama', 'tasks'],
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
    for (const r of ['home', 'explore', 'tasks', 'student', 'teacher', 'data'] as const) {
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

  it('carries the learner scope on Tasks and through the shell (A03)', () => {
    expect(tasksHref()).toBe('#/tasks')
    expect(tasksHref('explore')).toBe('#/tasks')
    expect(parseTasksProfileId(tasksHref(profileId))).toBe(profileId)
    expect(parseTasksProfileId('#/tasks?profile=explore')).toBe('explore')
    expect(parseTasksProfileId('#/tasks?profile=other')).toBe('explore')
    expect(parseTasksProfileId(studentHref(profileId))).toBe('explore')
    expect(parseShellScope(tasksHref(profileId))).toBe(profileId)
    expect(parseShellScope(studentHref(profileId))).toBe(profileId)
    // The town is the independent learner's, whatever a stray parameter says.
    expect(parseShellScope('#/explore?profile=student%3Ac%3Aama')).toBe('explore')
    expect(parseShellScope('#/data')).toBe('explore')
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

describe('notebook route', () => {
  it.each([
    ['#/notebook/shipyard', 'shipyard'],
    ['#/notebook/shipyard/', 'shipyard'],
    ['#/Notebook/Shipyard', 'shipyard'],
    ['#/notebook/shipyard?profile=student:abc', 'shipyard'],
    ['#/notebook', null],
    ['#/notebook/', null],
    ['#/mission/shipyard', null],
    ['#/student?section=notebook', null],
    ['#/', null],
  ])('parseNotebookId(%s)', (hash, id) => {
    expect(parseNotebookId(hash)).toBe(id)
  })

  it('builds notebook links, carrying a class profile like mission links do', () => {
    expect(notebookHref('shipyard')).toBe('#/notebook/shipyard')
    expect(notebookHref('shipyard', 'explore')).toBe('#/notebook/shipyard')
    expect(notebookHref('shipyard', 'student:abc')).toBe('#/notebook/shipyard?profile=student%3Aabc')
    expect(parseNotebookId(notebookHref('shipyard', 'student:abc'))).toBe('shipyard')
  })

  it('reads only namespaced class profiles, and only on notebook routes', () => {
    expect(parseNotebookProfileId('#/notebook/shipyard?profile=student:abc')).toBe('student:abc')
    expect(parseNotebookProfileId('#/notebook/shipyard?profile=explore')).toBe('explore')
    expect(parseNotebookProfileId('#/notebook/shipyard')).toBe('explore')
    expect(parseNotebookProfileId('#/student?profile=student:abc')).toBe('explore')
    expect(parseNotebookProfileId('#/notebook/shipyard?profile=student:' + 'x'.repeat(200))).toBe('explore')
  })
})

describe('experiment routes', () => {
  it.each([
    ['#/experiment/fruit-juice-objective', 'fruit-juice-objective'],
    ['#/experiment/quick-silver', 'quick-silver'],
    ['#/experiment/Corrosion-Exposure/', 'corrosion-exposure'],
    ['#/experiment/fruit-juice-objective?profile=student:abc', 'fruit-juice-objective'],
    ['#/experiment', null],
    ['#/experiment/', null],
    ['#/mission/shipyard', null],
    ['#/', null],
  ])('parseExperimentId(%s) → %s', (hash, id) => {
    expect(parseExperimentId(hash)).toBe(id)
  })

  it('builds experiment links, carrying a class profile like mission links', () => {
    expect(experimentHref('quick-silver')).toBe('#/experiment/quick-silver')
    expect(experimentHref('quick-silver', 'explore')).toBe('#/experiment/quick-silver')
    expect(experimentHref('quick-silver', 'student:abc')).toBe('#/experiment/quick-silver?profile=student%3Aabc')
    expect(parseExperimentId(experimentHref('quick-silver', 'student:abc'))).toBe('quick-silver')
  })

  it('reads only namespaced class profiles, and only on experiment routes', () => {
    expect(parseExperimentProfileId('#/experiment/quick-silver?profile=student:abc')).toBe('student:abc')
    expect(parseExperimentProfileId('#/experiment/quick-silver?profile=explore')).toBe('explore')
    expect(parseExperimentProfileId('#/experiment/quick-silver')).toBe('explore')
    expect(parseExperimentProfileId('#/explore?profile=student:abc')).toBe('explore')
    expect(parseExperimentProfileId('#/experiment/quick-silver?profile=student:' + 'x'.repeat(200))).toBe('explore')
  })
})
