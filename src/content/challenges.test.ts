// The application decision tables are content (V3.2 Task 7): every plan is
// graded, every reason and outcome has words, and the pier stays qualitative.
import { describe, expect, it } from 'vitest'
import { PIER_DECISION, SHIPYARD_DECISION, type ChallengeDecisionTable } from './challenges'
import { strings } from './strings'

const tables: [string, ChallengeDecisionTable<string, string, string>, { choices: object; justifications: object; outcomes: object }][] = [
  ['shipyard', SHIPYARD_DECISION, strings.challenge],
  ['pier', PIER_DECISION, strings.pierChallenge],
]

describe.each(tables)('the %s decision table', (_name, table, text) => {
  it('grades every plan: each is either accepted or rejected, never both', () => {
    expect(new Set(table.choices).size).toBe(table.choices.length)
    for (const c of table.choices) {
      const accepted = table.accepted[c] !== undefined
      const rejected = table.rejected[c] !== undefined
      expect(accepted !== rejected, c).toBe(true)
    }
    expect(Object.keys(table.accepted).every((c) => table.choices.includes(c))).toBe(true)
    expect(Object.keys(table.rejected).every((c) => table.choices.includes(c))).toBe(true)
  })

  it('has at least one inappropriate plan, and accepted reasons are ones it offers', () => {
    expect(Object.keys(table.rejected).length).toBeGreaterThan(0)
    for (const a of Object.values(table.accepted)) {
      expect(a!.reasons.length).toBeGreaterThan(0)
      for (const r of a!.reasons) expect(table.justifications).toContain(r)
    }
    // At least one reason fits no plan, so a reason alone never gives the answer away.
    const used = new Set(Object.values(table.accepted).flatMap((a) => a!.reasons))
    expect(table.justifications.some((j) => !used.has(j))).toBe(true)
  })

  it('has words for every plan, reason and outcome', () => {
    const words = (o: object, k: string) => (o as Record<string, string>)[k]
    for (const c of table.choices) expect(words(text.choices, c)?.trim()).toBeTruthy()
    for (const j of table.justifications) expect(words(text.justifications, j)?.trim()).toBeTruthy()
    const outcomes = [table.wrongReasonOutcome, ...Object.values(table.rejected), ...Object.values(table.accepted).map((a) => a!.outcome)]
    for (const o of outcomes) expect(words(text.outcomes, o!)?.trim()).toBeTruthy()
    expect(Object.keys(text.outcomes).sort()).toEqual([...new Set(outcomes)].sort())
  })
})

describe('the pier decision (needs educator review)', () => {
  it('offers paint or coat, galvanise and a sacrificial anode, plus the seawater distractor', () => {
    expect(PIER_DECISION.choices).toEqual(['paint-coat', 'galvanise', 'zinc-anodes', 'seawater-rinse'])
    expect(Object.keys(PIER_DECISION.accepted).sort()).toEqual(['galvanise', 'paint-coat', 'zinc-anodes'])
    expect(PIER_DECISION.rejected).toEqual({ 'seawater-rinse': 'seawater-rinse' })
  })

  it('invents no numbers: plans, reasons, outcomes and the problem are qualitative', () => {
    const p = strings.pierChallenge
    const texts = [
      p.problem,
      p.tradeOff,
      p.decisionSaved,
      ...p.dialogueLines,
      ...Object.values(p.choices),
      ...Object.values(p.justifications),
      ...Object.values(p.outcomes),
      ...Object.values(p.diagram),
    ]
    for (const s of texts) expect(s, s).not.toMatch(/\d/)
  })

  it('says no plan is best for every pier, and names the splash zone limit of zinc blocks', () => {
    expect(strings.pierChallenge.tradeOff).toMatch(/no one best plan/)
    expect(strings.pierChallenge.outcomes['zinc-anodes']).toMatch(/splash zone/)
    expect(strings.pierChallenge.modelNote).toMatch(/qualified corrosion advice/)
  })
})
