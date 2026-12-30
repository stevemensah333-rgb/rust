// The one route resolver for official investigations (V3.1 playbook C02).
//
// Every entry point — town, landing catalogue, student hub, teacher preview,
// town challenge, and (when built) teacher assignment and Field Scan — asks
// this module where an official investigation lives. The answer depends only
// on the experiment and the learner scope; the origin changes nothing but the
// way back. There is deliberately no "new attempt" option: navigating never
// resets or forks work. A new attempt is only the explicit in-lab "Try again"
// (reducer action 'retry'). Nothing here reads progress, so no investigation
// is ever locked behind another (no story gate).
//
// Pure: no React, no DOM, no storage.
import { strings } from '../content/strings'
import {
  investigationAt,
  investigationFor,
  type InvestigationLocationId,
  type OfficialExperimentId,
} from '../content/investigations'
import { experimentSessionKey } from '../data/sessionKey'
import { applicationTasks } from '../content/tasks'
import { SHIPYARD_ANODE_CHALLENGE_ID } from '../town/challenge'
import { challengeHref, experimentHref, fieldScanHref, routeHref, studentHref, tasksHref, townHref, type EntryOrigin } from './router'

/** 'explore' (independent learner on this device) or a namespaced class profile 'student:…'. */
export type LearnerScope = string

export type InvestigationTarget = { experimentId: string } | { locationId: InvestigationLocationId }

export interface InvestigationRequest {
  target: InvestigationTarget
  scope: LearnerScope
  origin: EntryOrigin
}

export interface ResolvedInvestigation {
  experimentId: OfficialExperimentId
  scope: LearnerScope
  /** The saved-attempt identity: identical for every origin. */
  sessionKey: string
  href: string
}

const SCOPE_RE = /^student:.{1,172}$/

/** The scope a link may carry: 'explore' or a valid class profile. Anything else falls back to 'explore'. */
export function normaliseScope(scope: string): LearnerScope {
  return scope === 'explore' || SCOPE_RE.test(scope) ? scope : 'explore'
}

/** Resolves an entry to the canonical lab and saved attempt. Null for anything that is not an official investigation. */
export function resolveInvestigation(req: InvestigationRequest): ResolvedInvestigation | null {
  const inv = 'locationId' in req.target ? investigationAt(req.target.locationId) : investigationFor(req.target.experimentId)
  if (!inv) return null
  const scope = normaliseScope(req.scope)
  return {
    experimentId: inv.experimentId,
    scope,
    sessionKey: experimentSessionKey(scope, inv.experimentId),
    href: experimentHref(inv.experimentId, scope, req.origin),
  }
}

/** Shorthand for link builders: the canonical href, or '#/' if the ID is not official. */
export function investigationHref(experimentId: string, scope: LearnerScope, origin: EntryOrigin): string {
  return resolveInvestigation({ target: { experimentId }, scope, origin })?.href ?? routeHref('home')
}

export interface LabReturn {
  href: string
  label: string
}

/**
 * Where "back" goes from a lab. Without a recorded origin this keeps the
 * pre-C02 behaviour (landing for Explore, the hub for a class profile), so
 * old bookmarks and links behave as before. From a challenge, "back" is the
 * challenge linked to this lab (Exp1: the pier), else the shipyard.
 */
export function labReturnFor(origin: EntryOrigin | null, scope: LearnerScope, experimentId?: string | null): LabReturn {
  const t = strings.lab.leaveTo
  const hub: LabReturn = { href: scope === 'explore' ? routeHref('student') : studentHref(scope), label: t.hub }
  const landing: LabReturn = { href: routeHref('home'), label: t.landing }
  switch (origin) {
    case 'town':
      return { href: townHref(scope), label: t.town }
    case 'teacher-preview':
      return { href: `${routeHref('teacher')}?view=labs`, label: t.teacher }
    case 'challenge': {
      const linked = applicationTasks.find((a) => a.linkedExperimentId === experimentId)
      return { href: challengeHref(linked?.challengeId ?? SHIPYARD_ANODE_CHALLENGE_ID, scope), label: t.challenge }
    }
    case 'tasks':
      return { href: tasksHref(scope), label: t.tasks }
    case 'student-hub':
    case 'assignment':
      return hub
    case 'field-scan':
      return { href: fieldScanHref(scope), label: t.fieldScan }
    case 'landing':
    case null:
      return scope === 'explore' ? landing : hub
  }
}
