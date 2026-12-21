import { describe, expect, it } from 'vitest'
import { experimentDefFor } from './experimentDefs'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'

const CORE = ['corrosion-exposure', 'fruit-juice-objective', 'poly-coat'] as const

const expectedTrace: Record<(typeof CORE)[number], string> = {
  'corrosion-exposure': 'pp. 3–8',
  'fruit-juice-objective': 'pp. 17–22',
  'poly-coat': 'pp. 23–28',
}

const expectedAssessmentWord: Record<(typeof CORE)[number], string> = {
  'corrosion-exposure': 'eight',
  'fruit-juice-objective': 'eight',
  'poly-coat': 'ten',
}

describe('core lesson plans', () => {
  it('covers exactly the three core labs, each linked to its mission and definition', () => {
    expect(lessonPlans.map((plan) => plan.experimentId)).toEqual([...CORE])
    for (const plan of lessonPlans) {
      expect(missions.some((m) => m.id === plan.missionId)).toBe(true)
      expect(experimentDefFor(plan.experimentId!)).toBeTruthy()
    }
  })

  it('has every required section populated, with the 13–18 audience and a pacing estimate', () => {
    for (const plan of lessonPlans) {
      expect(plan.audience).toContain('13–18')
      expect(plan.pacingEstimate).toContain('Estimate')
      for (const section of [
        plan.objectives,
        plan.apparatusOverview,
        plan.virtualSequence,
        plan.steps,
        plan.observationExamples,
        plan.misconceptions,
        plan.discussionPrompts,
        plan.assessment,
        plan.safetyNotes,
        plan.standards,
        plan.sourceTrace,
        plan.modelLeavesOut,
      ]) {
        expect(section.length).toBeGreaterThan(0)
        expect(section.every((item) => item.trim().length > 0)).toBe(true)
      }
      expect(plan.supervisedLabSafetyNote).toContain('risk assessment')
    }
  })

  it('traces each plan to its cKit guide pages and states the assessment size from the definition', () => {
    for (const plan of lessonPlans) {
      const id = plan.experimentId as (typeof CORE)[number]
      const def = experimentDefFor(id)!
      expect(plan.sourceTrace.join(' ')).toContain(expectedTrace[id])
      expect(plan.assessment.join(' ').toLocaleLowerCase()).toContain(expectedAssessmentWord[id])
      expect(def.explanation.length).toBeGreaterThan(0)
      // The mission quiz questions named in the assessment really travel with the linked mission.
      const mission = missions.find((m) => m.id === plan.missionId)!
      for (const qid of mission.explainQuestionIds) {
        expect(quiz.some((q) => q.id === qid && q.missionId === mission.id)).toBe(true)
      }
    }
  })

  it('records the guide example observations without turning them into rates', () => {
    const byId = new Map(lessonPlans.map((p) => [p.experimentId, p]))
    const exp1 = byId.get('corrosion-exposure')!.observationExamples.join(' ')
    expect(exp1).toContain('peroxide + salt has darkened and disintegrated')
    expect(exp1).toContain('not corrosion rates')

    const exp3 = byId.get('fruit-juice-objective')!.observationExamples.join(' ')
    for (const reading of ['1.800 V', '0.920 V', '0.820 V', '0.550 V', '0.400 V', '0.280 V']) {
      expect(exp3).toContain(reading)
    }
    expect(exp3).toContain('true 0 V')

    const exp4 = byId.get('poly-coat')!.observationExamples.join(' ')
    expect(exp4).toContain('little detectable reaction in water')
    expect(exp4).toContain('deposited copper')
    expect(exp4).toContain('labelled model extension')
  })
})
