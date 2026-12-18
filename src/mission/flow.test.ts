import { describe, expect, it } from 'vitest'
import { missions } from '../content/missions'
import { quiz } from '../content/quiz'
import type { MetalId } from '../content/types'
import { simulateSteel } from '../sim'
import {
  type FixSelection,
  type MissionAction,
  type MissionState,
  computeStars,
  evaluateFix,
  fixCost,
  fixScenario,
  gradePrediction,
  initialState,
  missionReducer,
} from './flow'

const mission = missions.find((m) => m.id === 'shipyard')
if (!mission) throw new Error('shipyard mission missing')

/** The flow still supports a paint option for other missions; the shipyard itself offers none. */
const paintMission = {
  ...mission,
  fix: {
    ...mission.fix,
    options: [...mission.fix.options, { id: 'paint', kind: 'paint' as const, cost: 30, scratch: { widthMm: 1, areaFraction: 0.001 } }],
  },
}

const run = (s: MissionState, ...actions: MissionAction[]) =>
  actions.reduce((acc, a) => missionReducer(acc, a, mission), s)

const good: FixSelection = { anodes: { metal: 'Al', count: 3 }, paint: false }
const bad: FixSelection = { anodes: null, paint: false }
const answerAll = (s: MissionState) =>
  mission.explainQuestionIds.reduce((acc, id) => {
    const q = quiz.find((x) => x.id === id)
    if (!q) throw new Error(id)
    return run(acc, { type: 'answer', choiceId: q.correctChoiceId })
  }, s)

const toObserve = (s: MissionState) =>
  run(s, { type: 'next' }, { type: 'next' }, { type: 'setPair', pair: ['Fe', 'Cu'] }, { type: 'next' },
    { type: 'predict', metal: 'Fe' }, { type: 'next' }, { type: 'next' })

describe('gradePrediction', () => {
  it.each([
    [['Fe', 'Cu'], 'Fe', 'right'],
    [['Fe', 'Cu'], 'Cu', 'wrong'],
    [['Zn', 'Fe'], 'Zn', 'right'],
    [['Sn', 'Cu'], 'Sn', 'ungraded'],
    [['Pb', 'Cu'], 'Cu', 'ungraded'],
    [['Fe', 'Fe'], 'Fe', 'ungraded'],
  ])('gradePrediction(%j, %s) → %s', (pair, answer, grade) => {
    expect(gradePrediction(pair as [MetalId, MetalId], answer as MetalId)).toBe(grade)
  })
})

