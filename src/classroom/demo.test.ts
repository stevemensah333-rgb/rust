import { describe, expect, it } from 'vitest'
import { classroomDemo } from '../content/classroomDemo'
import { isResultData } from './contracts'
import { demoSubmissions } from './demo'
import { followUpOf } from './followUp'

describe('the sample class', () => {
  it('is made of results a real file could hold, for students and labs in the sample class', () => {
    const all = demoSubmissions()
    expect(all).toHaveLength(5)
    for (const s of all) {
      expect(isResultData(s), s.nickname).toBe(true)
      expect(classroomDemo.nicknames).toContain(s.nickname)
      for (const e of s.experiments) {
        expect(classroomDemo.experimentIds).toContain(e.experimentId)
        expect(e.completed || e.evidence!.met < e.evidence!.required, `${s.nickname} ${e.experimentId}`).toBe(true)
        if (e.reflection) expect(e.reflection).toMatch(/^Sample:/)
      }
    }
  })
  it('shows each kind of follow-up a teacher meets first', () => {
    const kinds = new Set(demoSubmissions().flatMap((s) => s.experiments.map((e) => followUpOf(e).kind)))
    expect([...kinds].sort()).toEqual(['all-right-first-try', 'evidence-missing', 'wrong-first-try'])
  })
})
