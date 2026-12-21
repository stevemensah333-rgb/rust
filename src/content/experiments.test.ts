import { describe, expect, it } from 'vitest'
import { experiments } from './experiments'
import { missions } from './missions'

describe('the six official experiments (V2 proposal §6)', () => {
  it('lists all six, numbered 1 to 6 with unique ids', () => {
    expect(experiments.map((e) => e.number)).toEqual([1, 2, 3, 4, 5, 6])
    expect(new Set(experiments.map((e) => e.id)).size).toBe(6)
  })

  it('gives every experiment a title, question, town link and bench summary', () => {
    for (const e of experiments) {
      expect(e.title.trim(), `experiment ${e.number} title`).not.toBe('')
      expect(e.question.trim(), `experiment ${e.number} question`).not.toBe('')
      expect(e.townLink.trim(), `experiment ${e.number} town link`).not.toBe('')
      expect(e.benchSummary.trim(), `experiment ${e.number} bench summary`).not.toBe('')
    }
  })

  it('only links where a mission bench exists today, and that mission is real', () => {
    for (const e of experiments) {
      if (e.status === 'bench-ready') {
        expect(e.benchHref, `experiment ${e.number} bench href`).toBeTruthy()
        const missionId = e.benchHref!.replace('#/mission/', '')
        expect(missions.some((m) => m.id === missionId), `experiment ${e.number} bench mission`).toBe(true)
      } else {
        // Every other status means: no mission-bench button. (The lab itself
        // opens from the catalogue for all six; see experimentDefs.test.)
        expect(e.benchHref, `experiment ${e.number} must not link a mission bench`).toBeUndefined()
      }
    }
  })

  it('ready words are earned: exactly the six implemented official labs claim completeness', () => {
    const ready = experiments
      .filter((e) => e.status === 'bench-ready' || e.status === 'lab-ready')
      .map((e) => e.id)
    expect(ready).toEqual(['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies'])
    for (const e of experiments) expect(e.statusLine.trim(), `experiment ${e.number} status line`).not.toBe('')
  })
})
