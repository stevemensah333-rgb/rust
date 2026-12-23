import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { acmeDefences, acmeScenarios, guideCups } from '../../content/exp1Compare'
import { evaluateCompletion } from '../../sim/completion'
import { fromSessionCheckpoint, initialExperimentState, toSessionCheckpoint } from '../../sim/experiment'
import { applyAll, codeAt, comparisonActions, mixOf, readyMedia } from './compareModel'
import { recordedSteelWoolLooks, steelWoolTraits, STEEL_WOOL_MEDIA } from './steelWoolView'

const def = experimentDefFor('corrosion-exposure')!
const notes = { initial: ['grey', 'grey', 'grey', 'grey'], 'five-minutes': ['', '', '', 'fizz'] }

describe('Exp1 four-cup comparison', () => {
  it('maps the guide cups to the four guide liquids and nothing else', () => {
    expect(readyMedia(guideCups)).toEqual(STEEL_WOOL_MEDIA)
    expect(mixOf([]).kind).toBe('empty')
    expect(mixOf(['salt']).kind).toBe('dry')
    expect(mixOf(['water', 'peroxide']).kind).toBe('not-guide')
    expect(readyMedia([['water'], ['water'], ['peroxide'], ['peroxide', 'salt']])).toBeNull()
  })

  it('shows no outcome before the 15–20-minute look, and never draws peroxide alone rusty', () => {
    for (const m of STEEL_WOOL_MEDIA) {
      expect(codeAt(def, m, 0)).toBeUndefined()
      expect(codeAt(def, m, 5)).toBeUndefined()
      expect(codeAt(def, m, 15)).toBeDefined()
    }
    expect(steelWoolTraits(codeAt(def, 'peroxide', 1440)).rust).toBe(false)
    expect(steelWoolTraits(codeAt(def, 'water', 1440)).rust).toBe(true)
  })

  it('saves four ordinary trials that meet every evidence requirement, but not the explanation', () => {
    const end = applyAll(def, initialExperimentState(def), comparisonActions(def, STEEL_WOOL_MEDIA, 'peroxideSalt', notes, 1440))!
    expect(end.phase).toBe('observe')
    expect(end.attempt).toBe(4)
    const result = evaluateCompletion(def, end)
    expect(result.missing).toEqual([])
    expect(result.complete).toBe(false)
    expect(recordedSteelWoolLooks(end).saltWater).toEqual({ early: 'wool-murky-early', late: 'wool-rust-late' })
    expect(fromSessionCheckpoint(JSON.parse(JSON.stringify(toSessionCheckpoint(end))), def)).toEqual(end)
  })

  it('works without the optional 24-hour look, and leaves missing notes missing', () => {
    const start = initialExperimentState(def)
    const short = applyAll(def, start, comparisonActions(def, STEEL_WOOL_MEDIA, 'water', notes, 15))!
    expect(evaluateCompletion(def, short).missing).toEqual([])
    const noNotes = applyAll(def, start, comparisonActions(def, STEEL_WOOL_MEDIA, 'water', {}, 15))!
    expect(evaluateCompletion(def, noNotes).missing.length).toBe(8)
  })

  it('every scenario can be solved, needs a real choice, and explains wrong picks', () => {
    for (const s of acmeScenarios) {
      const working = acmeDefences.filter((d) => d.worksIn.includes(s.id))
      expect(working.length).toBeGreaterThan(0)
      expect(working.length).toBeLessThan(acmeDefences.length)
      for (const d of acmeDefences) expect(d.worksIn.includes(s.id) ? d.win : d.fail).not.toBe('')
    }
  })
})
