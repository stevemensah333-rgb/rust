// Old routes from before the cKit labs (V3.1 C05, then the dev-phase
// retirement of the shipyard mission): #/mission/<id> and #/notebook/<id>
// go to the town hub, selecting the official investigation the old
// structure illustrated (shipyard → Fruit Juice Objective, pier → the
// harbour's Rusting Pier, market → Poly Coat). Unknown ids just open the hub.
import { investigationFor, retiredTownRoutes, type InvestigationLocationId } from '../content/investigations'
import { routeHref } from './router'

export interface LegacyRedirect {
  href: string
  /** The town place to select on arrival, if the structure illustrates one. */
  select: InvestigationLocationId | null
}

export function legacyRedirectFor(structureId: string): LegacyRedirect {
  const entry = (retiredTownRoutes as Record<string, { contextFor?: string }>)[structureId]
  const select = entry?.contextFor ? (investigationFor(entry.contextFor)?.locationId ?? null) : null
  return { href: routeHref('explore'), select }
}
