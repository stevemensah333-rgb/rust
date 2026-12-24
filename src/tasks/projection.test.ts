// V3.1 C16: the task projection is evidence-derived, idempotent, scoped,
// and official progress matches the canonical C04 validator exactly.
import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { applicationTasks, fieldTasks, isTaskId, officialTasks, taskDefFor, taskDefs, type TaskId } from '../content/tasks'
import { investigationHref } from '../app/investigationRoute'
import { evaluateCompletion } from '../sim/completion'
import { initialExperimentState, type ExperimentSessionState } from '../sim/experiment'
import { completeOfficially } from '../test/completionKit'
import { decisionFor, type TownChallengeRecord } from '../town/challenge'
import { validFieldObservation, type FieldObservationRecord } from './fieldObservation'
import { activeObjective, projectTasks, sanitisePreference, type TaskEvidenceInput } from './projection'
import { taskListProps } from './view'

const def = (id: OfficialExperimentId) => experimentDefFor(id)!

function input(over: Partial<TaskEvidenceInput> = {}): TaskEvidenceInput {
  return { scope: 'explore', labSessions: {}, fieldObservations: [], applications: {}, ...over }
}

function obs(over: Partial<FieldObservationRecord> = {}): FieldObservationRecord {
  return {
    version: 2,
    id: 'obs-1',
    profileId: 'explore',
    taskId: 'field:visible-corrosion',
    tags: ['visible-corrosion'],
    provenance: 'field-manual',
    description: 'TEST: orange flakes on a gate hinge',
    confirmed: true,
    relatedExperimentId: 'corrosion-exposure',
    photo: null,
    classification: null,
    createdAt: 1,
    ...over,
  }
}

const challenge = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
  version: 1,
  challengeId: 'shipyard-anode',
  completed: false,
  firstTryComplete: false,
  choiceId: 'copper-plate',
  justificationId: 'zinc-stronger',
  attempts: 1,
  updatedAt: 1,
  ...over,
})

const task = (p: ReturnType<typeof projectTasks>, id: TaskId) => p.tasks.find((t) => t.id === id)!

describe('task definitions', () => {
  it('has one official task per canonical investigation, with stable ids', () => {
    expect(officialTasks.map((t) => t.id)).toEqual(OFFICIAL_EXPERIMENT_IDS.map((id) => `official:${id}`))
    expect(new Set(taskDefs.map((t) => t.id)).size).toBe(taskDefs.length)
    for (const t of taskDefs) {
      expect(isTaskId(t.id)).toBe(true)
      expect(taskDefFor(t.id)).toBe(t)
      expect(t.id.startsWith(`${t.category}:`)).toBe(true)
    }
    expect(isTaskId('official:shipyard')).toBe(false)
  })

  it('field assignments are the three safe proposal examples, each with safety text and a predicate', () => {
    expect(fieldTasks.map((t) => t.id)).toEqual(['field:visible-corrosion', 'field:protective-coating', 'field:coated-vs-uncoated'])
    for (const t of fieldTasks) {
      expect(t.safety).toMatch(/safely/)
      expect(t.requiresTags.length).toBeGreaterThan(0)
      for (const id of t.relatedExperimentIds) expect(experimentDefFor(id)).toBeDefined()
    }
  })

  it('each application task links an existing challenge to an official investigation', () => {
    expect(applicationTasks.map((t) => t.id)).toEqual(['application:shipyard-anode', 'application:pier-protection'])
    for (const t of applicationTasks) {
      expect(experimentDefFor(t.linkedExperimentId)).toBeDefined()
      expect(decisionFor(t.challengeId)?.challengeId).toBe(t.challengeId)
    }
    // Owner ruling (24 Dec): both decisions open after their own lab.
    expect(applicationTasks.map((t) => [t.challengeId, t.linkedExperimentId, t.opensAfterLinkedLab])).toEqual([
      ['shipyard-anode', 'fruit-juice-objective', true],
      ['pier-protection', 'corrosion-exposure', true],
    ])
  })
})

