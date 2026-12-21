import { describe, expect, it } from 'vitest'
import { dialogue } from './dialogue'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'
import { simulation } from './simulation'
import { careers } from './careers'
import { characters } from './characters'
import type { CareerCard, Character, DialogueScene, LessonPlan, MetalId, Mission, QuizQuestion } from './types'
import { town } from './town'
import type { TownSpec } from './types'
import { type ContentBundle, validateContent } from './validate'

const shipped: ContentBundle = { missions, dialogue, quiz, lessonPlans, simulation, characters, careers, town }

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
  missions: [],
  dialogue: [],
  quiz: [],
  lessonPlans: [],
  simulation: structuredClone(simulation),
  characters: [character('mentor'), character('crew')],
  careers: [card],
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
  prediction: { id: 'p', prompt: 'Which metal will corrode?', galvanicPair: ['Fe', 'Cu'] },
  explainQuestionIds: [],
  bench: { stripAllowanceUm: 100 },
  fix: {
    budget: 100,
    designLifeYears: 20,
    environment: { kind: 'seawater', temperatureC: { value: 25, unit: '°C', source: 'PLACEHOLDER: x', placeholder: true } },
    steelAreaM2: 4,
    galvanicPartner: { metal: 'Cu', areaM2: 1 },
    allowanceUm: { value: 1000, unit: 'µm', source: 'PLACEHOLDER: x', placeholder: true },
    options: [],
  },
  careerCardId: 'card',
  mentorId: 'mentor',
  crewId: 'crew',
})

const scenes = [scene('brief'), scene('success'), scene('failure')]

