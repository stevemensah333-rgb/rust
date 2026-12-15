import { describe, expect, it } from 'vitest'
import { dialogue } from './dialogue'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'
import { simulation } from './simulation'
import type { DialogueScene, LessonPlan, Mission, QuizQuestion } from './types'
import { type ContentBundle, validateContent } from './validate'

const shipped: ContentBundle = { missions, dialogue, quiz, lessonPlans, simulation }

const empty = (): ContentBundle => ({
  missions: [],
  dialogue: [],
  quiz: [],
  lessonPlans: [],
  simulation: { potentialsV: {}, environmentFactors: {} },
})

const scene = (id: string): DialogueScene => ({
  id,
  characterId: 'mentor',
  lines: [{ text: 'Hi.', expression: 'neutral' }],
})

const mission = (id: string, briefSceneId = 'brief'): Mission => ({
  id,
  structure: 'shipyard',
  title: 'The shipyard',
  priority: 'core',
  ckitTopic: 'Activity series',
  briefSceneId,
  successSceneId: 'success',
  failureSceneId: 'failure',
})

const scenes = [scene('brief'), scene('success'), scene('failure')]

describe('validateContent', () => {
  it('accepts the shipped content', () => {
    expect(validateContent(shipped)).toEqual([])
  })

  it('flags duplicate ids within a collection', () => {
    const c = { ...empty(), dialogue: scenes, missions: [mission('m1'), mission('m1')] }
    expect(validateContent(c)).toEqual(['Duplicate mission id "m1"'])
  })

  it('flags a mission pointing at a missing scene', () => {
    const c = { ...empty(), dialogue: scenes, missions: [mission('m1', 'nope')] }
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('nope')
  })

  it('flags a quiz or lesson plan pointing at a missing mission', () => {
    const q: QuizQuestion = {
      id: 'q1',
      missionId: 'ghost',
      prompt: 'Which metal corrodes?',
      choices: [{ id: 'a', text: 'Zinc' }],
      correctChoiceId: 'a',
      hint: null,
    }
    const lp: LessonPlan = {
      id: 'lp1',
      missionId: 'phantom',
      title: 'Plan',
      objectives: [],
      steps: [],
      safetyNotes: [],
      standards: [],
      modelLeavesOut: [],
    }
    const problems = validateContent({ ...empty(), quiz: [q], lessonPlans: [lp] })
    expect(problems).toHaveLength(2)
    expect(problems.join(' ')).toContain('ghost')
    expect(problems.join(' ')).toContain('phantom')
  })

  it('flags a simulation value without a source', () => {
    const c = empty()
    c.simulation.potentialsV.Cu = { value: 0, unit: 'V', source: '', placeholder: false }
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('Cu')
  })

  it('flags a placeholder value whose source does not start with "PLACEHOLDER"', () => {
    const c = empty()
    c.simulation.environmentFactors.chloride = {
      value: 1,
      unit: '×',
      source: 'guess',
      placeholder: true,
    }
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('chloride')
  })
})
