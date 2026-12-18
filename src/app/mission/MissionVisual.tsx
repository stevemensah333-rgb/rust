import type { ComponentType } from 'react'
import type { Mission, StructureId } from '../../content/types'
import type { FixSelection } from '../../mission/flow'
import { Boat } from '../../ui/boat/Boat'

/** Data passed to a mission-specific structure renderer in fix, result, and payoff screens. */
export interface MissionVisualProps {
  mission: Mission
  level: number
  fix: FixSelection
  title: string
}

/** A view adapter keeps mission artwork out of the shared budget/outcome flow. */
export type MissionVisualAdapter = ComponentType<MissionVisualProps>

function ShipyardVisual({ mission, level, fix, title }: MissionVisualProps) {
  const partner = mission.fix.galvanicPartner
  if (!partner) throw new Error('The Shipyard visual requires a galvanic partner')
  return <Boat level={level} propellerMetal={partner.metal} anodes={fix.anodes} paint={fix.paint} title={title} />
}

const adapters: Partial<Record<StructureId, MissionVisualAdapter>> = {
  shipyard: ShipyardVisual,
}

/** Unfinished structures deliberately have no visual adapter until their mission design is reviewed. */
export function missionVisualAdapterFor(structure: StructureId): MissionVisualAdapter {
  const adapter = adapters[structure]
  if (!adapter) throw new Error(`No mission visual adapter is registered for "${structure}"`)
  return adapter
}
