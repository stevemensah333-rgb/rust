import { describe, expect, it } from 'vitest'
import { dialogue } from './dialogue'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'
import { simulation } from './simulation'
import type { DialogueScene, LessonPlan, MetalId, Mission, QuizQuestion } from './types'
import { type ContentBundle, validateContent } from './validate'

const shipped: ContentBundle = { missions, dialogue, quiz, lessonPlans, simulation }

const empty = (): ContentBundle => ({
  missions: [],
  dialogue: [],
  quiz: [],
  lessonPlans: [],
  simulation: structuredClone(simulation),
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
      galvanicPair: null,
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

  it('flags a quiz question that uses an unconfirmed pair, in either order', () => {
    const q = (id: string, pair: [MetalId, MetalId]): QuizQuestion => ({
      id,
      missionId: null,
      prompt: 'Which metal will corrode?',
      choices: [{ id: 'a', text: 'This one' }],
      correctChoiceId: 'a',
      hint: null,
      galvanicPair: pair,
    })
    const c = { ...empty(), quiz: [q('q1', ['Sn', 'Cu']), q('q2', ['Cu', 'Sn']), q('q3', ['Zn', 'Cu'])] }
    expect(validateContent(c)).toEqual([
      'Quiz question "q1" uses unconfirmed pair Sn–Cu',
      'Quiz question "q2" uses unconfirmed pair Cu–Sn',
    ])
  })
})
