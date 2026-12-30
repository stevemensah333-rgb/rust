// Visual town restoration (V3.2 Task 8, G06): what the town draws at four
// places, worked out from canonical evidence every time and never stored.
// Pure TypeScript, no React or DOM. The town only reads this; it never
// writes evidence.
//
// - The pier: rusty, or the protection the learner chose for the ship in the
//   Experiment 1 game (painted, zinc blocks or impressed current). A pier
//   decision saved before v3 is drawn when there is no game plan.
// - The shipyard: its zinc blocks on the hull only when the done shipyard
//   decision chose the anode.
// - The materials workshop: a sample display once Experiment 2 is officially
//   complete.
// - The market: a coating demo stall once Experiment 4 is officially complete.
//
// Since the owner's "keep the winning plan" ruling (24 Dec 2026), a done
// decision keeps its completing pair when it is checked again with a pair
// that does not fit (nextChallengeRecord, src/town/challenge.ts), so the
// saved pair is the winning plan. Records saved before the ruling can hold
// a later wrong pair with "completed" latched. For those the town draws the
// saved pair only if it still grades as complete, else the decision's only
// accepted plan (the shipyard), else no plan (`pierPlanUnknown`). It never
// draws a wrong plan.
import { experimentDefFor } from '../content/experimentDefs'
import type { PierChoiceId } from '../content/challenges'
import type { FixId } from '../content/exp1Voyage'
import type { ApplicationTaskId } from '../content/tasks'
import { isOfficiallyComplete } from '../sim/completion'
import type { TaskEvidenceInput } from '../tasks/projection'
import { decisionFor, gradeDecision, type TownChallengeRecord } from './challenge'
import type { PierLook, TownVisualState } from './townLook'

export { DEFAULT_TOWN_VISUAL, townVisualKey, type PierLook, type TownVisualState } from './townLook'

const PIER: ApplicationTaskId = 'pier-protection'
const SHIPYARD: ApplicationTaskId = 'shipyard-anode'

/** Each accepted pier plan's look. */
const PIER_LOOK: Readonly<Record<PierChoiceId, PierLook>> = {
  'paint-coat': 'painted',
  galvanise: 'galvanised',
  'zinc-anodes': 'anode',
  // Never reached: an unaccepted plan never completes, so completingPlan
  // never returns it. Listed only so the table covers every plan.
  'seawater-rinse': 'corroded',
}

/** The look for the protection chosen in the Experiment 1 game: the harbour uses the same idea on its pier. */
const HULL_LOOK: Readonly<Record<FixId, PierLook>> = { paint: 'painted', zinc: 'anode', current: 'powered' }

/**
 * The plan that completed a decision, or null when it is not done or the
 * plan cannot be known (see the file comment).
 */
export function completingPlan(challengeId: ApplicationTaskId, record: TownChallengeRecord | null | undefined): string | null {
  const table = decisionFor(challengeId)
  if (!table || !record?.completed) return null
  if (record.choiceId !== null && record.justificationId !== null && gradeDecision(table, record.choiceId, record.justificationId).complete) {
    return record.choiceId
  }
  const accepted = Object.keys(table.accepted)
  return accepted.length === 1 ? accepted[0]! : null
}

function labComplete(evidence: Pick<TaskEvidenceInput, 'labSessions'>, id: 'mr-copper-miss-sulfate' | 'poly-coat'): boolean {
  const def = experimentDefFor(id)
  const state = evidence.labSessions[id]
  return def !== undefined && state !== undefined && isOfficiallyComplete(def, state)
}

/** The town's look for one learner, from that learner's evidence only. */
export function townVisualState(evidence: Pick<TaskEvidenceInput, 'labSessions' | 'applications' | 'hullPlan'>): TownVisualState {
  const pierRecord = evidence.applications[PIER]
  const pierPlan = completingPlan(PIER, pierRecord)
  const shipyardPlan = completingPlan(SHIPYARD, evidence.applications[SHIPYARD])
  return {
    pier: evidence.hullPlan ? HULL_LOOK[evidence.hullPlan] : pierPlan === null ? 'corroded' : (PIER_LOOK[pierPlan as PierChoiceId] ?? 'corroded'),
    pierPlanUnknown: !evidence.hullPlan && pierRecord?.completed === true && pierPlan === null,
    shipyardAnode: shipyardPlan === 'zinc-anode',
    workshopSamples: labComplete(evidence, 'mr-copper-miss-sulfate'),
    marketCoatingStall: labComplete(evidence, 'poly-coat'),
  }
}
