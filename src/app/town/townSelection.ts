// The town hub's selected place for this tab (sessionStorage), shared so the
// catalogue's "See it on the town map" can open the hub on that place.
import { isLocationId } from '../../town/hub'
import type { InvestigationLocationId } from '../../content/investigations'

const SELECTED_KEY = 'rust-coast:town-selected'

export function readSelected(): InvestigationLocationId | null {
  try {
    const id = sessionStorage.getItem(SELECTED_KEY)
    return isLocationId(id) ? id : null
  } catch {
    return null
  }
}

export function writeSelected(id: InvestigationLocationId): void {
  try {
    sessionStorage.setItem(SELECTED_KEY, id)
  } catch {
    // Selection still works for this visit.
  }
}
