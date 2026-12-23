// V3.1 A06: the six-investigation catalogue in Tasks is a view of the C16
// projection — the registry's place and number, the experiment's question,
// the canonical validator's status and the one route — nothing stored.
import { describe, expect, it } from 'vitest'
import { experiments } from '../content/experiments'
import { experimentDefFor } from '../content/experimentDefs'
import { investigations, type OfficialExperimentId } from '../content/investigations'
import { resolveInvestigation } from '../app/investigationRoute'
import { completeOfficially } from '../test/completionKit'
import { projectTasks, type TaskEvidenceInput } from './projection'
import { taskListProps } from './view'

const def = (id: OfficialExperimentId) => experimentDefFor(id)!
const input = (over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput => ({ scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over })
const officialCards = (p: ReturnType<typeof projectTasks>) => taskListProps(p).groups.find((g) => g.category === 'official')!.tasks

describe('official catalogue cards', () => {
  it('show all six in kit order, each with its place, number and question from the registry', () => {
    const cards = officialCards(projectTasks(input()))
    expect(cards.map((c) => c.official?.number)).toEqual([1, 2, 3, 4, 5, 6])
    for (const card of cards) {
      const inv = investigations.find((i) => i.number === card.official!.number)!
      const exp = experiments.find((e) => e.id === inv.experimentId)!
      expect(card.official!.locationId).toBe(inv.locationId)
      expect(card.official!.question).toBe(exp.question)
      expect(card.title).toBe(`Experiment ${exp.number}: ${exp.title}`)
      expect(card.official!.next).toBeNull()
    }
    expect(cards[0]!.official!.place).toBe('Harbour waterfront')
    expect(cards[0]!.contextTitle).toBe('The Rusting Pier')
  })

  it('open the same canonical attempt as every other route, in explore and class scope', () => {
    for (const scope of ['explore', 'student:class-1:ama']) {
      for (const card of officialCards(projectTasks(input({ scope })))) {
        const inv = investigations.find((i) => i.number === card.official!.number)!
        expect(card.href).toBe(resolveInvestigation({ target: { experimentId: inv.experimentId }, scope, origin: 'tasks' })!.href)
      }
    }
  })

  it('keep the question visible in progress and add the next step; done needs the canonical rule', () => {
    const partial = completeOfficially(def('poly-coat'), { only: [def('poly-coat').completion.conditions[0]!.id] })
    const cards = officialCards(projectTasks(input({ labSessions: { 'poly-coat': partial, 'quick-silver': completeOfficially(def('quick-silver')) } })))
    const poly = cards.find((c) => c.official!.number === 4)!
    expect(poly.status).toBe('in-progress')
    expect(poly.official!.question).toBe(experiments.find((e) => e.id === 'poly-coat')!.question)
    expect(poly.official!.next).toMatch(/^Next: /)
    expect(poly.actionLabel).toBe('Resume investigation')
    const quick = cards.find((c) => c.official!.number === 5)!
    expect(quick.status).toBe('done')
    expect(quick.actionLabel).toBe('Review investigation')
    expect(taskListProps(projectTasks(input({ labSessions: { 'quick-silver': completeOfficially(def('quick-silver')) } }))).official).toEqual({ completed: 1, total: 6 })
  })

  it('leave optional tasks without official facts', () => {
    const list = taskListProps(projectTasks(input()))
    for (const g of list.groups.filter((g) => g.category !== 'official')) for (const c of g.tasks) expect(c.official).toBeNull()
  })
})

describe('the next step', () => {
  it('is never a task with nowhere to go: once all six are done, a field task before Field Scan is not offered', () => {
    const labSessions = Object.fromEntries(
      (['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies'] as const).map((id) => [id, completeOfficially(def(id))]),
    )
    const projection = projectTasks(input({ scope: 'student:class-1:ama', labSessions }))
    const list = taskListProps(projection)
    expect(list.official).toEqual({ completed: 6, total: 6 })
    // The projection may still suggest an optional task; the view only offers one with a route.
    if (list.active) expect(list.active.href).not.toBeNull()
    const field = list.groups.find((g) => g.category === 'field')!.tasks
    expect(field.every((c) => c.href === null)).toBe(true)
    expect(list.active?.category).not.toBe('field')
  })
})
