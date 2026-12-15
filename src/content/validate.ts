import type {
  DialogueScene,
  LessonPlan,
  Mission,
  QuizQuestion,
  SimulationValues,
  SourcedValue,
} from './types'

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

function sourceProblems(group: string, values: Partial<Record<string, SourcedValue>>): string[] {
  const problems: string[] = []
  for (const [key, v] of Object.entries(values)) {
    if (!v) continue
    if (v.source.trim() === '') {
      problems.push(`Simulation value ${group}.${key} has no source`)
    } else if (v.placeholder && !v.source.startsWith('PLACEHOLDER')) {
      problems.push(`Simulation value ${group}.${key} is a placeholder but its source doesn't start with "PLACEHOLDER"`)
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
  problems.push(...sourceProblems('potentialsV', c.simulation.potentialsV))
  problems.push(...sourceProblems('environmentFactors', c.simulation.environmentFactors))
  return problems
}
