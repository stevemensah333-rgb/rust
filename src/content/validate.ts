import { isUnconfirmedPair } from '../sim/potentials'
import { experimentDefs } from './experimentDefs'
import type { CareerCard, Character, DialogueScene, LessonPlan, Mission, QuizQuestion, SimulationValues, TownSpec } from './types'

export interface ContentBundle {
  missions: Mission[]
  dialogue: DialogueScene[]
  quiz: QuizQuestion[]
  lessonPlans: LessonPlan[]
  simulation: SimulationValues
  characters: Character[]
  careers: CareerCard[]
  town?: TownSpec
}

const MAX_SCENE_LINES = 3

function duplicateIds(kind: string, items: { id: string }[]): string[] {
  const seen = new Set<string>()
  const problems: string[] = []
  for (const { id } of items) {
    if (seen.has(id)) problems.push(`Duplicate ${kind} id "${id}"`)
    seen.add(id)
  }
  return problems
}

/**
 * Walks the simulation data: every number must have a `source` on itself or an
 * object above it, and every source must be non-empty (and say PLACEHOLDER if
 * it is one).
 */
function sourceProblems(node: unknown, path: string, covered: boolean): string[] {
  if (typeof node === 'number') return covered ? [] : [`Simulation value ${path} has no source`]
  if (Array.isArray(node)) return node.flatMap((n, i) => sourceProblems(n, `${path}[${i}]`, covered))
  if (typeof node !== 'object' || node === null) return []
  const o = node as Record<string, unknown>
  const problems: string[] = []
  let coversChildren = covered
  if (typeof o.source === 'string') {
    if (o.source.trim() === '') {
      problems.push(`Simulation value ${path} has no source`)
    } else if (o.placeholder === true && !o.source.startsWith('PLACEHOLDER')) {
      problems.push(`Simulation value ${path} is a placeholder but its source doesn't start with "PLACEHOLDER"`)
    }
    coversChildren = true
  }
  for (const [key, value] of Object.entries(o)) {
    if (key === 'source') continue
    problems.push(...sourceProblems(value, path ? `${path}.${key}` : key, coversChildren))
  }
  return problems
}

/** Any placeholder number in a mission's physical values must say PLACEHOLDER in its source. */
function placeholderProblems(node: unknown, path: string): string[] {
  if (Array.isArray(node)) return node.flatMap((n, i) => placeholderProblems(n, `${path}[${i}]`))
  if (typeof node !== 'object' || node === null) return []
  const o = node as Record<string, unknown>
  const problems: string[] = []
  if (o.placeholder === true && !(typeof o.source === 'string' && o.source.startsWith('PLACEHOLDER'))) {
    problems.push(`Mission value ${path} is a placeholder but its source doesn't start with "PLACEHOLDER"`)
  }
  for (const [key, value] of Object.entries(o)) problems.push(...placeholderProblems(value, `${path}.${key}`))
  return problems
}

function townProblems(t: TownSpec): string[] {
  const problems = duplicateIds('town structure', t.structures)
  for (const s of t.structures) {
    if (!(s.unsolvedLevel >= 0 && s.unsolvedLevel <= 1)) {
      problems.push(`Town structure "${s.id}" has a rust level of ${s.unsolvedLevel}, and it must be from 0 to 1`)
    }
    if (s.availability === 'playable' && s.missionId.trim() === '') {
      problems.push(`Town structure "${s.id}" is playable but has no mission id`)
    }
    // The route (#/mission/<id>), saved progress and the restore link (?restored=<id>) all assume one id.
    if (s.missionId.trim() !== '' && s.missionId !== s.id) {
      problems.push(`Town structure "${s.id}" has mission id "${s.missionId}", and the two must be the same`)
    }
  }
  for (const kind of ['canoes', 'walkers', 'gulls'] as const) {
    if (t.ambientTiles[kind].length !== t.ambient[kind]) {
      problems.push(`The town has ${t.ambient[kind]} ${kind} but ${t.ambientTiles[kind].length} spots for them`)
    }
  }
  return problems
}

