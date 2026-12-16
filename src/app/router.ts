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