describe('mission flow', () => {
  it('walks the full journey brief → … → payoff with a surviving fix', () => {
    let s = initialState(mission, false)
    expect(s.step).toBe('brief')
    const steps = [s.step]
    const go = (...a: MissionAction[]) => { s = run(s, ...a); steps.push(s.step) }
    go({ type: 'next' })
    go({ type: 'next' })
    go({ type: 'setPair', pair: ['Fe', 'Cu'] })
    go({ type: 'next' })
    go({ type: 'predict', metal: 'Fe' })
    go({ type: 'next' })
    go({ type: 'setDial', years: 10 })
    go({ type: 'next' })
    go({ type: 'openDive' })
    go({ type: 'closeDive' })
    go({ type: 'next' })
    s = answerAll(s)
    steps.push(s.step)
    go({ type: 'setFix', fix: good })
    go({ type: 'runFix' })
    expect(s.outcome?.survives).toBe(true)
    go({ type: 'next' })
    expect(steps).toEqual([
      'brief', 'tutorial', 'setup', 'setup', 'predict', 'predict', 'run', 'run', 'observe', 'dive', 'observe',
      'explain', 'fix', 'fix', 'outcome', 'payoff',
    ])
  })

  it('skips the tutorial when it is already done', () => {
    expect(run(initialState(mission, true), { type: 'next' }).step).toBe('setup')
    const s = run(initialState(mission, false), { type: 'next' })
    expect(s.step).toBe('tutorial')
    expect(run(s, { type: 'skipTutorial' })).toMatchObject({ step: 'setup', tutorialDone: true })
    expect(run(s, { type: 'next' })).toMatchObject({ step: 'setup', tutorialDone: true })
  })

  it('will not leave setup until steel and copper are on the bench', () => {
    let s = run(initialState(mission, true), { type: 'next' })
    expect(run(s, { type: 'next' }).step).toBe('setup')
    s = run(s, { type: 'setPair', pair: ['Zn', 'Cu'] })
    expect(run(s, { type: 'next' }).step).toBe('setup')
    s = run(s, { type: 'setPair', pair: ['Cu', 'Fe'] })
    expect(run(s, { type: 'next' }).step).toBe('predict')
  })

  it('does not throw on invalid actions and leaves the state unchanged', () => {
    const s = initialState(mission, false)
    for (const a of [{ type: 'runFix' }, { type: 'openDive' }, { type: 'retry' }, { type: 'answer', choiceId: 'x' }] as MissionAction[]) {
      expect(missionReducer(s, a, mission)).toBe(s)
    }
    expect(run(toObserve(initialState(mission, true)), { type: 'next' }).step).toBe('explain')
  })

  it('a wrong explanation shows the hint, keeps the student there, and costs the first-try star', () => {
    let s = run(toObserve(initialState(mission, true)), { type: 'next' })
    expect(s.step).toBe('explain')
    s = run(s, { type: 'answer', choiceId: 'strong' })
    expect(s).toMatchObject({ step: 'explain', explainIndex: 0, explainFirstTry: [false, true] })
    expect(s.hint).toBe(quiz.find((q) => q.id === 'shipyard-why-steel')?.hint)
    s = run(s, { type: 'answer', choiceId: 'active' })
    expect(s).toMatchObject({ step: 'explain', explainIndex: 1, hint: null })
    s = run(s, { type: 'answer', choiceId: 'wire' })
    expect(s.step).toBe('fix')
    expect(s.explainFirstTry).toEqual([false, true])
  })

  it('a failed fix goes back to the bench (spec §4), and retry returns to the fix', () => {
    let s = answerAll(run(toObserve(initialState(mission, true)), { type: 'next' }))
    s = run(s, { type: 'setFix', fix: bad }, { type: 'runFix' })
    expect(s.outcome?.survives).toBe(false)
    expect(run(s, { type: 'retry' })).toMatchObject({ step: 'fix', outcome: null })
    expect(run(s, { type: 'next' }).step).toBe('setup')
  })

  it('stars: solved +1, within budget +1, first-try explanation +1', () => {
    const t = { survives: true, withinBudget: true, explainedFirstTry: true }
    expect(computeStars(t)).toBe(3)
    expect(computeStars({ ...t, withinBudget: false })).toBe(2)
    expect(computeStars({ ...t, explainedFirstTry: false })).toBe(2)
    expect(computeStars({ ...t, withinBudget: false, explainedFirstTry: false })).toBe(1)
    expect(computeStars({ ...t, survives: false })).toBe(0)
    expect(computeStars({ survives: false, withinBudget: false, explainedFirstTry: false })).toBe(0)
  })

  it('evaluateFix matches simulateSteel at the design life, and reports when it failed', () => {
    const f = mission.fix
    const o = evaluateFix(mission, bad)
    const direct = simulateSteel(
      { environment: { kind: f.environment.kind, temperatureC: f.environment.temperatureC.value }, coating: { kind: 'none' },
        protection: { kind: 'none' }, steelAreaM2: f.steelAreaM2, galvanicPartner: f.galvanicPartner },
      f.designLifeYears,
    ).lossUm
    expect(o.lossUm).toBeCloseTo(direct, 9)
    expect(o.survives).toBe(false)
    expect(o.cost).toBe(0)
    expect(o.withinBudget).toBe(true)
    expect(o.level).toBe(1)
    expect(o.failedAtYears).not.toBeNull()
    const at = o.failedAtYears as number
    expect(at).toBeGreaterThan(0)
    expect(at).toBeLessThanOrEqual(f.designLifeYears)
    const sc = { environment: { kind: f.environment.kind, temperatureC: f.environment.temperatureC.value }, coating: { kind: 'none' as const },
      protection: { kind: 'none' as const }, steelAreaM2: f.steelAreaM2, galvanicPartner: f.galvanicPartner }
    expect(simulateSteel(sc, at).lossUm).toBeGreaterThanOrEqual(f.allowanceUm.value)
    expect(simulateSteel(sc, at - 0.011).lossUm).toBeLessThan(f.allowanceUm.value)

    const ok = evaluateFix(mission, good)
    expect(ok).toMatchObject({ survives: true, failedAtYears: null, anodesRanOutAtYears: null, cost: 120, withinBudget: false })
    expect(evaluateFix(paintMission, { anodes: { metal: 'Mg', count: 2 }, paint: true })).toMatchObject({ cost: 130 })
    expect(evaluateFix(mission, { anodes: { metal: 'Al', count: 2 }, paint: false }).cost).toBe(80)
  })

  it('anodes that run out before the design life fail the fix, and say when they ran out', () => {
    const one = evaluateFix(mission, { anodes: { metal: 'Al', count: 1 }, paint: false })
    expect(one.survives).toBe(false)
    expect(one.anodesRanOutAtYears).not.toBeNull()
    expect(one.anodesRanOutAtYears as number).toBeGreaterThan(0)
    expect(one.anodesRanOutAtYears as number).toBeLessThan(mission.fix.designLifeYears)
    expect(evaluateFix(mission, bad).anodesRanOutAtYears).toBeNull()
  })

  it('an anode count above the option maximum is capped, in cost and in protection', () => {
    const max = evaluateFix(mission, { anodes: { metal: 'Al', count: 4 }, paint: false })
    const huge = evaluateFix(mission, { anodes: { metal: 'Al', count: 99 }, paint: false })
    expect(huge.cost).toBe(max.cost)
    expect(huge.lossUm).toBeCloseTo(max.lossUm, 9)
  })

  it('reset keeps the tutorial flag and the prediction record', () => {
    let s = toObserve(initialState(mission, false))
    s = run(s, { type: 'skipTutorial' })
    expect(s.predictions).toEqual([{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }])
    const r = run(s, { type: 'reset' })
    expect(r.step).toBe('setup')
    expect(r.tutorialDone).toBe(true)
    expect(r.predictions).toEqual(s.predictions)
    expect(r.pair).toBeNull()
    expect(r.prediction).toBeNull()
  })

  it('reflection can be written at any step, and a reset keeps it with the prediction record', () => {
    let s = run(initialState(mission, true), { type: 'setReflection', text: 'Early note.' })
    expect(s.reflection).toBe('Early note.')
    s = toObserve(s)
    s = run(s, { type: 'setReflection', text: 'Zinc went first, just as I said.' })
    const r = run(s, { type: 'reset' })
    expect(r.reflection).toBe('Zinc went first, just as I said.')
    expect(r.predictions).toEqual(s.predictions)
    expect(run(r, { type: 'setReflection', text: '' }).reflection).toBe('')
  })

  it('records each graded prediction once, never ungraded ones', () => {
    let s = run(initialState(mission, true), { type: 'next' }, { type: 'setPair', pair: ['Sn', 'Cu'] }, { type: 'predict', metal: 'Sn' })
    expect(s.predictionGrade).toBe('ungraded')
    expect(s.predictions).toEqual([])
    s = run(s, { type: 'setPair', pair: ['Fe', 'Cu'] }, { type: 'predict', metal: 'Cu' }, { type: 'predict', metal: 'Fe' })
    expect(s.predictions).toEqual([{ questionId: 'shipyard-anode', correct: false, answer: 'Cu' }])
  })

  it('after a failed fix, a second pass skips the explanations and keeps the first-try star', () => {
    let s = answerAll(run(toObserve(initialState(mission, true)), { type: 'next' }))
    s = run(s, { type: 'setFix', fix: bad }, { type: 'runFix' }, { type: 'next' })
    expect(s.step).toBe('setup')
    s = run(s, { type: 'next' }, { type: 'next' }, { type: 'next' })
    expect(s.step).toBe('observe')
    s = run(s, { type: 'next' })
    expect(s.step).toBe('fix')
    expect(s.explainFirstTry).toEqual([true, true])
    expect(run(s, { type: 'answer', choiceId: 'x' })).toBe(s)
  })

  it('a NaN or fractional anode count is treated as a whole number, never NaN', () => {
    const nan = evaluateFix(mission, { anodes: { metal: 'Al', count: Number.NaN }, paint: false })
    expect(nan.cost).toBe(0)
    expect(nan.lossUm).toBeCloseTo(evaluateFix(mission, bad).lossUm, 9)
    expect(evaluateFix(mission, { anodes: { metal: 'Al', count: -3 }, paint: false }).cost).toBe(0)
    const frac = evaluateFix(mission, { anodes: { metal: 'Al', count: 2.7 }, paint: false })
    const two = evaluateFix(mission, { anodes: { metal: 'Al', count: 2 }, paint: false })
    expect(frac.cost).toBe(80)
    expect(frac.lossUm).toBeCloseTo(two.lossUm, 9)
  })

  it('reset cannot win back a lost first-try star', () => {
    let s = run(toObserve(initialState(mission, true)), { type: 'next' })
    s = run(s, { type: 'answer', choiceId: 'strong' })
    // Mid-explain reset: the wrong answer is remembered.
    let r = run(s, { type: 'reset' })
    expect(r.explainFirstTry).toEqual([false, true])
    r = run(toObserve({ ...r, step: 'setup', tutorialDone: true }), { type: 'next' })
    expect(r.step).toBe('explain')
    expect(r.explainFirstTry[0]).toBe(false)
    // Finish, then reset: still lost, and the explanations are not asked again.
    s = answerAll(s)
    expect(s.step).toBe('fix')
    const done = run(s, { type: 'reset' })
    expect(done.explainFirstTry).toEqual([false, true])
    const back = run(toObserve({ ...done, step: 'setup' }), { type: 'next' })
    expect(back.step).toBe('fix')
    expect(back.explainFirstTry[0]).toBe(false)
  })

  it('clamps the dial to 0..50 and treats NaN as 0', () => {
    const s = run(toObserve(initialState(mission, true)))
    expect(run(s, { type: 'setDial', years: 99 }).dialYears).toBe(50)
    expect(run(s, { type: 'setDial', years: -4 }).dialYears).toBe(0)
    expect(run(s, { type: 'setDial', years: Number.NaN }).dialYears).toBe(0)
  })
})

