import { strings } from '../../content/strings'
import type { TownStructure } from '../../content/types'
import { exploreHref } from '../router'

/** Shown for a town structure whose mission isn't built yet (or that opens later in the game). */
export function BeingBuiltScreen({ structure }: { structure: TownStructure }) {
  const text = structure.availability === 'playable' ? strings.beingBuilt.building : strings.beingBuilt.comingSoon
  return (
    <main>
      <h1 tabIndex={-1}>{strings.beingBuilt.title(strings.town.names[structure.id])}</h1>
      <p>{text}</p>
      <p>
        <a href={exploreHref()}>{strings.mission.backToExplore}</a>
      </p>
    </main>
  )
}
