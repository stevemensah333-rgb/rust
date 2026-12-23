// Old town-structure routes that never had a mission (V3.1 C05). The bridge,
// pipeline, pier and market were "being built" / "opens later" dead ends;
// under V3.1 they are scenery, so their routes go to the town hub instead,
// selecting the official investigation a structure illustrates (pier → the
// harbour's Rusting Pier, market → Poly Coat). They held no records, so
// nothing is lost or claimed as equivalent. The shipyard keeps its playable
// legacy mission (class packs still assign it).
import { investigationFor, legacyTownStructures, type InvestigationLocationId } from '../content/investigations'
import { routeHref } from './router'

export interface LegacyRedirect {
  href: string
  /** The town place to select on arrival, if the structure illustrates one. */
  select: InvestigationLocationId | null
}

export function legacyRedirectFor(structureId: string): LegacyRedirect | null {
  const entry = (legacyTownStructures as Record<string, { role: string; contextFor?: string }>)[structureId]
  if (!entry || entry.role !== 'scenery') return null
  const select = entry.contextFor ? (investigationFor(entry.contextFor)?.locationId ?? null) : null
  return { href: routeHref('explore'), select }
}
