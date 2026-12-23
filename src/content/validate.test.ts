import { describe, expect, it } from 'vitest'
import { lessonPlans } from './lessonPlans'
import { simulation } from './simulation'
import { careers } from './careers'
import { characters } from './characters'
import type { CareerCard, Character, LessonPlan } from './types'
import { type ContentBundle, validateContent } from './validate'

const shipped: ContentBundle = { lessonPlans, simulation, characters, careers }

const character = (id: string): Character => ({ id, name: id, role: 'Engineer', skin: '#6A4532' })
const card: CareerCard = {
  id: 'card',
  characterId: 'crew',
  role: 'Engineer',
  dayToDay: 'x',
  studied: 'x',
  fact: 'x',
  sources: [],
}

const empty = (): ContentBundle => ({
  lessonPlans: [],
  simulation: structuredClone(simulation),
  characters: [character('mentor'), character('crew')],
  careers: [card],
})

const plan = (id: string, experimentId?: string): LessonPlan => ({
  id,
  ...(experimentId ? { experimentId } : {}),
  title: 'Plan',
  audience: '',
  pacingEstimate: '',
  objectives: [],
  apparatusOverview: [],
  virtualSequence: [],
  steps: [],
  observationExamples: [],
  misconceptions: [],
  discussionPrompts: [],
  assessment: [],
  safetyNotes: [],
  supervisedLabSafetyNote: '',
  standards: [],
  sourceTrace: [],
  modelLeavesOut: [],
})

describe('validateContent', () => {
  it('accepts the shipped content', () => {
    expect(validateContent(shipped)).toEqual([])
  })

  it('flags duplicate ids within a collection', () => {
    const problems = validateContent({ ...empty(), characters: [character('a'), character('a'), character('crew')] })
    expect(problems).toEqual(['Duplicate character id "a"'])
  })

  it('flags a lesson plan pointing at a missing experiment', () => {
    const problems = validateContent({ ...empty(), lessonPlans: [plan('lp', 'no-such-experiment')] })
    expect(problems.join(' ')).toContain('no-such-experiment')
  })

  it('flags a career card whose character does not exist', () => {
    const badCard = { ...empty(), careers: [{ ...card, characterId: 'ghost' }] }
    expect(validateContent(badCard).join(' ')).toContain('ghost')
  })

  it('flags a simulation value without a source', () => {
    const c = empty()
    c.simulation.potentialsV.Cu.source = ''
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('Cu')
  })

  it('flags a placeholder value whose source does not start with "PLACEHOLDER"', () => {
    const c = empty()
    c.simulation.voltmeterJitterV = { value: 0.01, unit: 'V', source: 'guess', placeholder: true }
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('voltmeterJitterV')
  })

  it('flags a simulation number with no source anywhere above it', () => {
    const c = empty()
    ;(c.simulation as unknown as Record<string, unknown>).extra = { x: 1 }
    expect(validateContent(c)).toEqual(['Simulation value extra.x has no source'])
  })
})
