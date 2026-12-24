// V3.2 Task 7: the pier decision shares the shipyard's grader and record
// validator. Several plans are defensible, each with its own reason; the
// distractor never completes. The shipyard's own tests (challenge.test.ts)
// are unchanged.
import { describe, expect, it } from 'vitest'
import { PIER_DECISION, SHIPYARD_DECISION } from '../content/challenges'
import {
  PIER_CHOICES,
  PIER_JUSTIFICATIONS,
  PIER_PROTECTION_CHALLENGE_ID,
  SHIPYARD_ANODE_CHALLENGE_ID,
  decisionFor,
  gradeDecision,
  gradePierChallenge,
  gradeShipyardChallenge,
  isCompleteOutcome,
  validTownChallengeRecord,
  type PierChoiceId,
  type PierJustificationId,
} from './challenge'

const pairs = PIER_CHOICES.flatMap((c) => PIER_JUSTIFICATIONS.map((j) => [c, j] as [PierChoiceId, PierJustificationId]))

describe('gradePierChallenge', () => {
  it('completes exactly the defensible plan-and-reason pairs, each with its own outcome', () => {
    const complete = pairs.filter(([c, j]) => gradePierChallenge(c, j).complete).map(([c, j]) => `${c}/${j}`)
    expect(complete.sort()).toEqual(
      ['galvanise/keeps-water-off', 'galvanise/zinc-corrodes-instead', 'paint-coat/keeps-water-off', 'zinc-anodes/zinc-corrodes-instead'].sort(),
    )
    expect(gradePierChallenge('paint-coat', 'keeps-water-off')).toEqual({ outcome: 'paint-coat', complete: true })
    expect(gradePierChallenge('galvanise', 'keeps-water-off')).toEqual({ outcome: 'galvanise', complete: true })
    expect(gradePierChallenge('galvanise', 'zinc-corrodes-instead')).toEqual({ outcome: 'galvanise', complete: true })
    expect(gradePierChallenge('zinc-anodes', 'zinc-corrodes-instead')).toEqual({ outcome: 'zinc-anodes', complete: true })
  })

  it('a defensible plan with a reason that does not fit it is a right move with a wrong reason', () => {
    expect(gradePierChallenge('paint-coat', 'zinc-corrodes-instead')).toEqual({ outcome: 'right-move-wrong-reason', complete: false })
    expect(gradePierChallenge('zinc-anodes', 'keeps-water-off')).toEqual({ outcome: 'right-move-wrong-reason', complete: false })
    for (const c of ['paint-coat', 'galvanise', 'zinc-anodes'] as const) {
      expect(gradePierChallenge(c, 'harder-surface')).toEqual({ outcome: 'right-move-wrong-reason', complete: false })
    }
  })

  it('the seawater distractor never completes, whatever the reason', () => {
    for (const j of PIER_JUSTIFICATIONS) expect(gradePierChallenge('seawater-rinse', j)).toEqual({ outcome: 'seawater-rinse', complete: false })
  })
})

describe('one shared grader', () => {
  it('grades the shipyard through the same code, pair for pair', () => {
    for (const c of SHIPYARD_DECISION.choices) {
      for (const j of SHIPYARD_DECISION.justifications) {
        expect(gradeDecision(SHIPYARD_DECISION, c, j)).toEqual(gradeShipyardChallenge(c, j))
      }
    }
    for (const [c, j] of pairs) expect(gradeDecision(PIER_DECISION, c, j)).toEqual(gradePierChallenge(c, j))
  })

  it('finds each decision by its id, and nothing else', () => {
    expect(decisionFor(SHIPYARD_ANODE_CHALLENGE_ID)).toBe(SHIPYARD_DECISION)
    expect(decisionFor(PIER_PROTECTION_CHALLENGE_ID)).toBe(PIER_DECISION)
    expect(decisionFor('nope')).toBeNull()
    expect(decisionFor('toString')).toBeNull()
  })

  it('knows which outcomes complete a decision', () => {
    expect(isCompleteOutcome(SHIPYARD_DECISION, 'complete')).toBe(true)
    expect(isCompleteOutcome(SHIPYARD_DECISION, 'right-move-wrong-reason')).toBe(false)
    for (const o of ['paint-coat', 'galvanise', 'zinc-anodes']) expect(isCompleteOutcome(PIER_DECISION, o)).toBe(true)
    for (const o of ['right-move-wrong-reason', 'seawater-rinse']) expect(isCompleteOutcome(PIER_DECISION, o)).toBe(false)
  })
})

describe('validTownChallengeRecord for the pier', () => {
  const good = {
    version: 1,
    challengeId: PIER_PROTECTION_CHALLENGE_ID,
    completed: false,
    firstTryComplete: false,
    choiceId: 'seawater-rinse',
    justificationId: 'harder-surface',
    attempts: 1,
    updatedAt: 5,
  }

  it('accepts a well-formed incomplete record and a one-attempt completion with any accepted pair', () => {
    expect(validTownChallengeRecord(good, PIER_PROTECTION_CHALLENGE_ID)).toEqual(good)
    for (const [c, j] of pairs.filter(([c, j]) => gradePierChallenge(c, j).complete)) {
      const done = { ...good, completed: true, firstTryComplete: true, choiceId: c, justificationId: j }
      expect(validTownChallengeRecord(done, PIER_PROTECTION_CHALLENGE_ID)?.completed).toBe(true)
    }
  })

  it('rejects a one-attempt completion with a pair the model does not accept', () => {
    expect(validTownChallengeRecord({ ...good, completed: true }, PIER_PROTECTION_CHALLENGE_ID)).toBeNull()
    expect(
      validTownChallengeRecord({ ...good, completed: true, choiceId: 'paint-coat', justificationId: 'zinc-corrodes-instead' }, PIER_PROTECTION_CHALLENGE_ID),
    ).toBeNull()
    expect(validTownChallengeRecord({ ...good, completed: true, choiceId: null, justificationId: null }, PIER_PROTECTION_CHALLENGE_ID)).toBeNull()
  })

  it('keeps each decision’s ids to itself', () => {
    // Shipyard ids are not pier ids, and the reverse.
    expect(validTownChallengeRecord({ ...good, choiceId: 'zinc-anode' }, PIER_PROTECTION_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, justificationId: 'zinc-more-reactive' }, PIER_PROTECTION_CHALLENGE_ID)).toBeNull()
    const shipyard = { ...good, challengeId: SHIPYARD_ANODE_CHALLENGE_ID }
    expect(validTownChallengeRecord(shipyard, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    // A record never validates as another challenge, or as one that does not exist.
    expect(validTownChallengeRecord(good, SHIPYARD_ANODE_CHALLENGE_ID)).toBeNull()
    expect(validTownChallengeRecord({ ...good, challengeId: 'nope' }, 'nope')).toBeNull()
  })

  it('a completion latched over later attempts still validates', () => {
    const latched = { ...good, completed: true, attempts: 3 }
    expect(validTownChallengeRecord(latched, PIER_PROTECTION_CHALLENGE_ID)?.completed).toBe(true)
  })
})
