import { describe, expect, it } from 'vitest'
import { parseRoute, routeHref } from './router'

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