describe('validateContent', () => {
  it('rejects a town with a duplicate id, a level outside 0..1, or a playable structure with no missionId', () => {
    const [shipyard, bridge, pipeline, ...rest] = structuredClone(town).structures
    if (!shipyard || !bridge || !pipeline) throw new Error('town structures missing')
    const bad: TownSpec = {
      ...town,
      structures: [{ ...shipyard, missionId: '' }, { ...bridge, id: 'shipyard' }, { ...pipeline, unsolvedLevel: 1.5 }, ...rest],
    }
    const problems = validateContent({ ...shipped, town: bad })
    // The renamed bridge also no longer matches its mission id.
    expect(problems).toHaveLength(4)
  })

  it("rejects a town structure whose id is not its mission id (routes, saved progress and the restore link all use one id)", () => {
    const [shipyard, ...rest] = structuredClone(town).structures
    if (!shipyard) throw new Error('town structures missing')
    const bad: TownSpec = { ...town, structures: [{ ...shipyard, missionId: 'harbour' }, ...rest] }
    expect(validateContent({ ...shipped, town: bad })).toEqual([
      'Town structure "shipyard" has mission id "harbour", and the two must be the same',
    ])
  })

  it('rejects a town whose ambient spots do not match its counts', () => {
    const bad: TownSpec = { ...town, ambientTiles: { ...town.ambientTiles, canoes: town.ambientTiles.canoes.slice(1) } }
    expect(validateContent({ ...shipped, town: bad })).toEqual([
      `The town has ${town.ambient.canoes} canoes but ${town.ambient.canoes - 1} spots for them`,
    ])
  })

  it('accepts the shipped content', () => {
    expect(validateContent(shipped)).toEqual([])
  })

  it('requires a galvanic partner for the current shipyard visual and scenario', () => {
    const incompleteShipyard = mission('m1')
    incompleteShipyard.fix.galvanicPartner = undefined
    const problems = validateContent({ ...empty(), dialogue: scenes, missions: [incompleteShipyard] })
    expect(problems).toEqual(['Shipyard mission "m1" requires a galvanic partner for its boat visual and scenario'])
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
    }
    const problems = validateContent({ ...empty(), quiz: [q], lessonPlans: [lp] })
    expect(problems).toHaveLength(2)
    expect(problems.join(' ')).toContain('ghost')
    expect(problems.join(' ')).toContain('phantom')
  })

  it('flags a lesson plan pointing at a missing experiment, and accepts the shipped fruit-juice lesson', () => {
    const lp: LessonPlan = {
      id: 'lp-exp',
      missionId: 'shipyard',
      experimentId: 'no-such-experiment',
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
    }
    const problems = validateContent({ ...shipped, lessonPlans: [lp] })
    expect(problems.join(' ')).toContain('no-such-experiment')
    // The shipped bundle (with the real Exp3 lesson entry) stays clean.
    const shippedProblems = validateContent(shipped)
    expect(shippedProblems.filter((p) => p.includes('Lesson plan'))).toEqual([])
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

  const withMission = (m: Mission, extra: Partial<ContentBundle> = {}): ContentBundle => ({
    ...empty(),
    dialogue: scenes,
    missions: [m],
    ...extra,
  })
  const q = (id: string, over: Partial<QuizQuestion> = {}): QuizQuestion => ({
    id,
    missionId: 'm1',
    prompt: 'Why?',
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctChoiceId: 'a',
    hint: 'Look again.',
    galvanicPair: null,
    ...over,
  })

  it('rejects a prediction on an unconfirmed pair or a pair with no anode', () => {
    const pred = (galvanicPair: [MetalId, MetalId]) => ({ ...mission('m1'), prediction: { id: 'p', prompt: 'x', galvanicPair } })
    expect(validateContent(withMission(pred(['Fe', 'Cu'])))).toEqual([])
    const sn = validateContent(withMission(pred(['Sn', 'Cu'])))
    expect(sn).toHaveLength(1)
    expect(sn[0]).toContain('unconfirmed')
    const same = validateContent(withMission(pred(['Fe', 'Fe'])))
    expect(same).toHaveLength(1)
    expect(same[0]).toContain('no anode')
  })

  it('rejects a scene with more than three lines', () => {
    const long: DialogueScene = {
      id: 'brief',
      characterId: 'mentor',
      lines: Array.from({ length: 4 }, () => ({ text: 'Hi.', expression: 'neutral' as const })),
    }
    const c = { ...withMission(mission('m1')), dialogue: [long, scene('success'), scene('failure')] }
    const problems = validateContent(c)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('"brief"')
  })

  it('rejects a scene whose character does not exist', () => {
    const c = { ...withMission(mission('m1')), dialogue: [{ ...scene('brief'), characterId: 'ghost' }, scene('success'), scene('failure')] }
    expect(validateContent(c).join(' ')).toContain('ghost')
  })

  it('rejects an explain question with no hint, or one that does not exist', () => {
    const m = { ...mission('m1'), explainQuestionIds: ['e1', 'e2', 'e3'] }
    const c = withMission(m, { quiz: [q('e1'), q('e2', { hint: null })] })
    const problems = validateContent(c)
    expect(problems).toHaveLength(2)
    expect(problems.join(' ')).toContain('"e2"')
    expect(problems.join(' ')).toContain('"e3"')
  })

  it('rejects a quiz answer that is not one of its choices', () => {
    const problems = validateContent({ ...empty(), missions: [], quiz: [q('bad', { missionId: null, correctChoiceId: 'z' })] })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('"bad"')
  })

  it('rejects a missing career card or character', () => {
    const m = { ...mission('m1'), careerCardId: 'nope', mentorId: 'nobody', crewId: 'crew' }
    const problems = validateContent(withMission(m))
    expect(problems).toHaveLength(2)
    expect(problems.join(' ')).toContain('nope')
    expect(problems.join(' ')).toContain('nobody')
    const badCard = { ...empty(), careers: [{ ...card, characterId: 'ghost' }] }
    expect(validateContent(badCard).join(' ')).toContain('ghost')
  })

  it('rejects a placeholder in mission physical values that does not say PLACEHOLDER', () => {
    const m = mission('m1')
    m.fix.allowanceUm = { value: 1000, unit: 'µm', source: 'a guess', placeholder: true }
    const problems = validateContent(withMission(m))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('allowanceUm')
  })
})
