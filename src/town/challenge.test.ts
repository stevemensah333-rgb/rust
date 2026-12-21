import { describe, expect, it } from 'vitest'
import {
  SHIPYARD_ANODE_CHALLENGE_ID,
  gradeShipyardChallenge,
  validTownChallengeRecord,
  type ShipyardChoiceId,
  type ShipyardJustificationId,
} from './challenge'

const choices: ShipyardChoiceId[] = ['zinc-anode', 'paint-over-rust', 'copper-plate']
const justifications: ShipyardJustificationId[] = ['zinc-more-reactive', 'zinc-stronger', 'seals-out-water']

describe('gradeShipyardChallenge', () => {
  it('only the zinc block with the reactive-zinc reason completes', () => {
    expect(gradeShipyardChallenge('zinc-anode', 'zinc-more-reactive')).toEqual({ outcome: 'complete', complete: true })
    for (const c of choices) {
      for (const j of justifications) {
        if (c === 'zinc-anode' && j === 'zinc-more-reactive') continue
        expect(gradeShipyardChallenge(c, j).complete).toBe(false)
      }
    }
  })
  it('the zinc block with a wrong reason is a right move with a wrong reason', () => {
    expect(gradeShipyardChallenge('zinc-anode', 'zinc-stronger').outcome).toBe('right-move-wrong-reason')
    expect(gradeShipyardChallenge('zinc-anode', 'seals-out-water').outcome).toBe('right-move-wrong-reason')
  })
  it('painting over rust and adding copper both model the steel still corroding', () => {
    expect(gradeShipyardChallenge('paint-over-rust', 'zinc-more-reactive').outcome).toBe('paint-over-rust')
    expect(gradeShipyardChallenge('copper-plate', 'seals-out-water').outcome).toBe('copper-plate')
  })
})

describe('validTownChallengeRecord', () => {
  const good = {
    version: 1,
    challengeId: SHIPYARD_ANODE_CHALLENGE_ID,
    completed: false,
    firstTryComplete: false,
    choiceId: 'paint-over-rust',
    justificationId: 'seals-out-water',
    attempts: 2,
    updatedAt: 123,
  }

  it('accepts a well-formed incomplete and a completed record', () => {
    expect(validTownChallengeRecord(good, SHIPYARD_ANODE_CHALLENGE_ID)).toEqual(good)
    const done = { ...good, completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 3 }
    expect(validTownChallengeRecord(done, SHIPYARD_ANODE_CHALLENGE_ID)?.completed).toBe(true)
  })
  it('rejects other challenges, malformed shapes and unknown ids', () => {
    expect(validTownChallengeRecord(good, 'another')).toBeNull()
    expect(validTownChallengeRecord(null, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord('x', SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, version: 2 }, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, choiceId: 'paint' }, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, attempts: 1.5 }, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, attempts: -1 }, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
  it('a one-attempt completion must name the correct pair (no protection without the justification)', () => {
    const fake = { ...good, completed: true, attempts: 1, choiceId: 'paint-over-rust', justificationId: 'seals-out-water' }
    expect(validTownChallengeRecord(fake, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, completed: true, attempts: 0 }, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
  })
  it('completion latched over later attempts still validates', () => {
    const latched = { ...good, completed: true, attempts: 4, choiceId: 'copper-plate', justificationId: 'zinc-stronger' }
    expect(validTownChallengeRecord(latched, SHIPYARD_ANODE_CHALLENGE_ID)?.completed).toBe(true)
  })
})
