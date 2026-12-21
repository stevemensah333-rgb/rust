import { strings } from '../content/strings'
import { townMentor } from '../content/dialogue'
import type { TownSpec, TownStructure } from '../content/types'
import { EXPLORE_PROFILE_ID } from '../data/records'
import type { MissionProgress } from '../data/schema'
import { SHIPYARD_ANODE_CHALLENGE_ID, SHIPYARD_STRUCTURE_ID } from './challenge'

export type MissionStatus = MissionProgress['status']

export interface StructureView {
  structure: TownStructure
  name: string
  status: MissionStatus | 'coming-soon'
  stars: 0 | 1 | 2 | 3
  level: number
  href: string | null
  label: string
  /** Optional town-challenge link for this place (the shipyard), or null/absent. Separate from the mission href. */
  challengeHref?: string | null
  /** Whether the place's town challenge is recorded complete. Never changes level: existing rust remains. */
  challengeCompleted?: boolean
}

/** Recorded town-challenge completions, keyed by challenge id (see src/town/challenge.ts). */
export interface TownViewExtras {
  completedChallenges?: ReadonlySet<string>
}

/** One view per structure, driven by the explore profile's saved progress. */
export function structureViews(
  spec: TownSpec,
  progress: readonly MissionProgress[],
  extras: TownViewExtras = {},
): StructureView[] {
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
    // The shipyard's optional town challenge sits alongside (never instead
    // of) its mission: its own href, its own recorded completion, and no
    // effect on the mission status, stars or rust level.
    const hasChallenge = structure.id === SHIPYARD_STRUCTURE_ID
    const challengeCompleted =
      hasChallenge && (extras.completedChallenges?.has(SHIPYARD_ANODE_CHALLENGE_ID) ?? false)
    const label = challengeCompleted
      ? `${strings.town.label(name, said)} · ${strings.town.challengeProtected}`
      : strings.town.label(name, said)
    return {
      structure, name, status, stars, level: solved ? 0 : structure.unsolvedLevel,
      href: `#/mission/${structure.missionId}`,
      label,
      challengeHref: hasChallenge ? `#/challenge/${SHIPYARD_ANODE_CHALLENGE_ID}` : null,
      challengeCompleted,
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
  if (next) {
    // With the shipyard challenge done (mission or not), Ama reports the
    // protection instead of sending the learner to start there.
    if (next.challengeCompleted && next.structure.id === SHIPYARD_STRUCTURE_ID) return 'shipyardProtected'
    return next.structure.id
  }
  return restoredCount(views).total > 0 ? 'allSolved' : 'shipyard'
}

/** Engineer Ama's line over the town. */
export function mentorLine(views: readonly StructureView[]): string {
  return townMentor.lines[mentorMoment(views)]
}