describe('official tasks: parity with the canonical validator (C04)', () => {
  const cases: [string, (id: OfficialExperimentId) => ExperimentSessionState][] = [
    ['empty', (id) => initialExperimentState(def(id))],
    ['partial', (id) => completeOfficially(def(id), { only: [def(id).completion.conditions[0]!.id] })],
    ['complete', (id) => completeOfficially(def(id))],
    ['complete with a first-try miss', (id) => completeOfficially(def(id), { missFirst: [def(id).explanation[0]!.id] })],
  ]
  for (const [name, make] of cases) {
    it(`${name}: every lab's task status follows evaluateCompletion`, () => {
      const labSessions = Object.fromEntries(OFFICIAL_EXPERIMENT_IDS.map((id) => [id, make(id)]))
      const p = projectTasks(input({ labSessions }))
      let completed = 0
      for (const id of OFFICIAL_EXPERIMENT_IDS) {
        const evaluation = evaluateCompletion(def(id), labSessions[id]!)
        const tk = task(p, `official:${id}`)
        expect(tk.investigationStatus).toBe(evaluation.status)
        expect(tk.status === 'done').toBe(evaluation.complete)
        if (evaluation.complete) completed++
      }
      expect(p.official).toEqual({ completed, total: 6 })
    })
  }

  it('one Exp1 liquid plus the explanation is in progress, naming the next liquid', () => {
    const p = projectTasks(input({ labSessions: { 'corrosion-exposure': completeOfficially(def('corrosion-exposure'), { only: ['water'] }) } }))
    const tk = task(p, 'official:corrosion-exposure')
    expect(tk.status).toBe('in-progress')
    expect(tk.nextConditionLabel).toBe('Salt water')
    expect(tk.missingCount).toBe(3)
    expect(tk.evidence[0]).toMatchObject({ kind: 'lab-session', scope: 'explore', sessionKey: 'experimentSession:explore:corrosion-exposure' })
    expect(p.official.completed).toBe(0)
  })

  it('a legacy-style "complete" phase that fails the rule is not done', () => {
    const legacy = { ...completeOfficially(def('poly-coat'), { only: ['water'] }), phase: 'complete' as const }
    expect(task(projectTasks(input({ labSessions: { 'poly-coat': legacy } })), 'official:poly-coat').status).toBe('in-progress')
  })
})

describe('field tasks', () => {
  it('a confirmed manual description completes the task and is labelled as manual, without touching 6/6', () => {
    const p = projectTasks(input({ fieldObservations: [obs()] }))
    const tk = task(p, 'field:visible-corrosion')
    expect(tk.status).toBe('done')
    expect(tk.provenances).toEqual(['field-manual'])
    expect(p.official.completed).toBe(0)
    const card = taskListProps(p).groups[1]!.tasks.find((c) => c.id === 'field:visible-corrosion')!
    expect(card.provenanceLabels).toEqual(['Your description'])
  })

  it('a curated example counts but stays labelled curated', () => {
    const p = projectTasks(input({ fieldObservations: [obs({ provenance: 'curated-example' })] }))
    expect(task(p, 'field:visible-corrosion').provenances).toEqual(['curated-example'])
  })

  it('an unconfirmed observation is in progress, not done', () => {
    expect(task(projectTasks(input({ fieldObservations: [obs({ confirmed: false })] })), 'field:visible-corrosion').status).toBe('in-progress')
  })

  it('the comparison needs both a coated and an uncoated observation', () => {
    const coated = obs({ id: 'a', taskId: 'field:coated-vs-uncoated', tags: ['coated-object'] })
    const uncoated = obs({ id: 'b', taskId: 'field:coated-vs-uncoated', tags: ['uncoated-object'] })
    expect(task(projectTasks(input({ fieldObservations: [coated] })), 'field:coated-vs-uncoated').status).toBe('in-progress')
    expect(task(projectTasks(input({ fieldObservations: [coated, uncoated] })), 'field:coated-vs-uncoated').status).toBe('done')
  })

  it('ignores another learner’s observations (scope isolation)', () => {
    const p = projectTasks(input({ fieldObservations: [obs({ profileId: 'student:c1:ama' })] }))
    expect(task(p, 'field:visible-corrosion').status).toBe('not-started')
  })

  it('the same observation saved or imported twice counts once (idempotent)', () => {
    const once = projectTasks(input({ fieldObservations: [obs()] }))
    const twice = projectTasks(input({ fieldObservations: [obs(), obs()] }))
    expect(twice).toEqual(once)
    expect(task(twice, 'field:visible-corrosion').evidence).toHaveLength(1)
  })
})

