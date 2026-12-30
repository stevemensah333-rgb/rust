// Hash routing: the single-file build runs from file://, where there is no
// server to send every path to index.html, so routes live in the URL hash.

export type Route = 'home' | 'explore' | 'tasks' | 'field-scan' | 'student' | 'teacher' | 'data' | 'ending'

const ROUTES: readonly Route[] = ['home', 'explore', 'tasks', 'field-scan', 'student', 'teacher', 'data', 'ending']

/**
 * Turns a location hash into a route. The root (`#/`, empty or unknown) is the landing page (V2 spec §5.3);
 * the town lives at `#/explore`. A `?restored=` hand-off on the root is forwarded to the town by the landing page.
 */
export function parseRoute(hash: string): Route {
  const path = hash
    .replace(/^#/, '')
    .split('?')[0]!
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
  if (path === '') return 'home'
  return ROUTES.find((r) => r === path) ?? 'home'
}

export function routeHref(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`
}

export function studentHref(profileId?: string): string {
  return profileId ? `#/student?profile=${encodeURIComponent(profileId)}` : routeHref('student')
}

function hashQuery(hash: string): URLSearchParams {
  return new URLSearchParams(hash.split('?')[1] ?? '')
}

/** The class profile requested by the student route, if it has the expected namespaced id. */
export function readStudentProfileParam(hash: string): string | null {
  return readProfileParam(hash, 'student')
}

/** The class profile on a shell route (`#/student`, `#/tasks`, `#/field-scan`, `#/explore` or `#/ending`), if it has the expected namespaced id. */
function readProfileParam(hash: string, route: 'student' | 'tasks' | 'field-scan' | 'explore' | 'ending'): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '').toLowerCase()
  if (path !== route) return null
  const profileId = hashQuery(hash).get('profile')
  return profileId !== null && profileId.startsWith('student:') && profileId.length <= 180 ? profileId : null
}

/** The learner scope the Tasks route shows: a valid class profile, or the independent 'explore' learner. */
export function parseTasksProfileId(hash: string): string {
  return readProfileParam(hash, 'tasks') ?? 'explore'
}

export function tasksHref(profileId = 'explore'): string {
  return profileId === 'explore' ? '#/tasks' : `#/tasks?profile=${encodeURIComponent(profileId)}`
}

/** The learner whose summer ending is shown: a valid class profile, or 'explore'. */
export function parseEndingProfileId(hash: string): string {
  return readProfileParam(hash, 'ending') ?? 'explore'
}

export function endingHref(profileId = 'explore'): string {
  return profileId === 'explore' ? '#/ending' : `#/ending?profile=${encodeURIComponent(profileId)}`
}

/**
 * The learner scope the student shell is showing (V3.1 A03): the class
 * profile carried by the Tasks, Notebook, Field Scan or town route (V3.2:
 * the town hub follows a class learner too), or the independent 'explore'
 * learner everywhere else.
 */
export function parseShellScope(hash: string): string {
  return (
    readProfileParam(hash, 'tasks') ??
    readProfileParam(hash, 'student') ??
    readProfileParam(hash, 'field-scan') ??
    readProfileParam(hash, 'explore') ??
    'explore'
  )
}

/** The learner scope the town hub shows (V3.2): a valid class profile, or the independent 'explore' learner. */
export function parseTownProfileId(hash: string): string {
  return readProfileParam(hash, 'explore') ?? 'explore'
}

/** The town hub for a learner scope: `#/explore`, or `#/explore?profile=…` for a class learner. */
export function townHref(profileId = 'explore'): string {
  return profileId === 'explore' ? routeHref('explore') : `#/explore?profile=${encodeURIComponent(profileId)}`
}

/** The learner scope Field Scan saves into (A15): a valid class profile, or 'explore'. */
export function parseFieldScanProfileId(hash: string): string {
  return readProfileParam(hash, 'field-scan') ?? 'explore'
}

/** The field task Field Scan opens with, if the link names one (validated by the caller). */
export function readFieldScanTaskParam(hash: string): string | null {
  return hashQuery(hash).get('task')
}

export function fieldScanHref(profileId = 'explore', taskId?: string): string {
  const q = new URLSearchParams()
  if (profileId !== 'explore') q.set('profile', profileId)
  if (taskId) q.set('task', taskId)
  const query = q.toString()
  return query ? `#/field-scan?${query}` : '#/field-scan'
}

