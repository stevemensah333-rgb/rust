import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { db } from '../../data/db'
import { saveExperimentSession } from '../../data/experimentSessions'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { experimentReducer } from '../../sim/experiment'
import { completeOfficially } from '../../test/completionKit'
import { loadTownExtras } from './useTownExtras'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const exp1 = experimentDefFor('corrosion-exposure')!

describe('loadTownExtras lab ticks (C04 canonical completion)', () => {
  it('does not tick a lab after one liquid and the explanation', async () => {
    const partial = completeOfficially(exp1, { only: ['water'] })
    expect(partial.phase).toBe('observe')
    await saveExperimentSession(EXPLORE_PROFILE_ID, partial)
    expect((await loadTownExtras()).completedLabs.has('corrosion-exposure')).toBe(false)
  })

  it('ticks a lab once every required condition has evidence, and keeps it through a new attempt', async () => {
    const done = completeOfficially(exp1)
    expect(done.phase).toBe('complete')
    const again = experimentReducer(done, { type: 'retry' }, exp1)
    expect(again.phase).toBe('setup')
    await saveExperimentSession(EXPLORE_PROFILE_ID, again)
    expect((await loadTownExtras()).completedLabs.has('corrosion-exposure')).toBe(true)
  })

  it('does not tick another learner profile’s completion', async () => {
    await saveExperimentSession('class-learner', completeOfficially(exp1))
    expect((await loadTownExtras()).completedLabs.has('corrosion-exposure')).toBe(false)
  })
})
