import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../../content/experimentDefs'
import { strings } from '../../content/strings'
import type { ExperimentDefinition } from '../../content/types'
import { experimentReducer, initialExperimentState, type ExperimentSessionState } from '../../sim/experiment'
import { completeOfficially, correctAnswer, runCondition, wrongAnswer } from '../../test/completionKit'
import { amaForFieldScan, amaForFieldSuggestion, amaForLab, amaLabContextKey } from './amaRules'

const defOf = (id: string): ExperimentDefinition => experimentDefs.find((d) => d.experimentId === id)!
const step = (def: ExperimentDefinition, s: ExperimentSessionState, ...actions: Parameters<typeof experimentReducer>[1][]) =>
  actions.reduce((acc, x) => experimentReducer(acc, x, def), s)

/** A session at the explanation stage of a lab that explains after one trial. */
function atExplain(def: ExperimentDefinition): ExperimentSessionState {
  const cond = def.completion.conditions.find((c) => !c.optional)!
  const s = runCondition(def, initialExperimentState(def), cond)
  return step(def, s, { type: 'next' })
}

describe('Ama (A16): deterministic, on request, from reviewed text only', () => {
  const exp3 = defOf('fruit-juice-objective')

  it('setup names what is still missing from the lab’s own check, then how to fix it', () => {
    const one = amaForLab(exp3, initialExperimentState(exp3), 1)
    expect(one.ruleId).toBe('setup-missing:1')
    expect(one.maxLevel).toBe(2)
    for (const v of exp3.variables.filter((x) => x.required)) expect(one.text).toContain(v.label)
    expect(amaForLab(exp3, initialExperimentState(exp3), 2).ruleId).toBe('setup-missing:2')
  })

  it('never goes past the top of a ladder, or below the first step', () => {
    const s = initialExperimentState(exp3)
    expect(amaForLab(exp3, s, 9).level).toBe(2)
    expect(amaForLab(exp3, s, 0).level).toBe(1)
  })

  it('prediction help never names an outcome', () => {
    for (const def of experimentDefs) {
      const s: ExperimentSessionState = { ...initialExperimentState(def), phase: 'predict' }
      for (let level = 1; level <= 3; level++) {
        const line = amaForLab(def, s, level)
        for (const choice of def.prediction.choices) expect(line.text, def.experimentId).not.toContain(choice.text)
      }
    }
  })

  it('in the explanation, the third step waits for an attempt, then gives that question’s reviewed feedback', () => {
    const s = atExplain(exp3)
    const item = exp3.explanation[s.explainIndex]!
    expect(amaForLab(exp3, s, 2).text).toBe(item.hint)
    const before = amaForLab(exp3, s, 3)
    expect(before.ruleId).toBe(`explain:${item.id}:3`)
    expect(before.text).not.toBe(item.feedbackIncorrect)
    const tried = step(exp3, s, { type: 'answerExplain', answer: wrongAnswer(item) })
    const after = amaForLab(exp3, tried, 3)
    expect(after.ruleId).toBe(`explain:${item.id}:tried:3`)
    expect(after.text).toBe(tried.explainAttempts.at(-1)!.feedback)
  })

  it('the ladder restarts when the situation changes (next question, next stage)', () => {
    const s = atExplain(exp3)
    const item = exp3.explanation[s.explainIndex]!
    const next = step(exp3, s, { type: 'answerExplain', answer: correctAnswer(item) })
    expect(amaLabContextKey(next)).not.toBe(amaLabContextKey(s))
  })

  it('in observe, points to the next official condition still needed', () => {
    const cond = exp3.completion.conditions.find((c) => !c.optional)!
    const s = runCondition(exp3, initialExperimentState(exp3), cond)
    const next = exp3.completion.conditions.find((c) => !c.optional && c.id !== cond.id)!
    expect(amaForLab(exp3, s, 2).text).toContain(next.label)
  })

  it('Exp1: at 15–20 minutes without the note, Ama asks for the note and never gives the guide example', () => {
    const exp1 = defOf('corrosion-exposure')
    const cond = exp1.completion.conditions.find((c) => !c.optional)!
    let s = initialExperimentState(exp1)
    for (const v of exp1.variables) {
      const want = cond.match[v.id]
      if (want !== undefined) s = step(exp1, s, { type: 'setVariable', id: v.id, value: (Array.isArray(want) ? want[0] : want) as never })
    }
    s = step(exp1, s, { type: 'next' }, { type: 'predict', choiceId: exp1.prediction.choices[0]!.id }, { type: 'next' }, { type: 'advanceTime', minutes: 15 })
    expect(s.phase).toBe('run')
    const guide = Object.entries(strings.lab.observationValues)
      .filter(([k]) => k.startsWith('wool-'))
      .map(([, v]) => v)
    for (let level = 1; level <= 3; level++) {
      const line = amaForLab(exp1, s, level).text
      if (level === 2) expect(line).toContain('Show the guide example')
      for (const g of guide) expect(line).not.toContain(g)
    }
  })

  it('Exp1: a trial past 15–20 minutes without its note (old session) gets a way-out line, not the explanation', () => {
    const exp1 = defOf('corrosion-exposure')
    const s = step(exp1, initialExperimentState(exp1), { type: 'setVariable', id: 'medium', value: 'water' }, { type: 'next' },
      { type: 'predict', choiceId: exp1.prediction.choices[0]!.id }, { type: 'next' }, { type: 'advanceTime', minutes: 15 })
    const past: ExperimentSessionState = { ...s, phase: 'observe', simulatedMinutes: 1440 }
    expect(amaForLab(exp1, past, 2).text).toBe(strings.ama.observeNoteMissed)
  })

  it('Exp2: in observe, Ama never states the activity order', () => {
    const exp2 = defOf('mr-copper-miss-sulfate')
    const cond = exp2.completion.conditions[0]!
    const s = runCondition(exp2, initialExperimentState(exp2), cond)
    for (let level = 1; level <= 3; level++) {
      expect(amaForLab(exp2, s, level).text).not.toMatch(/Mg, Al, Zn|most reactive/i)
    }
  })

  it('every lab has help at every stage, and a completed lab says so', () => {
    for (const def of experimentDefs) {
      expect(amaForLab(def, initialExperimentState(def), 1).text.length).toBeGreaterThan(0)
      expect(amaForLab(def, completeOfficially(def), 1).ruleId).toBe('complete:1')
    }
  })

  it('Field Scan: safety first, and it never claims what a photo shows', () => {
    expect(amaForFieldScan(1).ruleId).toBe('field-scan:1')
    expect(amaForFieldScan(1).text).toMatch(/safe/i)
    expect(amaForFieldScan(3).maxLevel).toBe(3)
    for (let level = 1; level <= 3; level++) expect(amaForFieldScan(level).text).not.toMatch(/galvanic corrosion is|this is rust|unsafe structure/i)
  })

  it('after an experimental AI suggestion: look for yourself first, you may disagree, and no verdict about the object', () => {
    expect(amaForFieldSuggestion(1).ruleId).toBe('field-suggestion:1')
    expect(amaForFieldSuggestion(1).text).toMatch(/look for yourself/i)
    expect(amaForFieldSuggestion(2).text).toMatch(/can be wrong/i)
    expect(amaForFieldSuggestion(2).text).toMatch(/your own words/i)
    expect(amaForFieldSuggestion(9).level).toBe(3)
    for (let level = 1; level <= 3; level++) {
      expect(amaForFieldSuggestion(level).text).not.toMatch(/%|\d|\bsafe\b|\bclean\b|severe|severity|structur|this is rust|caused by/i)
    }
  })
})
