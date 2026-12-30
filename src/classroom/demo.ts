// The sample class as results files would describe it. Nothing here is saved.
import { classroomDemo, classroomDemoWork } from '../content/classroomDemo'
import { experimentDefFor } from '../content/experimentDefs'
import { evaluateCompletion } from '../sim/completion'
import { initialExperimentState } from '../sim/experiment'
import type { ResultData } from './contracts'

export function demoSubmissions(): ResultData[] {
  return classroomDemo.nicknames.flatMap((nickname, i) => {
    const work = classroomDemoWork[nickname]
    if (!work) return []
    return [{
      resultId: `sample-${i + 1}`,
      classId: 'sample-class',
      nickname,
      exportedAt: 1,
      experiments: work.map((lab) => {
        const def = experimentDefFor(lab.experimentId)!
        const required = evaluateCompletion(def, initialExperimentState(def)).requirements.filter((r) => !r.optional).length
        const missed = [...(lab.missed ?? [])]
        const clean = lab.finished && missed.length === 0
        return {
          experimentId: lab.experimentId,
          completed: lab.finished,
          ...(clean ? { mastered: true } : {}),
          predictionGrade: lab.right ? ('correct' as const) : ('incorrect' as const),
          explanationAttempts: lab.finished ? def.explanation.length + missed.length : 0,
          ...(lab.finished ? { explanationFirstTryAll: clean } : {}),
          ...(lab.reflection ? { reflection: lab.reflection } : {}),
          predictionChoice: lab.predicted,
          ...(missed.length > 0 ? { firstTryMisses: missed } : {}),
          evidence: { met: lab.finished ? required : lab.checks ?? 0, required },
        }
      }),
    }]
  })
}
