import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { BAY_MAX, BEACON_VOLTS, bayText, cases, introBeats, seriesSteps, type RankedId, type SampleId } from '../../content/exp3Bay'
import { experimentDefFor } from '../../content/experimentDefs'
import { simulation } from '../../content/simulation'
import { backupChecksum, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { loadBay, saveBay } from '../../data/bays'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { LAYOUTS } from '../voyage/layout'
import { answerBay, commitTests, saveBayLog, voltsOf } from './bayEvidence'
import { BAY_LAYOUTS } from './bayLayout'
import { SAMPLES, bayPay, bayPoints, bayReflection, bayStars, beaconLit, betterBay, newBay, orangesOf, validBayRecord, voltsRight, type BayState } from './bayModel'

const def = experimentDefFor('fruit-juice-objective')!
const asked = def.explanation
const ORDER: RankedId[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']
const done = (over: Partial<BayState> = {}): BayState => ({
  ...newBay(),
  step: 'paid', beat: introBeats.length, rolled: true, anode: 'sample', top: 'Mg', reversed: false,
  recorded: [...SAMPLES], log: { tests: 'Glass gave nothing.', rank: 'Bigger means more active.' },
  ranking: ORDER, rankTries: [ORDER],
  series: seriesSteps.length, seriesFirst: seriesSteps.map(() => true),
  caseAt: cases.length, caseFirst: cases.map(() => true),
  question: asked.length, firstTry: asked.map(() => true),
  ...over,
})

describe('electrical bay rules', () => {
  it('gives points for thinking only: nothing for rolling, testing or swapping', () => {
    expect(bayPoints({ ...newBay(), step: 'test', rolled: true, anode: 'copper', top: 'Pb', recorded: [...SAMPLES], reversed: false })).toBe(0)
    expect(bayPoints({ ...newBay(), step: 'test', rolled: true, anode: 'sample', top: 'Mg', recorded: ['Mg'] })).toBe(0)
    expect(bayPoints(done())).toBe(BAY_MAX)
  })
  it('rewards care with more pay, never a fine', () => {
    expect(bayPay(done()).total).toBe(450)
    const careless = done({ rankTries: [['Al', 'Mg', 'Zn', 'Fe', 'Sn', 'Pb'], ORDER], seriesFirst: seriesSteps.map(() => false), caseFirst: cases.map(() => false) })
    expect(bayPay(careless)).toEqual({ tests: 150, rank: 50, beacon: 40, cases: 40, total: 280 })
    expect(bayPay({ ...done(), step: 'ask' }).total).toBe(0)
    expect(bayStars(careless).count).toBe(1)
    expect(bayStars(done({ caseFirst: [true, true, true, false] })).count).toBe(3)
    expect(betterBay({ points: 10, stars: 3 }, careless)).toEqual({ points: bayPoints(careless), stars: 3 })
  })
  it('ranks by the lab’s own voltages and lights the beacon only with enough of them', () => {
    const own = [...ORDER].sort((a, b) => Number(simulation.fruitCellGuideV[b]) - Number(simulation.fruitCellGuideV[a]))
    expect(voltsRight(own)).toBe(6)
    const one = voltsOf(def, 'Mg')!
    expect(one * 2).toBeLessThan(BEACON_VOLTS)
    expect(one * 3).toBeGreaterThanOrEqual(BEACON_VOLTS)
    expect([0, 1, 2, 3, 4].map((series) => orangesOf(done({ series })))).toEqual([1, 2, 3, 3, 4])
    expect([2, 3].map((series) => beaconLit(done({ series })))).toEqual([false, true])
  })
  it('reads negative with the leads swapped, a true zero for copper and nothing for glass', () => {
    expect(voltsOf(def, 'Al', true)).toBe(-voltsOf(def, 'Al')!)
    expect(Object.is(voltsOf(def, 'Cu', true), 0)).toBe(true)
    expect(voltsOf(def, 'glass')).toBeNull()
  })
  it('never lists the metals in voltage order before the learner ranks them', () => {
    expect(SAMPLES.filter((m) => ORDER.includes(m as RankedId))).not.toEqual(ORDER)
    expect(JSON.stringify([bayText.clues, introBeats])).not.toMatch(/magnesium.*lead|1\.8/i)
  })
  it('keeps the pictures the same shape as the other games', () => {
    for (const id of ['wide', 'tall'] as const) expect([BAY_LAYOUTS[id].w, BAY_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
  })
  it('never says "guide" or a retired word to learners', () => {
    expect(JSON.stringify([bayText, cases, introBeats])).not.toMatch(/guide|galvanic series|fine of/i)
  })
})

describe('electrical bay evidence', () => {
  const run = (v: BayState) => {
    let s = commitTests(def, initialExperimentState(def), v)!
    s = saveBayLog(def, s, v)
    for (const item of asked) s = answerBay(def, s, item.id, item.kind === 'single' ? [item.correctChoiceId] : item.kind === 'sequence' ? item.correctOrder : item.correctChoiceIds)
    return s
  }
  it('completes the official lab from eight real trials and eight answers', () => {
    const s = run(done())
    expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(8)
    expect(evaluateCompletion(def, s).complete).toBe(true)
    expect(s.reflection).toContain('Glass gave nothing.')
    // A second game still ends with a complete lab.
    expect(evaluateCompletion(def, commitTests(def, s, done())!).complete).toBe(true)
  })
  it('is not complete without the glass test', () => {
    expect(evaluateCompletion(def, run(done({ recorded: SAMPLES.filter((m) => m !== 'glass') }))).complete).toBe(false)
  })
  it('records a zero or no reading taken with the leads swapped as it was taken', () => {
    const s = run(done({ recorded: ['Cu', ...SAMPLES.filter((m) => m !== 'Cu')] as SampleId[], flipped: ['Cu'] }))
    expect(JSON.stringify(s.checkpoints[0])).toContain('reversed')
    expect(JSON.stringify(s.checkpoints[1])).not.toContain('reversed')
    expect(evaluateCompletion(def, s).complete).toBe(true)
  })
  it('keeps words written in the earlier lab bench', () => {
    const once = bayReflection(done(), bayText.logNames, 'My own note.')
    expect(once).toMatch(/^My own note\. Bay log\./)
    expect(bayReflection(done(), bayText.logNames, once)).toBe(once)
  })
})

describe('electrical bay saves', () => {
  const read = (v: unknown) => validBayRecord(v, asked.length)
  it('accepts its own records and refuses ones it did not write', () => {
    expect(read({ version: 1, current: newBay(), best: null })).not.toBeNull()
    expect(read({ version: 1, current: done(), best: { points: 550, stars: 3 } })).not.toBeNull()
    for (const bad of [
      null, {}, { version: 2, current: done(), best: null },
      { version: 1, current: done(), best: { points: 9999, stars: 3 } },
      { version: 1, current: done({ recorded: ['Mg'] }), best: null },
      { version: 1, current: done({ rankTries: [] }), best: null },
      { version: 1, current: done({ flipped: ['Mg'] as SampleId[] }), best: null },
      { version: 1, current: done({ question: 2, firstTry: [true, true] }), best: null },
    ]) expect(read(bad)).toBeNull()
  })
  it('travels in a backup, and an older backup leaves this device’s game alone', async () => {
    await clearAllData()
    const record = { version: 1 as const, current: done(), best: { points: 475, stars: 2 } }
    await saveBay('explore', record)
    const text = await exportBackup()
    await clearAllData()
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadBay('explore', def)).toEqual(record)

    const old = JSON.parse(text) as BackupFile
    old.schemaVersion = 6
    expect(parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) })).ok).toBe(false)
    for (const key of ['townChallenges', 'voyages', 'foundries', 'bays', 'markets', 'studios', 'platings'] as const) delete old.data[key]
    const older = parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) }))
    if (!older.ok) throw new Error(older.error)
    await restoreBackup(older.backup)
    expect(await loadBay('explore', def)).toEqual(record)
  })
})