describe('restart', () => {
  it('goes back to the brief with nothing kept but the tutorial flag', () => {
    const s = toObserve(initialState(mission, true))
    expect(missionReducer(s, { type: 'restart' }, mission)).toEqual(initialState(mission, true))
  })
})

describe('look again', () => {
  const toExplain = (s: MissionState) => run(s, { type: 'next' })
  const wrong = (s: MissionState) => run(s, { type: 'answer', choiceId: 'strong' })

  it('goes from explain back to observe, and Next returns to the same question', () => {
    let s = toExplain(toObserve(initialState(mission, true)))
    expect(s.step).toBe('explain')
    s = run(s, { type: 'answer', choiceId: 'active' }) // question 1 right, now on question 2
    expect(s.explainIndex).toBe(1)
    s = run(wrong(s), { type: 'lookAgain' })
    expect(s.step).toBe('observe')
    expect(s.hint).toBeNull()
    expect(s.explainDone).toBe(false)
    s = run(s, { type: 'next' })
    expect(s).toMatchObject({ step: 'explain', explainIndex: 1 })
  })

  it('keeps first-try semantics: a wrong answer still counts, looking again does not reset it', () => {
    let s = toExplain(toObserve(initialState(mission, true)))
    s = run(wrong(s), { type: 'lookAgain' }, { type: 'next' })
    expect(s.explainFirstTry).toEqual([false, true])
  })

  it('only works on the explain step', () => {
    const observe = toObserve(initialState(mission, true))
    expect(missionReducer(observe, { type: 'lookAgain' }, mission)).toBe(observe)
  })
})

