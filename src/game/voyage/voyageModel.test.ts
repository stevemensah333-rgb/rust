import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { crew, fixes, threats } from '../../content/exp1Voyage'
import { evaluateCompletion } from '../../sim/completion'
import { experimentReducer, initialExperimentState } from '../../sim/experiment'
import { STEEL_WOOL_MEDIA } from '../../ui/labframe/steelWoolView'
import { commitEvidence } from './VoyageGame'
import { betterOf, hullOf, isRightThreat, newVoyage, pointsOf, starsOf, validVoyageRecord, type VoyageState } from './voyageModel'

const def = experimentDefFor('corrosion-exposure')!
const looks = def.looks!.map((l) => l.id)
const done = (over: Partial<VoyageState> = {}): VoyageState => ({
  ...newVoyage(),
  step: 'dock',
  met: crew.map((c) => c.id),
  poured: [true, true, true, true],
  predicted: 3,
  look: 2,
  reached: 2,
  notes: { initial: ['', '', '', ''], 'five-minutes': ['No change I can see', '', '', ''] },
  spotted: true,
  question: 8,
  firstTry: Array(8).fill(true),
  threatNamed: true,
  fix: 'zinc',
  ...over,
})

describe('voyage rewards', () => {
  it('pays for thinking, not for tapping', () => {
    expect(pointsOf({ ...newVoyage(), met: crew.map((c) => c.id), poured: [true, true, true, true], predicted: 3 })).toBe(0)
    expect(pointsOf(done())).toBe(550)
    expect(starsOf(done()).count).toBe(3)
  })
  it('lets more than one protection earn every star, and first tries matter', () => {
    expect(fixes.filter((f) => starsOf(done({ fix: f.id })).count === 3).map((f) => f.id)).toEqual(['paint', 'zinc'])
    const late = done({ threatTries: 1, spotTries: 1, predicted: 0, firstTry: Array(8).fill(false), mistakes: 10 })
    expect(pointsOf(late)).toBe(150)
    expect(starsOf(late).count).toBe(2)
    expect(hullOf(late)).toBe(48)
    expect(hullOf(done({ mistakes: 999 }))).toBe(40)
    expect(betterOf({ points: 550, stars: 3 }, late)).toEqual({ points: 550, stars: 3 })
  })
  it('has exactly one right threat', () => {
    expect(threats.filter((t) => isRightThreat(t.id)).length).toBe(1)
  })
  it('trusts only records it could have written', () => {
    const ok = { version: 1, current: done(), best: { points: 550, stars: 3 } }
    expect(validVoyageRecord(JSON.parse(JSON.stringify(ok)), looks, 8)).toEqual(ok)
    expect(validVoyageRecord({ ...ok, current: done({ spotted: false }) }, looks, 8)).toBeNull()
    expect(validVoyageRecord({ ...ok, best: { points: 9999, stars: 3 } }, looks, 8)).toBeNull()
    expect(validVoyageRecord({ ...ok, version: 2 }, looks, 8)).toBeNull()
    expect(validVoyageRecord(null, looks, 8)).toBeNull()
  })
})

describe('voyage evidence', () => {
  it('records four ordinary trials, and completion still needs the explanation', () => {
    const s = commitEvidence(def, initialExperimentState(def), done())!
    expect(s.phase).toBe('explain')
    expect(evaluateCompletion(def, s).missing).toEqual([])
    expect(evaluateCompletion(def, s).complete).toBe(false)
    let e = s
    for (const q of def.explanation) e = experimentReducer(e, { type: 'answerExplain', answer: [q.kind === 'single' ? q.correctChoiceId : ''] }, def)
    if (e.phase === 'observe') e = experimentReducer(e, { type: 'next' }, def)
    expect(evaluateCompletion(def, e).complete).toBe(true)
    // Sailing again keeps the finished lab finished.
    expect(evaluateCompletion(def, commitEvidence(def, e, done())!).complete).toBe(true)
  })
  it('picks up a trial left half done in the simple version', () => {
    let s = initialExperimentState(def)
    s = experimentReducer(s, { type: 'setVariable', id: 'medium', value: STEEL_WOOL_MEDIA[0]! }, def)
    s = experimentReducer(s, { type: 'next' }, def)
    expect(s.phase).toBe('predict')
    expect(evaluateCompletion(def, commitEvidence(def, s, done())!).missing).toEqual([])
  })
})
