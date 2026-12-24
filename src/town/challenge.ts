// The town's optional practical challenges: small decision models at real
// places in the coastal town, kept entirely separate from official lab
// completion (labframe sessions). A challenge record says only what the
// learner chose at this place; town labels, lines and art read it, never the
// reverse. Qualitative only: no real corrosion rates, sizes or maintenance
// costs appear anywhere.
//
// Two decisions share one grader and one record validator; their tables
// (plans, reasons, accepted pairs, outcomes) are content in
// src/content/challenges.ts:
// - the shipyard (Exp3): sacrificial protection of a steel hull in seawater
//   (docs/science-sources.md Topics 1 and 4);
// - the pier (Exp1): protecting the Rusting Pier's steel legs in seawater,
//   where coating, galvanising and zinc anodes are each defensible with the
//   right reason (science-sources §7 and Topics 3–5; needs educator review).
import {
  PIER_DECISION,
  SHIPYARD_DECISION,
  type ChallengeDecisionTable,
  type PierChoiceId,
  type PierJustificationId,
  type PierOutcomeKind,
  type ShipyardChoiceId,
  type ShipyardJustificationId,
  type ShipyardOutcomeKind,
} from '../content/challenges'
import type { TownStructureId } from '../content/types'

export type {
  PierChoiceId,
  PierJustificationId,
  PierOutcomeKind,
  ShipyardChoiceId,
  ShipyardJustificationId,
  ShipyardOutcomeKind,
} from '../content/challenges'

export const SHIPYARD_ANODE_CHALLENGE_ID = SHIPYARD_DECISION.challengeId
export const SHIPYARD_STRUCTURE_ID: TownStructureId = 'shipyard'
export const SHIPYARD_CHOICES: readonly ShipyardChoiceId[] = SHIPYARD_DECISION.choices
export const SHIPYARD_JUSTIFICATIONS: readonly ShipyardJustificationId[] = SHIPYARD_DECISION.justifications

export const PIER_PROTECTION_CHALLENGE_ID = PIER_DECISION.challengeId
export const PIER_CHOICES: readonly PierChoiceId[] = PIER_DECISION.choices
export const PIER_JUSTIFICATIONS: readonly PierJustificationId[] = PIER_DECISION.justifications

/** Any decision table, with its id types widened (for the registry and the record validator). */
export type AnyDecisionTable = ChallengeDecisionTable<string, string, string>

/** Every built decision, by challenge id. */
export const CHALLENGE_DECISIONS: Readonly<Record<string, AnyDecisionTable>> = {
  [SHIPYARD_DECISION.challengeId]: SHIPYARD_DECISION,
  [PIER_DECISION.challengeId]: PIER_DECISION,
}

export function decisionFor(challengeId: string): AnyDecisionTable | null {
  return Object.prototype.hasOwnProperty.call(CHALLENGE_DECISIONS, challengeId) ? CHALLENGE_DECISIONS[challengeId]! : null
}

export interface ChallengeGrade<O extends string = string> {
  outcome: O
  /** The plan is one the model accepts, and its reason fits it. */
  complete: boolean
}

/**
 * The shared grader: an accepted plan with one of its reasons completes; an
 * accepted plan with another reason is a right move with a wrong reason; any
 * other plan gets its own modelled outcome.
 */
export function gradeDecision<C extends string, J extends string, O extends string>(
  table: ChallengeDecisionTable<C, J, O>,
  choiceId: C,
  justificationId: J,
): ChallengeGrade<O> {
  const accepted = table.accepted[choiceId]
  if (accepted) {
    return accepted.reasons.includes(justificationId)
      ? { outcome: accepted.outcome, complete: true }
      : { outcome: table.wrongReasonOutcome, complete: false }
  }
  const rejected = table.rejected[choiceId]
  if (rejected === undefined) throw new Error(`No outcome for ${table.challengeId} plan ${choiceId}`)
  return { outcome: rejected, complete: false }
}