describe('field observation record validation', () => {
  it('accepts a valid record and rejects unsafe or inconsistent ones', () => {
    expect(validFieldObservation(obs())).toEqual(obs())
    expect(validFieldObservation({ ...obs(), provenance: 'model-guess' })).toBeNull()
    expect(validFieldObservation({ ...obs(), description: '  ' })).toBeNull()
    expect(validFieldObservation({ ...obs(), tags: ['structurally-unsafe'] })).toBeNull()
    expect(validFieldObservation({ ...obs(), taskId: 'official:poly-coat' })).toBeNull()
    expect(validFieldObservation({ ...obs(), version: 3 })).toBeNull()
    // A photo-based note may rely on its tags alone.
    expect(validFieldObservation({ ...obs(), provenance: 'field-photo', description: '' })).not.toBeNull()
  })

  it('upgrades an A15 version 1 record, which never held a photo', () => {
    const { photo: _p, classification: _c, ...rest } = obs()
    void _p
    void _c
    const v1 = { ...rest, version: 1, photoId: null }
    expect(validFieldObservation(v1)).toEqual(obs())
    expect(validFieldObservation({ ...v1, photoId: 'p1' })).toBeNull()
  })
})

describe('application tasks', () => {
  it('follows the recorded decision and never changes the official count', () => {
    expect(task(projectTasks(input({ applications: { 'shipyard-anode': challenge() } })), 'application:shipyard-anode').status).toBe('in-progress')
    const done = projectTasks(input({ applications: { 'shipyard-anode': challenge({ completed: true }) } }))
    expect(task(done, 'application:shipyard-anode').status).toBe('done')
    expect(done.official.completed).toBe(0)
  })
})

describe('active objective (a preference, never evidence)', () => {
  it('suggests the first investigation under way, else the first not started', () => {
    expect(projectTasks(input()).active).toBe('official:corrosion-exposure')
    const p = projectTasks(input({ labSessions: { 'poly-coat': completeOfficially(def('poly-coat'), { only: ['water'] }) } }))
    expect(p.active).toBe('official:poly-coat')
  })

  it('keeps the learner’s choice while open, and moves on once it is done', () => {
    expect(projectTasks(input(), { version: 1, activeTaskId: 'field:protective-coating', skipped: [] }).active).toBe('field:protective-coating')
    const done = projectTasks(input({ fieldObservations: [obs({ taskId: 'field:protective-coating', tags: ['protective-coating'] })] }), {
      version: 1,
      activeTaskId: 'field:protective-coating',
      skipped: [],
    })
    expect(done.active).toBe('official:corrosion-exposure')
  })

  it('optional tasks can be skipped; official tasks cannot; unknown ids are dropped', () => {
    const pref = sanitisePreference({ version: 1, activeTaskId: 'field:visible-corrosion', skipped: ['field:visible-corrosion', 'official:poly-coat', 'bogus'] })
    expect(pref.skipped).toEqual(['field:visible-corrosion'])
    const p = projectTasks(input(), pref)
    expect(task(p, 'field:visible-corrosion').skipped).toBe(true)
    expect(task(p, 'official:poly-coat').skipped).toBe(false)
    expect(p.active).toBe('official:corrosion-exposure')
    expect(sanitisePreference('junk')).toEqual({ version: 1, activeTaskId: null, skipped: [] })
  })

  it('is null when every task is done or skipped', () => {
    const tasks = projectTasks(input()).tasks.map((t) => ({ ...t, status: t.optional ? t.status : ('done' as const), skipped: t.optional }))
    expect(activeObjective(tasks, sanitisePreference(null))).toBeNull()
  })
})

