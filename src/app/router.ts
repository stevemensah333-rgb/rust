// Hash routing: the single-file build runs from file://, where there is no
// server to send every path to index.html, so routes live in the URL hash.

export type Route = 'explore' | 'student' | 'teacher' | 'data'

const ROUTES: readonly Route[] = ['explore', 'student', 'teacher', 'data']

/** Turns a location hash into a route. Anything unknown opens explore mode. */
export function parseRoute(hash: string): Route {
  const path = hash
    .replace(/^#/, '')
    .split('?')[0]!
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
  return ROUTES.find((r) => r === path) ?? 'explore'
}

export function routeHref(route: Route): string {
  return route === 'explore' ? '#/' : `#/${route}`
}

export function studentHref(profileId?: string): string {
  return profileId ? `#/student?profile=${encodeURIComponent(profileId)}` : routeHref('student')
}

export function missionHref(missionId: string, profileId = 'explore'): string {
  const href = `#/mission/${encodeURIComponent(missionId)}`
  return profileId === 'explore' ? href : `${href}?profile=${encodeURIComponent(profileId)}`
}

function hashQuery(hash: string): URLSearchParams {
  return new URLSearchParams(hash.split('?')[1] ?? '')
}

/** The class profile requested by the student route, if it has the expected namespaced id. */
export function readStudentProfileParam(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '').toLowerCase()
  if (path !== 'student') return null
  const profileId = hashQuery(hash).get('profile')
  return profileId !== null && profileId.startsWith('student:') && profileId.length <= 180 ? profileId : null
}

/** A mission profile comes from the student route; every other or invalid value stays in Explore. */
export function parseMissionProfileId(hash: string): string {
  if (parseMissionId(hash) === null) return 'explore'
  const profileId = hashQuery(hash).get('profile')
  return profileId !== null && profileId.startsWith('student:') && profileId.length <= 180 ? profileId : 'explore'
}

/** '#/mission/shipyard' → 'shipyard'. Null when the hash is not a mission route or the id is empty. */
export function parseMissionId(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '')
  const m = /^mission\/([^/]+)$/i.exec(path)
  return m ? m[1]!.toLowerCase() : null
}

/** '#/?restored=shipyard' → 'shipyard'. Null when absent, empty, or not lowercase letters only. */
export function parseRestored(hash: string): string | null {
  const query = hash.split('?')[1]
  if (query === undefined) return null
  const id = new URLSearchParams(query).get('restored')
  return id !== null && /^[a-z]+$/.test(id) ? id : null
}

export function exploreHref(restored?: string): string {
  return restored ? `#/?restored=${restored}` : '#/'
}
