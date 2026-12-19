import { describe, expect, it } from 'vitest'
import { missions } from '../content/missions'
import { quiz } from '../content/quiz'
import { type FixSelection, type MissionAction, type MissionState, initialState, missionReducer } from './flow'
import { buildNotebook, emptyNotebook } from './notebook'

const mission = missions.find((m) => m.id === 'shipyard')
if (!mission) throw new Error('shipyard mission missing')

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
const toFix = (s: MissionState) => answerAll(run(toObserve(s), { type: 'next' }))

describe('buildNotebook', () => {
  it('an unstarted run is an honest empty journal: no conditions, no observations, no invented values', () => {
    const nb = emptyNotebook(mission)
    expect(nb.status).toBe('not-started')
    expect(nb.prediction).toMatchObject({ answer: null, grade: null, recorded: false })
    expect(nb.prediction.prompt).toBe(mission.prediction.prompt)
    expect(nb.conditions).toEqual([])
    expect(nb.observations).toEqual([])
    expect(nb.resultRows).toEqual([])
    expect(nb.explanations.map((e) => e.status)).toEqual(['not-yet', 'not-yet'])
    expect(nb.reflection).toBe('')
  })

  it('once a pair is on the bench, its conditions are recorded — with sources flagged honestly', () => {
    const s = run(initialState(mission, true), { type: 'next' }, { type: 'setPair', pair: ['Fe', 'Cu'] })
    const nb = buildNotebook(mission, s)
    expect(nb.status).toBe('setup')
    expect(nb.conditions.map((r) => r.id)).toEqual(['pair', 'environment', 'temperature'])
    expect(nb.conditions[0]?.value).toBe('steel + copper')
    const temp = nb.conditions.find((r) => r.id === 'temperature')
    // The shipyard temperature is a placeholder model value: flagged, never dressed as cited.
    expect(temp).toMatchObject({ value: '25', unit: '°C', sourced: false })
    expect(temp?.source).toContain('PLACEHOLDER')
    // Nothing observed yet, and no prediction made.
    expect(nb.observations).toEqual([])
    expect(nb.prediction.answer).toBeNull()
  })

  it('the recorded prediction is the durable graded record', () => {
    const nb = buildNotebook(mission, toObserve(initialState(mission, true)))
    expect(nb.prediction).toMatchObject({ answer: 'Fe', grade: 'right', recorded: true })
    expect(nb.status).toBe('observing')
  })

  it('an ungraded live pick says so, with the engine’s reason, and is not recorded as evidence', () => {
    const s = run(initialState(mission, true), { type: 'next' }, { type: 'setPair', pair: ['Sn', 'Cu'] }, { type: 'predict', metal: 'Sn' })
    const nb = buildNotebook(mission, s)
    expect(nb.prediction).toMatchObject({ answer: 'Sn', grade: 'ungraded', recorded: false, ungradedReason: 'unconfirmed' })
  })

  it('dial time is a condition of the running trial, but observations wait for the observe step', () => {
    const running = run(
      initialState(mission, true),
      { type: 'next' }, { type: 'setPair', pair: ['Fe', 'Cu'] }, { type: 'next' },
      { type: 'predict', metal: 'Fe' }, { type: 'next' }, { type: 'setDial', years: 10 },
    )
    const nbRun = buildNotebook(mission, running)
    expect(nbRun.conditions.find((r) => r.id === 'dial-years')).toMatchObject({ value: '10' })
    expect(nbRun.observations).toEqual([])

    const nbObs = buildNotebook(mission, run(running, { type: 'next' }))
    expect(nbObs.observations[0]).toEqual({ kind: 'anode', metal: 'Fe' })
    const steel = nbObs.observations.find((o) => o.kind === 'steel')
    expect(steel?.kind).toBe('steel')
    if (steel?.kind === 'steel') expect(steel.level).toBeGreaterThan(0)
  })

  it('explanation statuses follow the first-try record', () => {
    const q0 = quiz.find((x) => x.id === mission.explainQuestionIds[0])!
    let s = run(toObserve(initialState(mission, true)), { type: 'next' })
    expect(s.step).toBe('explain')
    expect(buildNotebook(mission, s).explanations.map((e) => e.status)).toEqual(['in-progress', 'not-yet'])
    const wrongChoice = q0.choices.find((c) => c.id !== q0.correctChoiceId)!
    s = run(s, { type: 'answer', choiceId: wrongChoice.id }, { type: 'answer', choiceId: q0.correctChoiceId })
    expect(buildNotebook(mission, s).explanations.map((e) => e.status)).toEqual(['answered-after-hint', 'in-progress'])
    const done = buildNotebook(mission, toFix(initialState(mission, true)))
    expect(done.explanations.map((e) => e.status)).toEqual(['answered-first-try', 'answered-first-try'])
    expect(done.status).toBe('fixing')
  })

  it('a run fix trial fills the result rows with units and the verdict, and payoff completes the journal', () => {
    const held = run(toFix(initialState(mission, true)), { type: 'setFix', fix: good }, { type: 'runFix' })
    const nb = buildNotebook(mission, held)
    expect(nb.status).toBe('fix-held')
    expect(nb.observations.at(-1)).toEqual({ kind: 'fix-verdict', survives: true })
    expect(nb.conditions.find((r) => r.id === 'anodes')?.value).toBe('aluminium × 3')
    expect(nb.conditions.map((r) => r.id)).toContain('design-life')
    const loss = nb.resultRows.find((r) => r.id === 'steel-loss')
    expect(loss?.unit).toBe('µm')
    expect(Number(loss?.value)).toBeGreaterThanOrEqual(0)
    // The allowance is a placeholder in the content: flagged, with its note carried along.
    expect(nb.resultRows.find((r) => r.id === 'allowance')).toMatchObject({ sourced: false, unit: 'µm' })

    const done = buildNotebook(mission, run(held, { type: 'next' }))
    expect(done.status).toBe('completed')
  })

  it('a fix that fails records when, from the outcome the learner triggered', () => {
    const failed = run(toFix(initialState(mission, true)), { type: 'setFix', fix: bad }, { type: 'runFix' })
    const nb = buildNotebook(mission, failed)
    expect(nb.status).toBe('fix-failed')
    expect(nb.observations.at(-1)).toEqual({ kind: 'fix-verdict', survives: false })
    expect(nb.resultRows.map((r) => r.id)).toContain('failed-at')
    expect(nb.conditions.find((r) => r.id === 'anodes')).toBeUndefined()
  })

  it('after a reset the durable record and reflection remain, but the new bench starts clean', () => {
    let s = toObserve(initialState(mission, true))
    s = run(s, { type: 'setReflection', text: 'Steel went first.' }, { type: 'reset' })
    const nb = buildNotebook(mission, s)
    expect(nb.status).toBe('setup')
    expect(nb.prediction).toMatchObject({ answer: 'Fe', grade: 'right', recorded: true })
    expect(nb.reflection).toBe('Steel went first.')
    expect(nb.conditions).toEqual([])
    expect(nb.observations).toEqual([])
  })
})