describe('view props for the Tasks view (A19)', () => {
  it('official cards open the canonical attempt through the one route resolver', () => {
    const props = taskListProps(projectTasks(input({ scope: 'student:c1:ama' })))
    const exp1 = props.groups[0]!.tasks[0]!
    expect(exp1.href).toBe(investigationHref('corrosion-exposure', 'student:c1:ama', 'tasks'))
    expect(exp1.contextTitle).toBe('The Rusting Pier')
    expect(exp1.actionLabel).toBe('Start investigation')
    expect(props.active?.id).toBe('official:corrosion-exposure')
    expect(props.officialProgressLabel).toBe('0 of 6 investigations complete')
  })

  it('field cards open Field Scan on their task in the same scope, and carry safety text', () => {
    const card = taskListProps(projectTasks(input())).groups[1]!.tasks[0]!
    expect(card.href).toBe('#/field-scan?task=field%3Avisible-corrosion')
    const classCard = taskListProps(projectTasks(input({ scope: 'student:c1:ama' }))).groups[1]!.tasks[0]!
    expect(classCard.href).toBe('#/field-scan?profile=student%3Ac1%3Aama&task=field%3Avisible-corrosion')
    expect(card.safety).toMatch(/safely/)
    expect(card.optional).toBe(true)
  })

  it('the application challenge opens in the learner’s own scope, once its lab is completed', () => {
    const exp3 = { 'fruit-juice-objective': completeOfficially(def('fruit-juice-objective')) }
    expect(taskListProps(projectTasks(input({ labSessions: exp3 }))).groups[2]!.tasks[0]!.href).toBe('#/challenge/shipyard-anode')
    expect(taskListProps(projectTasks(input({ scope: 'student:c1:ama', labSessions: exp3 }))).groups[2]!.tasks[0]!.href).toBe('#/challenge/shipyard-anode?profile=student%3Ac1%3Aama')
    expect(taskListProps(projectTasks(input())).groups[2]!.tasks[0]!.href).toBeNull()
  })

  it('a first-try investigation reads plain Done: first-try praise is teacher-only (V3.2)', () => {
    const p = projectTasks(input({ labSessions: { 'silver-pennies': completeOfficially(def('silver-pennies')) } }))
    const card = taskListProps(p).groups[0]!.tasks.find((c) => c.id === 'official:silver-pennies')!
    expect(card.statusLabel).toBe('Done')
    expect(card.actionLabel).toBe('Review investigation')
  })
})

