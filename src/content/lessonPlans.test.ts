import { describe, expect, it } from 'vitest'
import { experimentDefFor } from './experimentDefs'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'

const CORE = ['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies'] as const

const expectedTrace: Record<(typeof CORE)[number], string> = {
  'corrosion-exposure': 'pp. 3–8',
  'mr-copper-miss-sulfate': 'pp. 9–16',
  'fruit-juice-objective': 'pp. 17–22',
  'poly-coat': 'pp. 23–28',
  'quick-silver': 'pp. 29–32',
  'silver-pennies': 'pp. 33–38',
}

const expectedAssessmentWord: Record<(typeof CORE)[number], string> = {
  'corrosion-exposure': 'eight',
  'mr-copper-miss-sulfate': 'eight',
  'fruit-juice-objective': 'eight',
  'poly-coat': 'ten',
  'quick-silver': 'five',
  'silver-pennies': 'eight',
}

describe('implemented lesson plans', () => {
  it('covers exactly the implemented labs, each linked to its definition (mission only where one exists)', () => {
    expect(lessonPlans.map((plan) => plan.experimentId)).toEqual([...CORE])
    for (const plan of lessonPlans) {
      // Exp2 is a workshop bench with no linked mission: missionId is omitted, never faked.
      if (plan.missionId !== undefined) expect(missions.some((m) => m.id === plan.missionId)).toBe(true)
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
      // Where a mission is linked, its quiz questions really travel with that mission.
      if (plan.missionId !== undefined) {
        const mission = missions.find((m) => m.id === plan.missionId)!
        for (const qid of mission.explainQuestionIds) {
          expect(quiz.some((q) => q.id === qid && q.missionId === mission.id)).toBe(true)
        }
      }
    }
  })

  it('records the guide example observations without turning them into rates', () => {
    const byId = new Map(lessonPlans.map((p) => [p.experimentId, p]))
    const exp1 = byId.get('corrosion-exposure')!.observationExamples.join(' ')
    expect(exp1).toContain('peroxide + salt has darkened and disintegrated')
    expect(exp1).toContain('not corrosion rates')

    const exp2 = byId.get('mr-copper-miss-sulfate')!.observationExamples.join(' ')
    expect(exp2).toContain('rapid reaction — a reddish copper deposit forms and bubbles rise')
    expect(exp2).toContain('oxide film')
    expect(exp2).toContain('blue fades')
    expect(exp2).toContain('dark/reddish copper deposit')
    expect(exp2).toContain('deposited copper, not rust')
    expect(exp2).toContain('solution clouds')
    expect(exp2).toContain('little visible change in the guide interval')
    expect(exp2).toContain('not timed rates')

    const exp3 = byId.get('fruit-juice-objective')!.observationExamples.join(' ')
    for (const reading of ['1.800 V', '0.920 V', '0.820 V', '0.550 V', '0.400 V', '0.280 V']) {
      expect(exp3).toContain(reading)
    }
    expect(exp3).toContain('true 0 V')

    const exp4 = byId.get('poly-coat')!.observationExamples.join(' ')
    expect(exp4).toContain('little detectable reaction in water')
    expect(exp4).toContain('deposited copper')
    expect(exp4).toContain('labelled model extension')

    const exp6 = byId.get('silver-pennies')!.observationExamples.join(' ')
    expect(exp6).toContain('silver-coloured zinc coating forms on the copper penny')
    expect(exp6).toContain('hydrogen bubbles may occur')
    expect(exp6).toContain('look duller')
    expect(exp6).toContain('not become silver metal')
    expect(exp6).toContain('bulk identity remains copper')
    expect(exp6).toContain('not a measured thickness')
    expect(byId.get('silver-pennies')!.supervisedLabSafetyNote).toContain('no practical battery/electrolyte assembly recipe')
  })
})
