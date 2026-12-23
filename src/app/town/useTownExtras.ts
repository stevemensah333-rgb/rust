// The town's lab and challenge completions, read from the records the labs
// and challenges themselves wrote: lab sessions (official completion derived
// from the saved checkpoint's evidence by the canonical C04 validator, so a
// new attempt after finishing keeps the tick) and town-challenge records. The town never writes
// either — it only reflects them, so a tick can never appear for work that
// was not actually recorded. Failures degrade to "not completed yet".
import { useEffect, useState } from 'react'
import { experimentDefFor } from '../../content/experimentDefs'
import { loadExperimentSession } from '../../data/experimentSessions'
import { isOfficiallyComplete } from '../../sim/completion'
import { db, type RustCoastDb } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { loadTownChallenge } from '../../data/townChallenges'
import { SHIPYARD_ANODE_CHALLENGE_ID } from '../../town/challenge'

/** The three core labs linked from the town (Exp1, Exp3, Exp4). */
export const CORE_TOWN_LAB_IDS: readonly string[] = ['corrosion-exposure', 'fruit-juice-objective', 'poly-coat']

export interface TownExtras {
  completedChallenges: Set<string>
  completedLabs: Set<string>
}

const EMPTY_EXTRAS: TownExtras = { completedChallenges: new Set(), completedLabs: new Set() }

/** Recorded completions for one learner scope (the explore town's by default). Never throws. */
export async function loadTownExtras(database: RustCoastDb = db, scope: string = EXPLORE_PROFILE_ID): Promise<TownExtras> {
  const completedChallenges = new Set<string>()
  const completedLabs = new Set<string>()
  try {
    const challenge = await loadTownChallenge(scope, SHIPYARD_ANODE_CHALLENGE_ID, database)
    if (challenge?.completed) completedChallenges.add(challenge.challengeId)
  } catch {
    // Not recorded yet; the town simply shows the challenge as open.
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

/**
 * The extras while they load are empty sets, so lab and challenge links
 * render immediately and only their completion marks arrive late — the
 * same tolerance the town shows lab progress.
 */
export function useTownExtras(refreshKey?: unknown): TownExtras {
  const [extras, setExtras] = useState<TownExtras>(EMPTY_EXTRAS)
  useEffect(() => {
    let live = true
    void loadTownExtras().then((next) => {
      if (live) setExtras(next)
    })
    return () => {
      live = false
    }
  }, [refreshKey])
  return extras
}