describe('fixScenario and fixCost', () => {
  const f = mission.fix
  it('builds a generic steel scenario, with the partner, scratch and anodes only when chosen', () => {
    const none = fixScenario(mission, { anodes: null, paint: false })
    expect(none).toMatchObject({ coating: { kind: 'none' }, protection: { kind: 'none' }, steelAreaM2: f.steelAreaM2, galvanicPartner: f.galvanicPartner })
    const full = fixScenario(paintMission, { anodes: { metal: 'Zn', count: 2 }, paint: true })
    expect(full.coating).toEqual({ kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } })
    const zinc = f.options.find((o) => o.kind === 'anodes' && o.metal === 'Zn')
    expect(full.protection).toEqual({ kind: 'sacrificial', metal: 'Zn', count: 2, massKg: zinc?.kind === 'anodes' ? zinc.massKg : NaN })
    expect(fixScenario(mission, { anodes: { metal: 'Zn', count: 0 }, paint: false }).protection).toEqual({ kind: 'none' })
  })
  it('omits the optional galvanic partner when a scenario does not use one', () => {
    const withoutPartner = { ...mission, fix: { ...mission.fix, galvanicPartner: undefined } }
    expect(fixScenario(withoutPartner, { anodes: null, paint: false })).not.toHaveProperty('galvanicPartner')
  })
  it('evaluateFix uses it, and fixCost adds anodes and paint', () => {
    const sel: FixSelection = { anodes: { metal: 'Al', count: 2 }, paint: true }
    expect(evaluateFix(paintMission, sel).lossUm).toBeCloseTo(simulateSteel(fixScenario(paintMission, sel), f.designLifeYears).lossUm, 9)
    expect(fixCost(paintMission, sel)).toBe(110)
    // The shipyard offers no paint, so asking for it changes nothing.
    expect(fixCost(mission, sel)).toBe(80)
    expect(fixCost(mission, { anodes: null, paint: false })).toBe(0)
  })
})