/** Old '#/mission/shipyard' link → 'shipyard' (retired route; App redirects it). Null otherwise. */
export function parseMissionId(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '')
  const m = /^mission\/([^/]+)$/i.exec(path)
  return m ? m[1]!.toLowerCase() : null
}

/** '#/experiment/fruit-juice-objective' → 'fruit-juice-objective'. Null when not an experiment route. */
export function parseExperimentId(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '')
  const m = /^experiment\/([^/]+)$/i.exec(path)
  return m ? m[1]!.toLowerCase() : null
}

/**
 * How a learner arrived at a lab (C02). It decides only where "back" goes:
 * never the experiment, the saved attempt or its completion.
 * `assignment` and `field-scan` are reserved for teacher assignment of
 * official IDs and Field Scan recommendations, which are not built yet.
 */
export const ENTRY_ORIGINS = ['town', 'landing', 'student-hub', 'tasks', 'teacher-preview', 'challenge', 'assignment', 'field-scan'] as const
export type EntryOrigin = (typeof ENTRY_ORIGINS)[number]

export function experimentHref(experimentId: string, profileId = 'explore', from?: EntryOrigin): string {
  const href = `#/experiment/${encodeURIComponent(experimentId)}`
  const query = new URLSearchParams()
  if (profileId !== 'explore') query.set('profile', profileId)
  if (from !== undefined) query.set('from', from)
  const q = query.toString()
  return q === '' ? href : `${href}?${q}`
}

/** The validated arrival origin on an experiment route, or null (unknown values are ignored, never trusted). */
export function parseExperimentOrigin(hash: string): EntryOrigin | null {
  if (parseExperimentId(hash) === null) return null
  const from = hashQuery(hash).get('from')
  return (ENTRY_ORIGINS as readonly string[]).includes(from ?? '') ? (from as EntryOrigin) : null
}

/** An experiment profile comes from the student route; every other or invalid value stays in Explore. */
export function parseExperimentProfileId(hash: string): string {
  if (parseExperimentId(hash) === null) return 'explore'
  const profileId = hashQuery(hash).get('profile')
  return profileId !== null && profileId.startsWith('student:') && profileId.length <= 180 ? profileId : 'explore'
}

/** '#/challenge/shipyard-anode' → 'shipyard-anode'. Null when the hash is not a challenge route or the id is empty. */
export function parseChallengeId(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '')
  const m = /^challenge\/([^/]+)$/i.exec(path)
  return m ? m[1]!.toLowerCase() : null
}

/** The learner scope a challenge route saves into: a valid class profile, or the independent 'explore' learner. */
export function parseChallengeProfileId(hash: string): string {
  if (parseChallengeId(hash) === null) return 'explore'
  const profileId = hashQuery(hash).get('profile')
  return profileId !== null && profileId.startsWith('student:') && profileId.length <= 180 ? profileId : 'explore'
}

export function challengeHref(challengeId: string, profileId = 'explore'): string {
  const href = `#/challenge/${encodeURIComponent(challengeId)}`
  return profileId === 'explore' ? href : `${href}?profile=${encodeURIComponent(profileId)}`
}

/** Old '#/notebook/shipyard' link → 'shipyard' (retired route; App redirects it). Null otherwise. */
export function parseNotebookId(hash: string): string | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '')
  const m = /^notebook\/([^/]+)$/i.exec(path)
  return m ? m[1]!.toLowerCase() : null
}

/** '#/explore?restored=shipyard' → 'shipyard'. Null when absent, empty, or not lowercase letters only. */
export function parseRestored(hash: string): string | null {
  const query = hash.split('?')[1]
  if (query === undefined) return null
  const id = new URLSearchParams(query).get('restored')
  return id !== null && /^[a-z]+$/.test(id) ? id : null
}

export function exploreHref(restored?: string): string {
  return restored ? `#/explore?restored=${restored}` : '#/explore'
}

export type StudentSection = 'recent' | 'experiments' | 'notebook'

/** Student hub section links (`#/student?section=experiments`); the hub scrolls to the section on arrival. */
export function studentSectionHref(section: StudentSection): string {
  return `#/student?section=${section}`
}

/** The validated hub section from the hash, or null. Mirrors readStudentProfileParam. */
export function parseStudentSection(hash: string): StudentSection | null {
  const path = hash.replace(/^#/, '').split('?')[0]!.replace(/^\/+|\/+$/g, '').toLowerCase()
  if (path !== 'student') return null
  const section = hashQuery(hash).get('section')
  return section === 'recent' || section === 'experiments' || section === 'notebook' ? section : null
}