describe('the pier decision opens after Exp1 (V3.2 Task 7)', () => {
  const pier = (over: Partial<TownChallengeRecord> = {}): TownChallengeRecord => ({
    version: 1, challengeId: 'pier-protection', completed: true, firstTryComplete: true,
    choiceId: 'galvanise', justificationId: 'keeps-water-off', attempts: 1, updatedAt: 1, ...over,
  })
  const exp1Done = { 'corrosion-exposure': completeOfficially(def('corrosion-exposure')) }

  it('waits while Exp1 is not completed, and opens once it is', () => {
    expect(task(projectTasks(input()), 'application:pier-protection').available).toBe(false)
    const started = { 'corrosion-exposure': completeOfficially(def('corrosion-exposure'), { only: ['water'] }) }
    expect(task(projectTasks(input({ labSessions: started })), 'application:pier-protection').available).toBe(false)
    expect(task(projectTasks(input({ labSessions: exp1Done })), 'application:pier-protection').available).toBe(true)
    // Exp1 does not open the shipyard.
    expect(task(projectTasks(input({ labSessions: exp1Done })), 'application:shipyard-anode').available).toBe(false)
  })

  it('never hides a recorded decision, and never changes the official count', () => {
    const p = projectTasks(input({ applications: { 'pier-protection': pier() } }))
    expect(task(p, 'application:pier-protection')).toMatchObject({ status: 'done', available: true })
    expect(p.official.completed).toBe(0)
    const tried = projectTasks(input({ applications: { 'pier-protection': pier({ completed: false, firstTryComplete: false, choiceId: 'seawater-rinse', attempts: 1 }) } }))
    expect(task(tried, 'application:pier-protection')).toMatchObject({ status: 'in-progress', available: true })
    const withLab = projectTasks(input({ labSessions: exp1Done, applications: { 'pier-protection': pier() } }))
    expect(withLab.official.completed).toBe(1)
  })

  it('is never suggested as the next step while it waits, even when chosen', () => {
    const pref = { version: 1, activeTaskId: 'application:pier-protection', skipped: [] }
    expect(projectTasks(input(), pref).active).toBe('official:corrosion-exposure')
    expect(projectTasks(input({ labSessions: exp1Done }), pref).active).toBe('application:pier-protection')
  })

  it('its task card has no link until Exp1 is completed (so Tasks does not list it); then opens in the learner’s scope', () => {
    const waiting = taskListProps(projectTasks(input())).groups[2]!.tasks.find((c) => c.id === 'application:pier-protection')!
    expect(waiting.href).toBeNull()
    expect(waiting.optional).toBe(true)
    expect(taskListProps(projectTasks(input())).active?.id).not.toBe('application:pier-protection')
    const open = taskListProps(projectTasks(input({ labSessions: exp1Done }))).groups[2]!.tasks.find((c) => c.id === 'application:pier-protection')!
    expect(open.href).toBe('#/challenge/pier-protection')
    expect(open.statusLabel).toBe('Not started')
    expect(open.actionLabel).toBe('Open the challenge')
    const klass = taskListProps(projectTasks(input({ scope: 'student:c1:ama', labSessions: exp1Done }))).groups[2]!.tasks.find((c) => c.id === 'application:pier-protection')!
    expect(klass.href).toBe('#/challenge/pier-protection?profile=student%3Ac1%3Aama')
  })

  it('a repeated or re-imported record projects identically', () => {
    const e = input({ labSessions: exp1Done, applications: { 'pier-protection': pier() } })
    expect(JSON.stringify(projectTasks(structuredClone(e)))).toBe(JSON.stringify(projectTasks(e)))
  })
})

describe('the shipyard decision opens after Exp3 (owner ruling, 24 Dec: gate both)', () => {
  const exp3Done = { 'fruit-juice-objective': completeOfficially(def('fruit-juice-objective')) }

  it('waits before Exp3 is completed, and opens after it', () => {
    expect(task(projectTasks(input()), 'application:shipyard-anode').available).toBe(false)
    const started = { 'fruit-juice-objective': completeOfficially(def('fruit-juice-objective'), { only: ['mg'] }) }
    expect(task(projectTasks(input({ labSessions: started })), 'application:shipyard-anode').available).toBe(false)
    expect(task(projectTasks(input({ labSessions: exp3Done })), 'application:shipyard-anode').available).toBe(true)
    const pref = { version: 1, activeTaskId: 'application:shipyard-anode', skipped: [] }
    expect(projectTasks(input(), pref).active).toBe('official:corrosion-exposure')
  })

  it('a shipyard decision saved before this change stays visible and counted, even without Exp3', () => {
    const saved = challenge({ completed: true, firstTryComplete: true, choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive' })
    const p = projectTasks(input({ applications: { 'shipyard-anode': saved } }))
    expect(task(p, 'application:shipyard-anode')).toMatchObject({ status: 'done', available: true })
    const card = taskListProps(p).groups[2]!.tasks.find((c) => c.id === 'application:shipyard-anode')!
    expect(card.href).toBe('#/challenge/shipyard-anode')
    expect(card.statusLabel).toBe('Done')
    // An unfinished saved attempt is not hidden either.
    expect(task(projectTasks(input({ applications: { 'shipyard-anode': challenge() } })), 'application:shipyard-anode').available).toBe(true)
    // Its mark still counts once Exp3 is done, and the official count is untouched.
    expect(p.official.completed).toBe(0)
    const withLab = projectTasks(input({ labSessions: exp3Done, applications: { 'shipyard-anode': saved } }))
    expect(task(withLab, 'application:shipyard-anode').status).toBe('done')
  })
})
