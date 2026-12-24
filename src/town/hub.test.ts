// V3.1 A05: the town hub shows the six official locations from the C16
// projection — canonical IDs, real status, one route — and nothing else.
import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { investigations, OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { resolveInvestigation } from '../app/investigationRoute'
import { completeOfficially } from '../test/completionKit'
import { projectTasks, type TaskEvidenceInput } from '../tasks/projection'
import { hubModel, initialSelection, isLocationId } from './hub'
import { strings } from '../content/strings'
import { DEFAULT_TOWN_VISUAL, type TownVisualState } from './townLook'

const def = (id: OfficialExperimentId) => experimentDefFor(id)!
const input = (over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput => ({ scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over })

describe('hubModel', () => {
  it('lists exactly the six official locations, in official order, with canonical IDs', () => {
    const model = hubModel(projectTasks(input()))
    expect(model.locations.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6])
    expect(model.locations.map((l) => l.experimentId).sort()).toEqual([...OFFICIAL_EXPERIMENT_IDS].sort())
    expect(model.locations.map((l) => l.locationId)).toEqual(['harbour', 'materials-workshop', 'shipyard', 'market', 'restoration-studio', 'plating-facility'])
    for (const l of model.locations) {
      const inv = investigations.find((i) => i.experimentId === l.experimentId)!
      expect(l.locationId).toBe(inv.locationId)
    }
  })

  it('names Exp1 by its official title and The Rusting Pier at the harbour', () => {
    const harbour = hubModel(projectTasks(input())).locations[0]!
    expect(harbour.title).toBe('Experiment 1: Corrosion Exposure')
    expect(harbour.contextTitle).toBe('The Rusting Pier')
    expect(harbour.place).toBe('Harbour waterfront')
  })

  it('links every place to the same canonical attempt the resolver gives, returning to the town', () => {
    for (const scope of ['explore', 'student:class-1:kofi']) {
      const model = hubModel(projectTasks(input({ scope })))
      for (const l of model.locations) {
        const resolved = resolveInvestigation({ target: { locationId: l.locationId }, scope, origin: 'town' })!
        expect(l.href).toBe(resolved.href)
        expect(l.experimentId).toBe(resolved.experimentId)
      }
    }
  })

  it('starts at 0 of 6, everything not started, the first place the objective', () => {
    const model = hubModel(projectTasks(input()))
    expect(model.official).toEqual({ completed: 0, total: 6 })
    expect(model.locations.every((l) => l.status === 'not-started' && l.actionLabel === 'Start investigation')).toBe(true)
    expect(model.objective).toBe('harbour')
    expect(initialSelection(model)).toBe('harbour')
  })

  it('shows in-progress and done only from canonical evidence', () => {
    // One real condition's evidence only: in progress, not complete.
    const exp2Def = def('mr-copper-miss-sulfate')
    const started = completeOfficially(exp2Def, { only: [exp2Def.completion.conditions[0]!.id] })
    const model = hubModel(
      projectTasks(input({ labSessions: { 'corrosion-exposure': completeOfficially(def('corrosion-exposure')), 'mr-copper-miss-sulfate': started } })),
    )
    const [exp1, exp2] = model.locations
    expect(exp1!.status).toBe('done')
    expect(exp1!.actionLabel).toBe('Review investigation')
    expect(model.official.completed).toBe(1)
    expect(exp2!.status).toBe('in-progress')
    expect(exp2!.actionLabel).toBe('Resume investigation')
    expect(exp2!.next).toMatch(/^Next: /)
    expect(model.locations.filter((l) => l.status === 'done')).toHaveLength(1)
  })

  it('has one objective at most, and no stored scores, stars or ranks (route state is derived)', () => {
    const model = hubModel(projectTasks(input()))
    expect(model.locations.filter((l) => l.isObjective).length).toBeLessThanOrEqual(1)
    for (const l of model.locations) {
      expect(Object.keys(l).some((k) => /star|score|rank/i.test(k))).toBe(false)
      // No stored unlock flag either: the only lock-like key is the derived reason.
      expect(Object.keys(l).filter((k) => /lock/i.test(k))).toEqual(['lockedBy'])
      expect(l.href).toMatch(/^#\/experiment\//)
    }
  })

  it('attaches the optional shipyard decision to Exp3 only, once Exp3 is completed, in each learner’s own scope', () => {
    expect(hubModel(projectTasks(input())).locations.filter((l) => l.applications.length > 0)).toEqual([])
    const exp3 = { 'fruit-juice-objective': completeOfficially(experimentDefFor('fruit-juice-objective')!) }
    const explore = hubModel(projectTasks(input({ labSessions: exp3 })))
    const withApps = explore.locations.filter((l) => l.applications.length > 0)
    expect(withApps.map((l) => l.experimentId)).toEqual(['fruit-juice-objective'])
    expect(withApps[0]!.applications[0]!.href).toBe('#/challenge/shipyard-anode')
    const klass = hubModel(projectTasks(input({ scope: 'student:class-1:kofi', labSessions: exp3 })))
    expect(klass.locations.find((l) => l.experimentId === 'fruit-juice-objective')!.applications[0]!.href).toBe('#/challenge/shipyard-anode?profile=student%3Aclass-1%3Akofi')
  })

  it('a saved shipyard decision stays at the shipyard even before Exp3 (never hidden)', () => {
    const saved = { version: 1 as const, challengeId: 'shipyard-anode', completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1 }
    const shipyard = hubModel(projectTasks(input({ applications: { 'shipyard-anode': saved } }))).locations[2]!
    expect(shipyard.applications.map((a) => [a.href, a.statusLabel])).toEqual([['#/challenge/shipyard-anode', 'Done']])
  })

  it('shows the pier decision at the harbour only once Exp1 is completed, in the learner’s own scope (V3.2 Task 7)', () => {
    expect(hubModel(projectTasks(input())).locations[0]!.applications).toEqual([])
    const exp1 = { 'corrosion-exposure': completeOfficially(experimentDefFor('corrosion-exposure')!) }
    const harbour = hubModel(projectTasks(input({ labSessions: exp1 }))).locations[0]!
    expect(harbour.applications.map((a) => [a.title, a.href, a.statusLabel])).toEqual([['Protect the Rusting Pier', '#/challenge/pier-protection', 'Not started']])
    const klass = hubModel(projectTasks(input({ scope: 'student:class-1:kofi', labSessions: exp1 }))).locations[0]!
    expect(klass.applications[0]!.href).toBe('#/challenge/pier-protection?profile=student%3Aclass-1%3Akofi')
  })

  it('recognises location IDs', () => {
    expect(isLocationId('harbour')).toBe(true)
    expect(isLocationId('pier')).toBe(false)
    expect(isLocationId(null)).toBe(false)
  })
})

describe('hubModel town changes (V3.2 Task 8)', () => {
  const changes = (visual: Partial<TownVisualState> = {}) =>
    Object.fromEntries(hubModel(projectTasks(input()), { visual: { ...DEFAULT_TOWN_VISUAL, ...visual } }).locations.map((l) => [l.locationId, l.townChange]))
  const w = strings.townHub.townChange

  it('names nothing for the default town', () => {
    expect(Object.values(changes()).every((c) => c === null)).toBe(true)
    expect(hubModel(projectTasks(input())).locations.every((l) => l.townChange === null)).toBe(true)
  })

  it('names each pier look at the harbour, in words', () => {
    expect(changes({ pier: 'painted' }).harbour).toBe(w.pier.painted)
    expect(changes({ pier: 'galvanised' }).harbour).toBe(w.pier.galvanised)
    expect(changes({ pier: 'anode' }).harbour).toBe(w.pier.anode)
    expect(changes({ pierPlanUnknown: true }).harbour).toBe(w.pierPlanUnknown)
  })

  it('names the anode, the display and the stall at their own places only', () => {
    const all = changes({ shipyardAnode: true, workshopSamples: true, marketCoatingStall: true })
    expect(all.shipyard).toBe(w.shipyardAnode)
    expect(all['materials-workshop']).toBe(w.workshopSamples)
    expect(all.market).toBe(w.marketCoatingStall)
    expect(all.harbour).toBeNull()
    expect(all['restoration-studio']).toBeNull()
    expect(all['plating-facility']).toBeNull()
  })

  it('town changes never alter route state, status or the count', () => {
    const plain = hubModel(projectTasks(input()))
    const changed = hubModel(projectTasks(input()), { visual: { pier: 'painted', pierPlanUnknown: false, shipyardAnode: true, workshopSamples: true, marketCoatingStall: true } })
    expect(changed.locations.map((l) => [l.routeState, l.status])).toEqual(plain.locations.map((l) => [l.routeState, l.status]))
    expect(changed.official).toEqual(plain.official)
  })
})
