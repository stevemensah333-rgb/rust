import { experimentDefs } from './experimentDefs'
import type { CareerCard, Character, LessonPlan, SimulationValues } from './types'

export interface ContentBundle {
  lessonPlans: LessonPlan[]
  simulation: SimulationValues
  characters: Character[]
  careers: CareerCard[]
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

/** Checks content for broken references and unsourced numbers. Returns one sentence per problem. */
export function validateContent(c: ContentBundle): string[] {
  const problems = [
    ...duplicateIds('lesson plan', c.lessonPlans),
    ...duplicateIds('character', c.characters),
    ...duplicateIds('career card', c.careers),
  ]
  const characterIds = new Set(c.characters.map((x) => x.id))
  for (const card of c.careers) {
    if (!characterIds.has(card.characterId)) {
      problems.push(`Career card "${card.id}" points at missing character "${card.characterId}"`)
    }
  }
  const experimentIds = new Set(experimentDefs.map((d) => d.experimentId))
  for (const lp of c.lessonPlans) {
    if (lp.experimentId !== undefined && !experimentIds.has(lp.experimentId)) {
      problems.push(`Lesson plan "${lp.id}" points at missing experiment "${lp.experimentId}"`)
    }
  }
  problems.push(...sourceProblems(c.simulation, '', false))
  return problems
}
