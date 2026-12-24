// V3.2 Task 11 (G11): one fixture learner device, driven step by step through
// the same storage, reducer and helper functions the app uses, then saved,
// cleared, restored and re-imported. After every step it checks that the
// whole progression picture (task projection, route, marks, achievements,
// rank, town look) is a pure function of the saved evidence: the same
// evidence always gives the same picture, the explore and class learners
// never see each other's work, optional tasks never move 6/6, and the
// teacher results file never carries V3.2 data.
//
// Nothing here hand-builds a record the app would not make: lab sessions come
// from the real reducer (src/test/completionKit.ts), decisions from
// nextChallengeRecord (as ChallengeScreen does), field notes in the shape
// FieldScanScreen saves (linked to the field task's first related lab, photo:
// null, classification: null), the class from a real class pack, and the
// backup from exportBackup/parseBackup/restoreBackup.
// No scientific value is asserted.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ACHIEVEMENT_IDS } from '../content/achievements'
import { experimentDefFor } from '../content/experimentDefs'
import { fieldTasks } from '../content/tasks'
import { OFFICIAL_EXPERIMENT_IDS, type OfficialExperimentId } from '../content/investigations'
import { ranks, rankForCompleted } from '../content/ranks'
import { createClassPackText, parseClassPack, parseResultFile, type ResultData } from '../classroom/contracts'
import { experimentEvidenceSummaries } from '../classroom/evidence'
import { buildStudentResultText, createClassProfile, importClassPack, importResultData } from '../classroom/service'
import { loadAnnounced, syncAnnouncements } from '../data/announcements'
import { backupPreview, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../data/backup'
import { db } from '../data/db'
import { loadExperimentSession, saveExperimentSession } from '../data/experimentSessions'
import { saveFieldObservation } from '../data/fieldObservations'
import { ensureExploreProfile } from '../data/records'
import type { ClassRecord } from '../data/schema'
import { loadAssignedExperimentIds, loadTaskView } from '../data/tasks'
import { loadTownChallenge, saveTownChallenge } from '../data/townChallenges'
import { completeOfficially } from '../test/completionKit'
import { decisionFor, PIER_PROTECTION_CHALLENGE_ID, SHIPYARD_ANODE_CHALLENGE_ID, nextChallengeRecord } from '../town/challenge'
import { hubModel } from '../town/hub'
import { townVisualState } from '../town/restoration'
import { appliedExperiments, routeStates } from '../town/route'
import type { FieldObservationRecord, FieldProvenance } from './fieldObservation'
import { achievementsFor, marksFor, rankFor } from './progression'
import { projectTasks } from './projection'

const EXPLORE = 'explore'
const CLASS_ID = 'class-g11'
const CLASS_RECORD: Omit<ClassRecord, 'schemaVersion'> = {
  id: CLASS_ID,
  name: 'Year 9 G11',
  nicknames: ['Kofi'],
  // Teacher override: Exp3 and Exp4 are open on this learner's route even before Exp2.
  experimentIds: ['fruit-juice-objective', 'poly-coat'],
  hintsEnabled: true,
  createdAt: 1,
}
let CLASS = '' // the class learner's profile id, from createClassProfile

const RESULT_NOW = 42
const EXPORTED_AT = new Date('2026-12-24T12:00:00.000Z')
const def = (id: OfficialExperimentId) => experimentDefFor(id)!

// ---- The app's own write paths ----------------------------------------------

/** One check on a decision page: load the learner's record, grade the pair, save the next record (ChallengeScreen.onCheck). */
async function check(scope: string, challengeId: string, choiceId: string, justificationId: string, now: number) {
  const record = await loadTownChallenge(scope, challengeId, db)
  await saveTownChallenge(scope, nextChallengeRecord(decisionFor(challengeId)!, record, choiceId, justificationId, now), db)
}

/** Marks every field note's words, so a note that leaked into a teacher file would be found. */
const FIELD_NOTE_MARKER = 'G11-FIELD-NOTE'

/**
 * The record FieldScanScreen.save builds: confirmed, the learner's own words,
 * linked to the field task's first related lab (as the screen does), never a
 * photo or a model result.
 */
function fieldNote(scope: string, id: string, taskId: NonNullable<FieldObservationRecord['taskId']>, tags: FieldObservationRecord['tags'], provenance: FieldProvenance, createdAt: number): FieldObservationRecord {
  const task = fieldTasks.find((t) => t.id === taskId)!
  return {
    version: 2,
    id,
    profileId: scope,
    taskId,
    tags,
    provenance,
    description: `${FIELD_NOTE_MARKER} ${id}`,
    confirmed: true,
    relatedExperimentId: task.relatedExperimentIds[0] ?? null,
    photo: null,
    classification: null,
    createdAt,
  }
}

// ---- What the learner and teacher see, worked out from storage ---------------

/** Everything V3.2 derives for one learner, loaded the way the town and the Notebook load it. */
async function picture(scope: string) {
  const { evidence, projection } = await loadTaskView(scope, db)
  const assignedIds = await loadAssignedExperimentIds(scope, db)
  const visual = townVisualState(evidence)
  const hub = hubModel(projection, { assignedIds, visual })
  return {
    projection,
    route: routeStates(projection, { assignedIds, applied: appliedExperiments(projection) }),
    hub: hub.locations.map((l) => ({ id: l.experimentId, state: l.routeState, next: l.isNext, lockedBy: l.lockedBy, townChange: l.townChange, decisions: l.applications.map((a) => a.title) })),
    marks: marksFor(evidence),
    achievements: [...achievementsFor(evidence)],
    rank: rankFor(evidence).id,
    visual,
    // Optional tasks never move 6/6: the same labs without any field or application evidence give the same official count.
    officialWithoutOptional: projectTasks({ ...evidence, fieldObservations: [], applications: {} }).official,
  }
}
type Picture = Awaited<ReturnType<typeof picture>>

const sorted = (ids: readonly string[]) => [...ids].sort()
const statusOf = (p: Picture, taskId: string) => p.projection.tasks.find((t) => t.id === taskId)
const stateOf = (p: Picture, id: OfficialExperimentId) => p.route.find((r) => r.experimentId === id)!.state
const officialRows = (p: Picture) => p.projection.tasks.filter((t) => t.category === 'official').map((t) => [t.id, t.status, t.investigationStatus])

/** The class learner's results file text, as the student exports it (fixed time and id so text can be compared). */
const teacherText = () => buildStudentResultText(CLASS, db, RESULT_NOW)

/** Evidence rows on the device, by kind (a duplicate would show up here). */
async function evidenceKeys() {
  const keys = (await db.meta.toCollection().primaryKeys()).map(String).sort()
  return {
    sessions: keys.filter((k) => k.startsWith('experimentSession:')),
    fieldNotes: keys.filter((k) => k.startsWith('fieldObservation:')),
    decisions: keys.filter((k) => k.startsWith('townChallenge:')),
  }
}

// Keys a teacher results file may carry per experiment (C14 v2, unchanged by V3.2).
const RESULT_EXPERIMENT_KEYS = new Set(['experimentId', 'completed', 'mastered', 'predictionGrade', 'explanationAttempts', 'explanationFirstTryAll', 'reflection', 'predictionChoice', 'firstTryMisses', 'evidence'])
const V32_WORDS = /townChallenge|challengeId|choiceId|justificationId|pier-protection|shipyard-anode|application|achievement|announced|rank|applied|harbour-protector|fieldObservation|provenance|relatedExperimentId|G11-FIELD-NOTE|townVisual|galvan/i

/** The teacher file is unchanged in shape: six labs only, existing fields only, nothing from V3.2. */
function expectTeacherFileClean(text: string) {
  expect(text).not.toMatch(V32_WORDS)
  for (const r of ranks) expect(text).not.toContain(r.title)
  for (const id of ACHIEVEMENT_IDS) expect(text).not.toContain(id)
  const parsed = parseResultFile(text)
  expect(parsed.ok).toBe(true)
  if (!parsed.ok) return
  expect(Object.keys(parsed.value).sort()).toEqual(['classId', 'experiments', 'exportedAt', 'nickname', 'resultId'])
  for (const e of parsed.value.experiments) {
    expect((OFFICIAL_EXPERIMENT_IDS as readonly string[]).includes(e.experimentId)).toBe(true)
    for (const key of Object.keys(e)) expect(RESULT_EXPERIMENT_KEYS.has(key)).toBe(true)
  }
}

// ---- Invariants checked after every step -------------------------------------

let previous: { explore: Picture; cls: Picture; teacher: string } | null = null

/**
 * Loads both learners twice (same evidence, same picture), checks the rules
 * that hold at every step, and that the learner this step did not touch is
 * exactly as it was. Returns the new state for step-specific assertions.
 */
async function audit(touched: 'explore' | 'class' | 'none', opts: { classLab?: boolean } = {}) {
  const before = await evidenceKeys()
  const explore = await picture(EXPLORE)
  const cls = await picture(CLASS)
  // Deterministic, and reading never writes evidence.
  expect(await picture(EXPLORE)).toEqual(explore)
  expect(await picture(CLASS)).toEqual(cls)
  expect(await evidenceKeys()).toEqual(before)

  for (const p of [explore, cls]) {
    const done = p.projection.tasks.filter((t) => t.category === 'official' && t.status === 'done').length
    expect(p.projection.official).toEqual({ completed: done, total: 6 })
    expect(p.officialWithoutOptional).toEqual(p.projection.official)
    expect(OFFICIAL_EXPERIMENT_IDS.filter((id) => p.marks[id].completed)).toHaveLength(done)
    expect(p.rank).toBe(rankForCompleted(done).id)
    expect(p.hub.map((h) => [h.id, h.state, h.next, h.lockedBy ?? undefined])).toEqual(p.route.map((r) => [r.experimentId, r.state, r.isNext, r.lockedBy]))
    // Mastered only where the lab has a decision and it is done; never for the other four.
    for (const r of p.route) {
      if (r.state === 'mastered') expect(p.marks[r.experimentId]).toEqual({ completed: true, applied: true })
      if (p.marks[r.experimentId].applied === null) expect(r.state).not.toBe('mastered')
    }
  }
  expect(explore.projection.scope).toBe(EXPLORE)
  expect(cls.projection.scope).toBe(CLASS)

  const teacher = await teacherText()
  expectTeacherFileClean(teacher)

  if (previous) {
    // Isolation: a step in one scope leaves the other learner exactly as it was.
    if (touched !== 'explore') expect(explore).toEqual(previous.explore)
    if (touched !== 'class') expect(cls).toEqual(previous.cls)
    // The teacher file follows only the class learner's official labs.
    if (!opts.classLab) expect(teacher).toBe(previous.teacher)
  }
  previous = { explore, cls, teacher }
  return previous
}

/** After an optional step (field note or decision): the official side is untouched. */
function expectOfficialUnchanged(before: Picture, after: Picture) {
  expect(after.projection.official).toEqual(before.projection.official)
  expect(officialRows(after)).toEqual(officialRows(before))
  expect(after.rank).toBe(before.rank)
  for (const id of OFFICIAL_EXPERIMENT_IDS) expect(after.marks[id].completed).toBe(before.marks[id].completed)
}

// ---- The journey -------------------------------------------------------------

beforeAll(async () => {
  await db.delete()
  await db.open()
  // Result ids are random; fix this one so the whole results file text can be compared.
  vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000011')
})

afterAll(() => {
  vi.restoreAllMocks()
})

// The steps share one device and its state, and run in order (Vitest runs a file's tests sequentially).
describe('G11: one learner device through the whole V3.2 progression', () => {
  it('step 1: an explore learner and a class learner (class pack imported) start with nothing', async () => {
    await ensureExploreProfile(db)
    const pack = parseClassPack(createClassPackText(CLASS_RECORD))
    expect(pack.ok).toBe(true)
    if (!pack.ok) return
    expect(await importClassPack(pack.value, db)).toBe('added')
    const classroom = (await db.classes.get(CLASS_ID))!
    CLASS = (await createClassProfile({ classroom, nickname: 'Kofi', copyExploreProgress: false, database: db })).id
    // First hub visit for each learner: nothing earned yet, so the "already announced" record is seeded silently.
    for (const scope of [EXPLORE, CLASS]) {
      expect(await syncAnnouncements(scope, db)).toEqual({ achievements: [], rank: null, next: { version: 1, achievements: [], rank: 'coastal-observer' } })
    }

    const { explore, cls, teacher } = await audit('none')
    for (const p of [explore, cls]) {
      expect(p.projection.official.completed).toBe(0)
      expect(p.achievements).toEqual([])
      expect(p.rank).toBe('coastal-observer')
      expect(statusOf(p, 'application:pier-protection')?.available).toBe(false)
      expect(statusOf(p, 'application:shipyard-anode')?.available).toBe(false)
      expect(p.visual).toEqual({ pier: 'corroded', pierPlanUnknown: false, shipyardAnode: false, workshopSamples: false, marketCoatingStall: false })
    }
    expect(explore.route.map((r) => r.state)).toEqual(['available', 'locked', 'locked', 'locked', 'locked', 'locked'])
    // Teacher override: the class's assigned labs (Exp3, Exp4) are open; Exp2 stays locked behind Exp1.
    expect(cls.route.map((r) => r.state)).toEqual(['available', 'locked', 'available', 'available', 'locked', 'locked'])
    expect(JSON.parse(teacher).data.experiments).toEqual([])
  })

  it('step 2: explore completes Exp1 (rules v2 stamp) with a wrong first explanation answer, then the right one', async () => {
    const exp1 = completeOfficially(def('corrosion-exposure'), { missFirst: ['exposure-protect-choice'] })
    await saveExperimentSession(EXPLORE, exp1, db)
    const saved = (await loadExperimentSession(EXPLORE, def('corrosion-exposure'), db)).state
    // New trials carry the real version 2 stamp, and the 15–20-minute note it needs.
    const trials = saved.checkpoints.filter((c) => c.kind === 'trial')
    expect(new Set(trials.map((c) => c.attempt)).size).toBe(4) // the four cups
    expect(trials.every((c) => c.rulesVersion === 2)).toBe(true)
    expect(saved.explainAttempts.some((a) => a.itemId === 'exposure-protect-choice' && !a.correct)).toBe(true)

    const { explore } = await audit('explore')
    expect(statusOf(explore, 'official:corrosion-exposure')?.status).toBe('done')
    // The wrong first answer costs the learner nothing (only the teacher's first-try field sees it).
    expect(statusOf(explore, 'official:corrosion-exposure')?.investigationStatus).toBe('completed')
    expect(explore.marks['corrosion-exposure']).toEqual({ completed: true, applied: false })
    expect(stateOf(explore, 'corrosion-exposure')).toBe('completed')
    expect(explore.route[1]).toMatchObject({ state: 'available', isNext: true })
    expect(explore.rank).toBe('junior-investigator')
    // Protection specialist despite the wrong first answer: achievements never count first tries.
    expect(sorted(explore.achievements)).toEqual(['corrosion-detective', 'keen-observer', 'protection-specialist', 'scientific-thinker'])
    // Gate both: the pier opens now; the shipyard still waits for Exp3.
    expect(statusOf(explore, 'application:pier-protection')?.available).toBe(true)
    expect(statusOf(explore, 'application:shipyard-anode')?.available).toBe(false)
    expect(explore.hub[0]!.decisions).toHaveLength(1)
    expect(explore.visual.pier).toBe('corroded') // completing Exp1 alone changes no structure
  })

  it('step 3: explore completes Exp2 and Exp3 and starts Exp4', async () => {
    await saveExperimentSession(EXPLORE, completeOfficially(def('mr-copper-miss-sulfate')), db)
    await saveExperimentSession(EXPLORE, completeOfficially(def('fruit-juice-objective'), { missFirst: ['fruit-juice-transfer-shipyard'] }), db)
    await saveExperimentSession(EXPLORE, completeOfficially(def('poly-coat'), { skipExplanation: true }), db)

    const { explore } = await audit('explore')
    expect(explore.projection.official.completed).toBe(3)
    expect(explore.rank).toBe('materials-explorer')
    expect(explore.route.map((r) => r.state)).toEqual(['completed', 'completed', 'completed', 'in-progress', 'locked', 'locked'])
    expect(explore.route.find((r) => r.isNext)?.experimentId).toBe('poly-coat')
    expect(sorted(explore.achievements)).toEqual(['circuit-explorer', 'corrosion-detective', 'keen-observer', 'metal-master', 'protection-specialist', 'scientific-thinker'])
    expect(statusOf(explore, 'application:shipyard-anode')?.available).toBe(true)
    expect(explore.visual).toMatchObject({ workshopSamples: true, marketCoatingStall: false, shipyardAnode: false })
  })

  it('step 4: explore saves field notes (manual, photo-based with no photo kept, curated); 6/6 does not move', async () => {
    const before = previous!.explore
    await saveFieldObservation(fieldNote(EXPLORE, 'note-rust', 'field:visible-corrosion', ['visible-corrosion'], 'field-manual', 100), db)
    await saveFieldObservation(fieldNote(EXPLORE, 'note-coat', 'field:protective-coating', ['protective-coating'], 'field-photo', 101), db)
    await saveFieldObservation(fieldNote(EXPLORE, 'note-pair', 'field:coated-vs-uncoated', ['coated-object', 'uncoated-object'], 'curated-example', 102), db)
    // Saving the same note again (the learner edits and saves) is the same observation.
    await saveFieldObservation(fieldNote(EXPLORE, 'note-rust', 'field:visible-corrosion', ['visible-corrosion'], 'field-manual', 100), db)

    const { explore } = await audit('explore')
    expectOfficialUnchanged(before, explore)
    expect((await evidenceKeys()).fieldNotes).toHaveLength(3)
    // Each note is linked to a lab (Exp1 or Exp4), as Field Scan saves it, and still moves nothing official.
    expect((await loadTaskView(EXPLORE, db)).evidence.fieldObservations.map((o) => [o.id, o.relatedExperimentId])).toEqual([
      ['note-rust', 'corrosion-exposure'],
      ['note-coat', 'poly-coat'],
      ['note-pair', 'poly-coat'],
    ])
    expect(statusOf(explore, 'official:poly-coat')?.status).toBe('in-progress')
    expect(explore.projection.tasks.filter((t) => t.category === 'field').map((t) => t.status)).toEqual(['done', 'done', 'done'])
    expect(sorted(explore.achievements)).toEqual(sorted([...before.achievements, 'field-researcher']))
    expect(explore.visual).toEqual(before.visual)
  })

  it('step 5: explore pier decision: a wrong plan, a winning plan, then a wrong re-check that keeps the winning plan', async () => {
    const before = previous!.explore
    await check(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, 'seawater-rinse', 'harder-surface', 200)
    const wrongFirst = await audit('explore')
    expectOfficialUnchanged(before, wrongFirst.explore)
    expect(statusOf(wrongFirst.explore, 'application:pier-protection')?.status).toBe('in-progress')
    expect(stateOf(wrongFirst.explore, 'corrosion-exposure')).toBe('completed')
    expect(wrongFirst.explore.visual.pier).toBe('corroded')

    await check(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, 'galvanise', 'zinc-corrodes-instead', 201)
    const won = await audit('explore')
    expectOfficialUnchanged(before, won.explore)
    expect(stateOf(won.explore, 'corrosion-exposure')).toBe('mastered')
    expect(won.explore.marks['corrosion-exposure']).toEqual({ completed: true, applied: true })
    expect(sorted(won.explore.achievements)).toEqual(sorted([...before.achievements, 'harbour-protector']))
    expect(sorted(wrongFirst.explore.achievements)).toEqual(sorted(before.achievements))
    expect(won.explore.visual.pier).toBe('galvanised')

    await check(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, 'paint-coat', 'harder-surface', 202)
    const rechecked = await audit('explore')
    const record = await loadTownChallenge(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, db)
    expect(record).toEqual({ version: 1, challengeId: PIER_PROTECTION_CHALLENGE_ID, completed: true, firstTryComplete: false, choiceId: 'galvanise', justificationId: 'zinc-corrodes-instead', attempts: 3, updatedAt: 202 })
    // Attempts went up; nothing the learner sees changed.
    expect({ ...rechecked.explore }).toEqual({ ...won.explore })
  })

  it('step 6: explore shipyard decision right first time, then a wrong re-check that keeps the winning plan', async () => {
    const before = previous!.explore
    await check(EXPLORE, SHIPYARD_ANODE_CHALLENGE_ID, 'zinc-anode', 'zinc-more-reactive', 300)
    const won = await audit('explore')
    await check(EXPLORE, SHIPYARD_ANODE_CHALLENGE_ID, 'copper-plate', 'seals-out-water', 301)
    const rechecked = await audit('explore')

    expect(await loadTownChallenge(EXPLORE, SHIPYARD_ANODE_CHALLENGE_ID, db)).toMatchObject({ completed: true, firstTryComplete: true, choiceId: 'zinc-anode', attempts: 2 })
    expect(rechecked.explore).toEqual(won.explore)
    expectOfficialUnchanged(before, rechecked.explore)
    expect(stateOf(rechecked.explore, 'fruit-juice-objective')).toBe('mastered')
    expect(rechecked.explore.visual).toEqual({ pier: 'galvanised', pierPlanUnknown: false, shipyardAnode: true, workshopSamples: true, marketCoatingStall: false })
    // Two applications done, three labs done: still 3/6 and the same rank.
    expect(rechecked.explore.projection.official.completed).toBe(3)
  })

  it('step 7: the class learner works in its own scope; the explore learner is untouched', async () => {
    await saveExperimentSession(CLASS, completeOfficially(def('fruit-juice-objective'), { missFirst: ['fruit-juice-transfer-shipyard'] }), db)
    const lab = await audit('class', { classLab: true })
    expect(lab.cls.projection.official.completed).toBe(1)
    expect(stateOf(lab.cls, 'fruit-juice-objective')).toBe('completed')
    expect(statusOf(lab.cls, 'application:shipyard-anode')?.available).toBe(true)
    expect(statusOf(lab.cls, 'application:pier-protection')?.available).toBe(false) // Exp1 not done in this scope
    expect(lab.cls.visual).toEqual({ pier: 'corroded', pierPlanUnknown: false, shipyardAnode: false, workshopSamples: false, marketCoatingStall: false })
    const file = parseResultFile(lab.teacher)
    expect(file.ok && file.value.experiments.map((e) => [e.experimentId, e.completed, e.firstTryMisses])).toEqual([['fruit-juice-objective', true, ['fruit-juice-transfer-shipyard']]])
    expect(sorted(lab.cls.achievements)).toEqual(['circuit-explorer', 'protection-specialist'])

    // Linked to Exp4, which this class is assigned: a leak would add Exp4 to the teacher file.
    await saveFieldObservation(fieldNote(CLASS, 'note-coat', 'field:protective-coating', ['protective-coating'], 'field-manual', 400), db)
    await check(CLASS, SHIPYARD_ANODE_CHALLENGE_ID, 'paint-over-rust', 'seals-out-water', 401)
    await check(CLASS, SHIPYARD_ANODE_CHALLENGE_ID, 'zinc-anode', 'zinc-more-reactive', 402)
    const { cls, teacher } = await audit('class')
    expectOfficialUnchanged(lab.cls, cls)
    expect(teacher).toBe(lab.teacher) // a note and a decision never reach the teacher file
    expect(stateOf(cls, 'fruit-juice-objective')).toBe('mastered')
    expect(cls.visual.shipyardAnode).toBe(true)
    expect(sorted(cls.achievements)).toEqual(['circuit-explorer', 'field-researcher', 'protection-specialist'])
    // Same note id in both scopes: two records, one per learner, never shared.
    expect((await evidenceKeys()).fieldNotes).toEqual([
      'fieldObservation:explore:note-coat',
      'fieldObservation:explore:note-pair',
      'fieldObservation:explore:note-rust',
      `fieldObservation:${CLASS}:note-coat`,
    ])
  })

  let backupText = ''
  let saved: { explore: Picture; cls: Picture; teacher: string; keys: Awaited<ReturnType<typeof evidenceKeys>>; dashboard: unknown }

  /** What the teacher dashboard reads: the class's imported result payloads, summarised. */
  async function dashboard() {
    const rows = await db.results.where('classId').equals(CLASS_ID).toArray()
    return { rows: rows.map((r) => r.payload), summaries: experimentEvidenceSummaries(rows.map((r) => r.payload as ResultData)) }
  }

  it('step 8: the teacher imports the results file, achievements are announced, and the device is backed up', async () => {
    const parsedResult = parseResultFile(previous!.teacher)
    expect(parsedResult.ok).toBe(true)
    if (!parsedResult.ok) return
    expect(await importResultData(parsedResult.value, db)).toBe('added')
    // Importing the class pack and the results file a second time adds nothing.
    const packAgain = parseClassPack(createClassPackText(CLASS_RECORD))
    if (!packAgain.ok) throw new Error(packAgain.error)
    expect(await importClassPack(packAgain.value, db)).toBe('alreadyPresent')
    expect((await createClassProfile({ classroom: (await db.classes.get(CLASS_ID))!, nickname: 'Kofi', copyExploreProgress: false, database: db })).id).toBe(CLASS)
    const resultAgain = parseResultFile(previous!.teacher)
    if (!resultAgain.ok) throw new Error(resultAgain.error)
    expect(await importResultData(resultAgain.value, db)).toBe('duplicate')
    expect([await db.profiles.count(), await db.classes.count(), await db.results.count()]).toEqual([2, 1, 1])
    // The "already announced" UI preference (not evidence) exists for both learners.
    // Back at the hub, each learner hears about exactly what they earned since step 1, in display order.
    const exploreAll = ACHIEVEMENT_IDS.filter((id) => previous!.explore.achievements.includes(id))
    expect(exploreAll).toHaveLength(8)
    const exploreNews = await syncAnnouncements(EXPLORE, db)
    expect(exploreNews?.achievements).toEqual(exploreAll)
    expect(exploreNews?.rank?.id).toBe('materials-explorer')
    const classNews = await syncAnnouncements(CLASS, db)
    expect(classNews?.achievements).toEqual(['circuit-explorer', 'protection-specialist', 'field-researcher'])
    expect(classNews?.rank?.id).toBe('junior-investigator')
    expect(await loadAnnounced(EXPLORE, db)).toEqual({ version: 1, achievements: exploreAll, rank: 'materials-explorer' })
    // Announced once: a second visit has nothing new.
    expect(await syncAnnouncements(EXPLORE, db)).toMatchObject({ achievements: [], rank: null })

    const state = await audit('none')
    backupText = await exportBackup(db, EXPORTED_AT)
    const file = JSON.parse(backupText) as BackupFile
    expect(file.schemaVersion).toBe(7)
    expect(file.data.experimentSessions?.map((s) => `${s.profileId}:${s.experimentId}`)).toEqual([
      'explore:corrosion-exposure',
      'explore:fruit-juice-objective',
      'explore:mr-copper-miss-sulfate',
      'explore:poly-coat',
      `${CLASS}:fruit-juice-objective`,
    ])
    expect(file.data.fieldObservations).toHaveLength(4)
    expect(file.data.fieldObservations?.every((o) => o.photo === null && o.classification === null)).toBe(true)
    expect(file.data.townChallenges?.map((a) => `${a.profileId}:${a.record.challengeId}:${a.record.choiceId}:${a.record.attempts}`)).toEqual([
      'explore:pier-protection:galvanise:3',
      'explore:shipyard-anode:zinc-anode:2',
      `${CLASS}:shipyard-anode:zinc-anode:2`,
    ])
    expect(file.data.results).toHaveLength(1)
    // No stored progression: the file carries only the known tables and evidence, and no mark, rank,
    // achievement, announcement, route or preference record. (Lab content text may use ordinary words
    // like "ranking", so keys and ids are checked, not prose.)
    expect(Object.keys(file.data).sort()).toEqual(['classes', 'experimentSessions', 'fieldObservations', 'profiles', 'results', 'townChallenges'])
    expect(backupText).not.toMatch(/"(announced\w*|achievements?|earned|ranks?|marks|routeStates?|taskPreference|townVisual|visual)"\s*:/i)
    expect(backupText).not.toMatch(/announcedAchievements:|taskPreference:/)
    for (const id of ACHIEVEMENT_IDS) expect(backupText).not.toContain(`"${id}"`)
    for (const r of ranks) expect(backupText).not.toContain(`"${r.id}"`)
    saved = { ...state, keys: await evidenceKeys(), dashboard: await dashboard() }
    expect(saved.keys.sessions).toHaveLength(5)
    expect(saved.keys.decisions).toHaveLength(3)
  })

  it('step 9: clearing the device removes every learner’s evidence', async () => {
    await clearAllData(db)
    expect(await evidenceKeys()).toEqual({ sessions: [], fieldNotes: [], decisions: [] })
    expect(await db.profiles.get(CLASS)).toBeUndefined()
    const explore = await picture(EXPLORE)
    expect(explore.projection.official.completed).toBe(0)
    expect(explore.achievements).toEqual([])
    expect(explore.visual.pier).toBe('corroded')
    expect(await loadAnnounced(EXPLORE, db)).toBeNull()
  })

  /** After a restore: every learner's picture, the teacher file and dashboard are exactly what was saved. */
  async function expectAsSaved() {
    previous = null
    const state = await audit('none')
    expect(state.explore).toEqual(saved.explore)
    expect(state.cls).toEqual(saved.cls)
    expect(state.teacher).toBe(saved.teacher)
    expect(await evidenceKeys()).toEqual(saved.keys)
    expect(await dashboard()).toEqual(saved.dashboard)
    expect(await db.profiles.count()).toBe(2)
    expect(await db.classes.count()).toBe(1)
    expect(await db.results.count()).toBe(1)
    // The UI preference never travels: it is rebuilt on this device, not restored.
    expect(await loadAnnounced(EXPLORE, db)).toBeNull()
    // Exp1's rules v2 stamp survives the round trip.
    const exp1 = (await loadExperimentSession(EXPLORE, def('corrosion-exposure'), db)).state
    expect(exp1.checkpoints.filter((c) => c.kind === 'trial').every((c) => c.rulesVersion === 2)).toBe(true)
    // The winning plans are still the saved pairs.
    expect(await loadTownChallenge(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, db)).toMatchObject({ choiceId: 'galvanise', attempts: 3 })
  }

  it('step 10: restoring the backup gives back the identical progression for both learners', async () => {
    const parsed = parseBackup(backupText)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(backupPreview(parsed.backup)).toMatchObject({ profiles: 2, classes: 1, results: 1, labSessions: 5, fieldNotes: 4, applications: 3, schemaVersion: 7 })
    await restoreBackup(parsed.backup, db)
    await expectAsSaved()
  })

  it('step 11: importing the same file twice more replaces (never merges), adds no duplicate and changes nothing', async () => {
    for (let i = 0; i < 2; i++) {
      // Work done after the backup: a stray note and a further decision check, in both scopes.
      await saveFieldObservation(fieldNote(EXPLORE, `stray-${i}`, 'field:visible-corrosion', ['visible-corrosion'], 'field-manual', 900 + i), db)
      await saveFieldObservation(fieldNote(CLASS, `stray-${i}`, 'field:protective-coating', ['protective-coating'], 'field-manual', 900 + i), db)
      await check(EXPLORE, PIER_PROTECTION_CHALLENGE_ID, 'zinc-anodes', 'zinc-corrodes-instead', 910 + i)
      await check(CLASS, SHIPYARD_ANODE_CHALLENGE_ID, 'copper-plate', 'zinc-stronger', 920 + i)
      expect((await evidenceKeys()).fieldNotes).toHaveLength(saved.keys.fieldNotes.length + 2)
      expect((await picture(EXPLORE)).visual.pier).toBe('anode')
      expect((await loadTownChallenge(CLASS, SHIPYARD_ANODE_CHALLENGE_ID, db))?.attempts).toBe(3)

      const parsed = parseBackup(backupText)
      if (!parsed.ok) throw new Error(parsed.error)
      await restoreBackup(parsed.backup, db)
      await expectAsSaved()
      // The file replaced the later work: no stray note, both decisions as saved.
      expect((await loadTownChallenge(CLASS, SHIPYARD_ANODE_CHALLENGE_ID, db))?.attempts).toBe(2)
    }
    // A backup made now is byte-for-byte the one restored.
    expect(await exportBackup(db, EXPORTED_AT)).toBe(backupText)
    // Restored work is not celebrated again: with no "already announced" record, the current set is recorded silently.
    for (const scope of [EXPLORE, CLASS]) {
      expect(await syncAnnouncements(scope, db)).toMatchObject({ achievements: [], rank: null })
      expect(await syncAnnouncements(scope, db)).toMatchObject({ achievements: [], rank: null })
    }
    expect((await loadAnnounced(EXPLORE, db))?.achievements).toEqual(saved.explore.achievements)
    // Announcing writes only the UI preference, never evidence.
    expect(await evidenceKeys()).toEqual(saved.keys)
  })
})
