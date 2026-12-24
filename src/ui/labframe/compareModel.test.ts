import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { acmeDefences, acmeScenarios, guideCups } from '../../content/exp1Compare'
import { evaluateCompletion } from '../../sim/completion'
import { fromSessionCheckpoint, initialExperimentState, toSessionCheckpoint } from '../../sim/experiment'
import {
  applyAll,
  codeAt,
  compareDoNow,
  comparisonActions,
  cupExampleOpen,
  missingNotes,
  mixOf,
  noteLooks,
  readyMedia,
  saveComparison,
} from './compareModel'
import { recordedSteelWoolLooks, steelWoolTraits, STEEL_WOOL_MEDIA } from './steelWoolView'

const def = experimentDefFor('corrosion-exposure')!
const notes = {
  initial: ['grey', 'grey', 'grey', 'grey'],
  'five-minutes': ['', '', '', 'fizz'],
  'fifteen-twenty': ['TEST: same', 'TEST: cloudy', '', 'TEST: orange'],
}
const { 'fifteen-twenty': _late, ...earlyNotes } = notes

describe('Exp1 four-cup comparison', () => {
  it('maps the guide cups to the four guide liquids and nothing else', () => {
    expect(readyMedia(guideCups)).toEqual(STEEL_WOOL_MEDIA)
    expect(mixOf([]).kind).toBe('empty')
    expect(mixOf(['salt']).kind).toBe('dry')
    expect(mixOf(['water', 'peroxide']).kind).toBe('not-guide')
    // Water + peroxide + salt is not cup 4: the guide's cup 4 has no added water (regression).
    expect(mixOf(['water', 'peroxide', 'salt']).kind).toBe('not-guide')
    expect(mixOf(['salt', 'peroxide', 'water']).kind).toBe('not-guide')
    expect(readyMedia([['water'], ['water', 'salt'], ['peroxide'], ['water', 'peroxide', 'salt']])).toBeNull()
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
    // Three notes per cup (initial, 5 minutes, 15–20 minutes) are still missing.
    expect(evaluateCompletion(def, noNotes).missing.length).toBe(12)
  })

  it('every cup needs its own 15–20-minute note before the comparison saves (rules version 2)', () => {
    expect(noteLooks(def).map((l) => l.id)).toEqual(['initial', 'five-minutes', 'fifteen-twenty'])
    expect(missingNotes(def, earlyNotes, 15)).toEqual([0, 1, 2, 3].map((cup) => ({ lookId: 'fifteen-twenty', cup })))
    const start = initialExperimentState(def)
    expect(saveComparison(def, start, STEEL_WOOL_MEDIA, 'water', earlyNotes, 15)).toBeNull()
    const saved = saveComparison(def, start, STEEL_WOOL_MEDIA, 'water', notes, 15)!
    // Each cup's note is in its own attempt, and "could not tell" (cup 3) is kept as not-observed.
    const late = saved.learnerObservations.filter((o) => o.channelId === 'fifteen-twenty-look')
    expect(late.map((o) => [o.attempt, o.text, o.certainty])).toEqual([
      [1, 'TEST: same', 'observed'],
      [2, 'TEST: cloudy', 'observed'],
      [3, '', 'not-observed'],
      [4, 'TEST: orange', 'observed'],
    ])
    // Every saved trial is new, so every trial is stamped with the current rules version.
    expect(saved.checkpoints.filter((c) => c.kind === 'trial').every((c) => c.rulesVersion === 2)).toBe(true)
  })

  it('hides a cup’s 15–20-minute guide example until that cup’s own note or "could not tell" is in', () => {
    const partial = { ...earlyNotes, 'fifteen-twenty': ['TEST: same', null, '', null] }
    expect([0, 1, 2, 3].map((cup) => cupExampleOpen(def, partial, 'fifteen-twenty', cup))).toEqual([true, false, true, false])
    expect([0, 1, 2, 3].map((cup) => cupExampleOpen(def, earlyNotes, 'fifteen-twenty', cup))).toEqual([false, false, false, false])
    // The optional 24-hour look asks for no note first, so its guide example is never held back.
    expect(cupExampleOpen(def, earlyNotes, 'overnight', 0)).toBe(true)
  })

  it('lists every required note still missing, cup by cup, up to the look reached', () => {
    expect(missingNotes(def, notes, 15)).toEqual([])
    expect(missingNotes(def, {}, 0)).toEqual([0, 1, 2, 3].map((cup) => ({ lookId: 'initial', cup })))
    expect(missingNotes(def, { initial: ['a', '', null, 'd'] }, 5)).toEqual([
      { lookId: 'initial', cup: 2 },
      ...[0, 1, 2, 3].map((cup) => ({ lookId: 'five-minutes', cup })),
    ])
  })

  it('saves a comparison only when it is whole: four guide cups, every note, the 15–20-minute look (regression)', () => {
    const start = initialExperimentState(def)
    const saved = saveComparison(def, start, STEEL_WOOL_MEDIA, 'water', notes, 15)
    expect(saved).not.toBeNull()
    // One ordinary trial (attempt) per cup, frozen at each of the three looks reached.
    const trials = saved!.checkpoints.filter((c) => c.kind === 'trial')
    expect(new Set(trials.map((c) => c.attempt))).toEqual(new Set([1, 2, 3, 4]))
    expect(trials).toHaveLength(4 * 3)
    // A note cleared after moving on (going back to an earlier look) blocks the save instead of saving a gap.
    const gap = { ...notes, initial: ['grey', null, 'grey', 'grey'] }
    expect(saveComparison(def, start, STEEL_WOOL_MEDIA, 'water', gap, 15)).toBeNull()
    // Stopping before the 15–20-minute look is not a finished comparison.
    expect(saveComparison(def, start, STEEL_WOOL_MEDIA, 'water', notes, 5)).toBeNull()
    // The same liquid twice is not the guide's comparison.
    expect(saveComparison(def, start, ['water', 'water', 'peroxide', 'peroxideSalt'], 'water', notes, 15)).toBeNull()
    // A prediction the definition does not offer is refused.
    expect(saveComparison(def, start, STEEL_WOOL_MEDIA, 'nonsense', notes, 15)).toBeNull()
  })

  it('a repeated save cannot add the same four trials again (regression)', () => {
    const once = saveComparison(def, initialExperimentState(def), STEEL_WOOL_MEDIA, 'water', notes, 15)!
    expect(saveComparison(def, once, STEEL_WOOL_MEDIA, 'water', notes, 15)).toBeNull()
    expect(once.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(4 * 3)
  })

  it('says one next step from the bench state: notes first, then the clock, then save', () => {
    expect(compareDoNow(def, 'mix', 0, {})).toEqual({ kind: 'mix' })
    expect(compareDoNow(def, 'predict', 0, {})).toEqual({ kind: 'predict' })
    expect(compareDoNow(def, 'watch', 0, {})).toEqual({ kind: 'note', lookId: 'initial' })
    expect(compareDoNow(def, 'watch', 0, notes)).toEqual({ kind: 'move', lookId: 'five-minutes' })
    expect(compareDoNow(def, 'watch', 1, notes)).toEqual({ kind: 'move', lookId: 'fifteen-twenty' })
    expect(compareDoNow(def, 'watch', 2, earlyNotes)).toEqual({ kind: 'note', lookId: 'fifteen-twenty' })
    expect(compareDoNow(def, 'watch', 2, notes)).toEqual({ kind: 'save' })
    expect(compareDoNow(def, 'watch', 3, notes)).toEqual({ kind: 'save' })
  })

  it('Break the ACME: sealing or drying cannot protect wool kept under salty peroxide (review fix)', () => {
    const works = (id: string) => acmeDefences.find((d) => d.id === id)!.worksIn
    expect(works('no-oxygen')).not.toContain('cup')
    expect(works('desiccant')).not.toContain('cup')
    expect(acmeDefences.filter((d) => d.worksIn.includes('cup')).map((d) => d.id)).toEqual(['coating', 'zinc'])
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
