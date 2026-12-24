// The town's lab and challenge completions, read from the records the labs
// and challenges themselves wrote: lab sessions (official completion derived
// from the saved checkpoint's evidence by the canonical C04 validator, so a
// new attempt after finishing keeps the tick) and town-challenge records. The town never writes
// either — it only reflects them, so a tick can never appear for work that
// was not actually recorded. Failures degrade to "not completed yet".
import { experimentDefFor } from '../../content/experimentDefs'
import { loadExperimentSession } from '../../data/experimentSessions'
import { isOfficiallyComplete } from '../../sim/completion'
import { db, type RustCoastDb } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { applicationTasks } from '../../content/tasks'
import { loadTownChallenge } from '../../data/townChallenges'

/** The three core labs linked from the town (Exp1, Exp3, Exp4). */
export const CORE_TOWN_LAB_IDS: readonly string[] = ['corrosion-exposure', 'fruit-juice-objective', 'poly-coat']

export interface TownExtras {
  completedChallenges: Set<string>
  completedLabs: Set<string>
}

/** Recorded completions for one learner scope (the explore town's by default). Never throws. */
export async function loadTownExtras(database: RustCoastDb = db, scope: string = EXPLORE_PROFILE_ID): Promise<TownExtras> {
  const completedChallenges = new Set<string>()
  const completedLabs = new Set<string>()
  for (const task of applicationTasks) {
    try {
      const challenge = await loadTownChallenge(scope, task.challengeId, database)
      if (challenge?.completed) completedChallenges.add(challenge.challengeId)
    } catch {
      // Not recorded yet; the town simply shows the challenge as open.
    }
  }
  await Promise.all(
    CORE_TOWN_LAB_IDS.map(async (id) => {
      const def = experimentDefFor(id)
      if (!def) return
      try {
        const { state } = await loadExperimentSession(scope, def, database)
        if (isOfficiallyComplete(def, state)) completedLabs.add(id)
      } catch {
        // An unreadable session counts as not completed, never as completed.
      }
    }),
  )
  return { completedChallenges, completedLabs }
}
