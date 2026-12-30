import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { MARKET_MAX, canSteps, marketText, sights } from '../../content/exp4Market'
import { experimentDefFor } from '../../content/experimentDefs'
import { backupChecksum, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { loadMarket, saveMarket } from '../../data/markets'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { LAYOUTS } from '../voyage/layout'
import { answerMarket, commitStrips, hardestOf, saveMarketLog, sightOf } from './marketEvidence'
import { MARKET_LAYOUTS } from './marketLayout'
import { LIQUIDS, betterMarket, marketPoints, marketReflection, marketStars, newMarket, validMarketRecord, type MarketState } from './marketModel'

const def = experimentDefFor('poly-coat')!
const asked = def.explanation
const hardest = hardestOf(def)
const done = (over: Partial<MarketState> = {}): MarketState => ({
  ...newMarket(),
  step: 'friends', beat: 1, sanded: true, most: 'strongBase', base: true,
  recorded: [...LIQUIDS], lookFirst: LIQUIDS.map(() => true), log: { tests: 'Both strong ones bubbled.', liner: 'Look for scratches.' },
  can: canSteps.length, water: 'stays', salt: true,
  question: asked.length, firstTry: asked.map(() => true),
  ...over,
})

describe('market rules', () => {
  it('gives points for thinking only: nothing for sanding, dipping or pouring', () => {
    expect(marketPoints({ ...newMarket(), step: 'can', sanded: true, most: 'water', base: false, recorded: [...LIQUIDS], lookFirst: LIQUIDS.map(() => false), can: 3 }, hardest)).toBe(0)
    // Predictions wait for the evidence.
    expect(marketPoints({ ...newMarket(), step: 'test', sanded: true, most: 'strongAcid', base: true }, hardest)).toBe(0)
    expect(marketPoints(done(), hardest)).toBe(MARKET_MAX)
    expect(marketPoints(done({ most: 'strongAcid' }), hardest)).toBe(MARKET_MAX)
  })
  it('gives the safety star only when nobody poured onto a sealed can', () => {
    expect(marketStars(done())).toMatchObject({ safe: true, count: 3 })
    expect(marketStars(done({ safe: false })).count).toBe(2)
    expect(marketStars(done({ firstTry: asked.map((_, i) => i < 7) })).questions).toBe(false)
    expect(betterMarket({ points: 10, stars: 3 }, done({ safe: false }), hardest)).toEqual({ points: MARKET_MAX - 30, stars: 3 })
  })
  it('reads every result from the lab', () => {
    expect(Object.fromEntries(LIQUIDS.map((m) => [m, sightOf(def, m)]))).toEqual({
      water: 'none', cola: 'dull', vinegar: 'dull', strongAcid: 'bubbles', strongBase: 'bubbles', copperSulfateSalt: 'copper',
    })
    // The coated half is attacked in the strong liquids only.
    expect(LIQUIDS.filter((m) => sightOf(def, m, 'lined') !== 'none').sort()).toEqual(['strongAcid', 'strongBase'])
    expect(sights.bubbles.coated).toMatch(/film is left/)
  })
  it('keeps the pictures the same shape as the other games', () => {
    for (const id of ['wide', 'tall'] as const) expect([MARKET_LAYOUTS[id].w, MARKET_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
  })
  it('never says "guide", gives a pH number or an amount to learners', () => {
    expect(JSON.stringify(marketText)).not.toMatch(/[Gg]uide|\bpH\b|\d ?(ml|g|m|%|molar)\b/)
    expect(JSON.stringify(asked.map((q) => (q.kind === 'single' ? [q.prompt, q.choices, q.hint, q.feedbackCorrect, q.feedbackIncorrect] : [])))).not.toMatch(/guide/i)
  })
})

describe('market evidence', () => {
  const run = (v: MarketState) => {
    let s = commitStrips(def, initialExperimentState(def), v)!
    s = saveMarketLog(def, s, v)
    for (const item of asked) if (item.kind === 'single') s = answerMarket(def, s, item.id, [item.correctChoiceId])
    return s
  }
  it('completes the official lab from twelve real trials and ten answers', () => {
    const s = run(done())
    expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(12)
    expect(evaluateCompletion(def, s).complete).toBe(true)
    expect(s.reflection).toContain('Both strong ones bubbled.')
    expect(evaluateCompletion(def, commitStrips(def, s, done())!).complete).toBe(true)
  })
  it('is not complete when a liquid is missing', () => {
    expect(evaluateCompletion(def, run(done({ recorded: LIQUIDS.filter((m) => m !== 'vinegar') }))).complete).toBe(false)
  })
  it('keeps words written in the earlier lab bench', () => {
    const once = marketReflection(done(), marketText.logNames, 'My own note.')
    expect(once).toMatch(/^My own note\. Market log\./)
    expect(marketReflection(done(), marketText.logNames, once)).toBe(once)
  })
})

describe('market saves', () => {
  const read = (v: unknown) => validMarketRecord(v, asked.length)
  it('accepts its own records and refuses ones it did not write', () => {
    expect(read({ version: 1, current: newMarket(), best: null })).not.toBeNull()
    expect(read({ version: 1, current: done(), best: { points: MARKET_MAX, stars: 3 } })).not.toBeNull()
    for (const bad of [
      null, {}, { version: 2, current: done(), best: null },
      { version: 1, current: done(), best: { points: 9999, stars: 3 } },
      { version: 1, current: done({ recorded: ['cola'], lookFirst: [true] }), best: null },
      { version: 1, current: done({ salt: null }), best: null },
      { version: 1, current: done({ water: null }), best: null },
      { version: 1, current: done({ question: 2, firstTry: [true, true] }), best: null },
    ]) expect(read(bad)).toBeNull()
  })
  it('travels in a backup, and an older backup leaves this device’s game alone', async () => {
    await clearAllData()
    const record = { version: 1 as const, current: done(), best: { points: 350, stars: 2 } }
    await saveMarket('explore', record)
    const text = await exportBackup()
    await clearAllData()
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadMarket('explore', def)).toEqual(record)

    const old = JSON.parse(text) as BackupFile
    old.schemaVersion = 6
    expect(parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) })).ok).toBe(false)
    for (const key of ['townChallenges', 'voyages', 'foundries', 'bays', 'markets', 'studios', 'platings'] as const) delete old.data[key]
    const older = parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) }))
    if (!older.ok) throw new Error(older.error)
    await restoreBackup(older.backup)
    expect(await loadMarket('explore', def)).toEqual(record)
  })
})
