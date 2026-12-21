// The town's optional practical challenges: small decision models at real
// places in the coastal town, kept entirely separate from official lab
// completion (labframe sessions) and mission completion (progress/stars).
// A challenge record says only what the learner chose at this place; town
// labels, lines and art read it, never the reverse. Qualitative only: no
// real corrosion rates, sizes or maintenance costs appear anywhere.
//
// The shipyard challenge models sacrificial protection in seawater using
// the galvanic ordering already sourced for the galvanic lab and the
// shipyard mission (docs/science-sources.md Topics 1 and 4): zinc sits
// above steel in the seawater series, so zinc sharing the seawater and
// touching the steel corrodes in the steel's place; copper sits below
// steel, so joining more copper to steel makes the steel corrode faster.
import type { TownStructureId } from '../content/types'

export const SHIPYARD_ANODE_CHALLENGE_ID = 'shipyard-anode'
export const SHIPYARD_STRUCTURE_ID: TownStructureId = 'shipyard'

export type ShipyardChoiceId = 'zinc-anode' | 'paint-over-rust' | 'copper-plate'
export type ShipyardJustificationId = 'zinc-more-reactive' | 'zinc-stronger' | 'seals-out-water'

export const SHIPYARD_CHOICES: readonly ShipyardChoiceId[] = ['zinc-anode', 'paint-over-rust', 'copper-plate']
export const SHIPYARD_JUSTIFICATIONS: readonly ShipyardJustificationId[] = [
  'zinc-more-reactive',
  'zinc-stronger',
  'seals-out-water',
]

export type ShipyardOutcomeKind = 'complete' | 'right-move-wrong-reason' | 'paint-over-rust' | 'copper-plate'

export interface ShipyardGrade {
  outcome: ShipyardOutcomeKind
  /** The plan and its reason are the modelled-correct pair. */
  complete: boolean
}

/** Grades a (plan, reason) pair against the challenge's decision model. */
export function gradeShipyardChallenge(
  choiceId: ShipyardChoiceId,
  justificationId: ShipyardJustificationId,
): ShipyardGrade {
  if (choiceId === 'zinc-anode') {
    return justificationId === 'zinc-more-reactive'
      ? { outcome: 'complete', complete: true }
      : { outcome: 'right-move-wrong-reason', complete: false }
  }
  return { outcome: choiceId, complete: false }
}

/** A recorded town-challenge result (device-local, like lab sessions; never a lab or mission result). */
export interface TownChallengeRecord {
  version: 1
  challengeId: string
  completed: boolean
  firstTryComplete: boolean
  choiceId: string | null
  justificationId: string | null
  attempts: number
  updatedAt: number
}

const isChoiceId = (v: unknown): v is ShipyardChoiceId =>
  typeof v === 'string' && (SHIPYARD_CHOICES as readonly string[]).includes(v)

const isJustificationId = (v: unknown): v is ShipyardJustificationId =>
  typeof v === 'string' && (SHIPYARD_JUSTIFICATIONS as readonly string[]).includes(v)

/**
 * Strict validation, in the labframe-checkpoint style: anything malformed
 * loads as no record, never as a guess. A completed record needs at least
 * one attempt, and if attempts is 1 it must name the modelled-correct
 * pair — so a town can never show protection that was not actually chosen
 * and justified.
 */
export function validTownChallengeRecord(value: unknown, challengeId: string): TownChallengeRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (r.version !== 1 || r.challengeId !== challengeId) return null
  if (typeof r.completed !== 'boolean' || typeof r.firstTryComplete !== 'boolean') return null
  if (!(r.choiceId === null || isChoiceId(r.choiceId))) return null
  if (!(r.justificationId === null || isJustificationId(r.justificationId))) return null
  if (typeof r.attempts !== 'number' || !Number.isInteger(r.attempts) || r.attempts < 0) return null
  if (typeof r.updatedAt !== 'number' || !Number.isFinite(r.updatedAt)) return null
  // Completion latches once achieved (later re-checks may name other pairs),
  // but a one-attempt completion can only have been the correct pair.
  if (r.completed && r.attempts < 1) return null
  if (
    r.completed &&
    r.attempts === 1 &&
    (r.choiceId !== 'zinc-anode' || r.justificationId !== 'zinc-more-reactive')
  ) {
    return null
  }
  return {
    version: 1,
    challengeId,
    completed: r.completed,
    firstTryComplete: r.firstTryComplete,
    choiceId: r.choiceId,
    justificationId: r.justificationId,
    attempts: r.attempts,
    updatedAt: r.updatedAt,
  }
}
