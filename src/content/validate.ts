import type { DialogueScene, LessonPlan, MetalId, Mission, QuizQuestion, SimulationValues } from './types'

export interface ContentBundle {
  missions: Mission[]
  dialogue: DialogueScene[]
  quiz: QuizQuestion[]
  lessonPlans: LessonPlan[]
  simulation: SimulationValues
}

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

function samePair(x: [MetalId, MetalId], y: [MetalId, MetalId]): boolean {
  return (x[0] === y[0] && x[1] === y[1]) || (x[0] === y[1] && x[1] === y[0])
}

/** Checks content for broken references and unsourced numbers. Returns one sentence per problem. */
export function validateContent(c: ContentBundle): string[] {
  const problems = [
    ...duplicateIds('mission', c.missions),
    ...duplicateIds('scene', c.dialogue),
    ...duplicateIds('quiz question', c.quiz),
    ...duplicateIds('lesson plan', c.lessonPlans),
  ]
  const sceneIds = new Set(c.dialogue.map((s) => s.id))
  const missionIds = new Set(c.missions.map((m) => m.id))

  for (const m of c.missions) {
    for (const sceneId of [m.briefSceneId, m.successSceneId, m.failureSceneId]) {
      if (!sceneIds.has(sceneId)) problems.push(`Mission "${m.id}" points at missing scene "${sceneId}"`)
    }
  }
  for (const q of c.quiz) {
    if (q.missionId !== null && !missionIds.has(q.missionId)) {
      problems.push(`Quiz question "${q.id}" points at missing mission "${q.missionId}"`)
    }
  }
  for (const lp of c.lessonPlans) {
    if (!missionIds.has(lp.missionId)) {
      problems.push(`Lesson plan "${lp.id}" points at missing mission "${lp.missionId}"`)
    }
  }
  for (const q of c.quiz) {
    const pair = q.galvanicPair
    if (pair && c.simulation.unconfirmedPairs.some((r) => samePair(r.applies, pair))) {
      problems.push(`Quiz question "${q.id}" uses unconfirmed pair ${pair[0]}–${pair[1]}`)
    }
  }
  problems.push(...sourceProblems(c.simulation, '', false))
  return problems
}
