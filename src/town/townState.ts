import { strings } from '../content/strings'
import { townMentor } from '../content/dialogue'
import type { TownSpec, TownStructure } from '../content/types'
import { EXPLORE_PROFILE_ID } from '../data/records'
import type { MissionProgress } from '../data/schema'

export type MissionStatus = MissionProgress['status']

export interface StructureView {
  structure: TownStructure
  name: string
  status: MissionStatus | 'coming-soon'
  stars: 0 | 1 | 2 | 3
  level: number
  href: string | null
  label: string
}

/** One view per structure, driven by the explore profile's saved progress. */
export function structureViews(spec: TownSpec, progress: readonly MissionProgress[]): StructureView[] {
  const byMission = new Map<string, MissionProgress>()
  for (const p of progress) if (p.profileId === EXPLORE_PROFILE_ID) byMission.set(p.missionId, p)

  return spec.structures.map((structure) => {
    const name = strings.town.names[structure.id]
    if (structure.availability === 'coming-soon') {
      return {
        structure, name, status: 'coming-soon', stars: 0, level: structure.unsolvedLevel, href: null,
        label: strings.town.label(name, strings.town.comingSoon),
      }
    }
    const rec = byMission.get(structure.missionId)
    const status: MissionStatus = rec?.status ?? 'not-started'
    const solved = status === 'solved'
    const stars = solved ? rec!.stars : 0
    const said = solved && stars > 0
      ? `${strings.mission.status.solved}, ${strings.mission.stars(stars)}`
      : strings.mission.status[status]
    return {
      structure, name, status, stars, level: solved ? 0 : structure.unsolvedLevel,
      href: `#/mission/${structure.missionId}`,
      label: strings.town.label(name, said),
    }
  })
}

/** Restored places for the top bar: solved playable places, out of all playable ones. */
export function restoredCount(views: readonly StructureView[]): { done: number; total: number } {
  const playable = views.filter((v) => v.structure.availability === 'playable')
  return { done: playable.filter((v) => v.status === 'solved').length, total: playable.length }
}

export type MentorMoment = keyof typeof townMentor.lines

/** Where the student is, for Engineer Ama: the first unsolved playable place in the town's order, or allSolved. */
export function mentorMoment(views: readonly StructureView[]): MentorMoment {
  const next = views.find((v) => v.structure.availability === 'playable' && v.status !== 'solved')
  if (next) return next.structure.id
  return restoredCount(views).total > 0 ? 'allSolved' : 'shipyard'
}

/** Engineer Ama's line over the town. */
export function mentorLine(views: readonly StructureView[]): string {
  return townMentor.lines[mentorMoment(views)]
}