/** True when `outcome` is one an accepted plan shows (a completing outcome). */
export function isCompleteOutcome(table: AnyDecisionTable, outcome: string): boolean {
  return Object.values(table.accepted).some((a) => a?.outcome === outcome)
}

export type ShipyardGrade = ChallengeGrade<ShipyardOutcomeKind>
export type PierGrade = ChallengeGrade<PierOutcomeKind>

/** Grades a (plan, reason) pair against the shipyard's decision model. */
export function gradeShipyardChallenge(choiceId: ShipyardChoiceId, justificationId: ShipyardJustificationId): ShipyardGrade {
  return gradeDecision(SHIPYARD_DECISION, choiceId, justificationId)
}

/** Grades a (plan, reason) pair against the pier's decision model. */
export function gradePierChallenge(choiceId: PierChoiceId, justificationId: PierJustificationId): PierGrade {
  return gradeDecision(PIER_DECISION, choiceId, justificationId)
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

/**
 * The record a check saves (owner ruling, 24 Dec 2026: "keep the winning
 * plan"). Every check counts as an attempt. Completion latches, and once a
 * decision is done a check that does not complete keeps the saved
 * completing pair: the wrong outcome shows for that visit only, and a
 * reload shows the plan that completed it. A check that completes always
 * saves its own pair (the learner may switch to another accepted plan).
 * The record format is unchanged.
 */
export function nextChallengeRecord(
  table: AnyDecisionTable,
  record: TownChallengeRecord | null,
  choiceId: string,
  justificationId: string,
  now: number,
): TownChallengeRecord {
  const grade = gradeDecision(table, choiceId, justificationId)
  const attempts = (record?.attempts ?? 0) + 1
  const keepWinning = record?.completed === true && !grade.complete
  return {
    version: 1,
    challengeId: table.challengeId,
    completed: (record?.completed ?? false) || grade.complete,
    firstTryComplete: record?.firstTryComplete ?? (grade.complete && attempts === 1),
    choiceId: keepWinning ? record.choiceId : choiceId,
    justificationId: keepWinning ? record.justificationId : justificationId,
    attempts,
    updatedAt: now,
  }
}

/**
 * Strict validation, in the labframe-checkpoint style: anything malformed,
 * or for a challenge that does not exist, loads as no record, never as a
 * guess. Plan and reason must be ones that challenge offers. A completed
 * record needs at least one attempt, and if attempts is 1 its pair must be
 * one the model accepts — so a town can never show protection that was not
 * actually chosen and justified.
 */
export function validTownChallengeRecord(value: unknown, challengeId: string): TownChallengeRecord | null {
  const table = decisionFor(challengeId)
  if (!table) return null
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (r.version !== 1 || r.challengeId !== challengeId) return null
  if (typeof r.completed !== 'boolean' || typeof r.firstTryComplete !== 'boolean') return null
  const choiceId = r.choiceId
  const justificationId = r.justificationId
  if (!(choiceId === null || (typeof choiceId === 'string' && table.choices.includes(choiceId)))) return null
  if (!(justificationId === null || (typeof justificationId === 'string' && table.justifications.includes(justificationId)))) return null
  if (typeof r.attempts !== 'number' || !Number.isInteger(r.attempts) || r.attempts < 0) return null
  if (typeof r.updatedAt !== 'number' || !Number.isFinite(r.updatedAt)) return null
  // Completion latches once achieved (later re-checks may name other pairs),
  // but a one-attempt completion can only have been an accepted pair.
  if (r.completed && r.attempts < 1) return null
  if (
    r.completed &&
    r.attempts === 1 &&
    (choiceId === null || justificationId === null || !gradeDecision(table, choiceId, justificationId).complete)
  ) {
    return null
  }
  return {
    version: 1,
    challengeId,
    completed: r.completed,
    firstTryComplete: r.firstTryComplete,
    choiceId,
    justificationId,
    attempts: r.attempts,
    updatedAt: r.updatedAt,
  }
}