/** Checks content for broken references and unsourced numbers. Returns one sentence per problem. */
export function validateContent(c: ContentBundle): string[] {
  const problems = [
    ...duplicateIds('mission', c.missions),
    ...duplicateIds('scene', c.dialogue),
    ...duplicateIds('quiz question', c.quiz),
    ...duplicateIds('lesson plan', c.lessonPlans),
    ...duplicateIds('character', c.characters),
    ...duplicateIds('career card', c.careers),
  ]
  const sceneIds = new Set(c.dialogue.map((s) => s.id))
  const missionIds = new Set(c.missions.map((m) => m.id))
  const characterIds = new Set(c.characters.map((x) => x.id))
  const careerIds = new Set(c.careers.map((x) => x.id))
  const quizById = new Map(c.quiz.map((q) => [q.id, q]))

  for (const s of c.dialogue) {
    if (s.lines.length > MAX_SCENE_LINES) {
      problems.push(`Scene "${s.id}" has ${s.lines.length} lines, and the most allowed is ${MAX_SCENE_LINES}`)
    }
    if (!characterIds.has(s.characterId)) problems.push(`Scene "${s.id}" points at missing character "${s.characterId}"`)
  }
  for (const card of c.careers) {
    if (!characterIds.has(card.characterId)) {
      problems.push(`Career card "${card.id}" points at missing character "${card.characterId}"`)
    }
  }

  for (const m of c.missions) {
    for (const sceneId of [m.briefSceneId, m.successSceneId, m.failureSceneId]) {
      if (!sceneIds.has(sceneId)) problems.push(`Mission "${m.id}" points at missing scene "${sceneId}"`)
    }
  }
  for (const m of c.missions) {
    if (m.structure === 'shipyard' && !m.fix.galvanicPartner) {
      problems.push(`Shipyard mission "${m.id}" requires a galvanic partner for its boat visual and scenario`)
    }
    if (!careerIds.has(m.careerCardId)) problems.push(`Mission "${m.id}" points at missing career card "${m.careerCardId}"`)
    for (const [role, id] of [
      ['mentor', m.mentorId],
      ['crew', m.crewId],
    ] as const) {
      if (!characterIds.has(id)) problems.push(`Mission "${m.id}" points at missing ${role} character "${id}"`)
    }
    const [a, b] = m.prediction.galvanicPair
    if (a === b) {
      problems.push(`Mission "${m.id}" prediction ${a}–${b} has no anode, because both metals are the same`)
    } else if (isUnconfirmedPair(a, b, c.simulation)) {
      problems.push(`Mission "${m.id}" prediction uses unconfirmed pair ${a}–${b}`)
    }
    for (const qid of m.explainQuestionIds) {
      const q = quizById.get(qid)
      if (!q) problems.push(`Mission "${m.id}" points at missing explain question "${qid}"`)
      else if (!q.hint) problems.push(`Explain question "${qid}" has no hint`)
    }
    problems.push(...placeholderProblems(m.fix, `${m.id}.fix`))
  }
  for (const q of c.quiz) {
    if (!q.choices.some((ch) => ch.id === q.correctChoiceId)) {
      problems.push(`Quiz question "${q.id}" has an answer that is not one of its choices`)
    }
  }
  for (const q of c.quiz) {
    if (q.missionId !== null && !missionIds.has(q.missionId)) {
      problems.push(`Quiz question "${q.id}" points at missing mission "${q.missionId}"`)
    }
  }
  const experimentIds = new Set(experimentDefs.map((d) => d.experimentId))
  for (const lp of c.lessonPlans) {
    if (lp.missionId !== undefined && !missionIds.has(lp.missionId)) {
      problems.push(`Lesson plan "${lp.id}" points at missing mission "${lp.missionId}"`)
    }
    if (lp.experimentId !== undefined && !experimentIds.has(lp.experimentId)) {
      problems.push(`Lesson plan "${lp.id}" points at missing experiment "${lp.experimentId}"`)
    }
  }
  for (const q of c.quiz) {
    const pair = q.galvanicPair
    if (pair && isUnconfirmedPair(pair[0], pair[1], c.simulation)) {
      problems.push(`Quiz question "${q.id}" uses unconfirmed pair ${pair[0]}–${pair[1]}`)
    }
  }
  if (c.town) problems.push(...townProblems(c.town))
  problems.push(...sourceProblems(c.simulation, '', false))
  return problems
}
