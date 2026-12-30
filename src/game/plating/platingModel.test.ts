import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { PLATING_MAX, bonusQuestions, dryQuestion, liftQuestion, platingText, prepQuestion } from '../../content/exp6Plating'
import { experimentDefFor } from '../../content/experimentDefs'
import { backupChecksum, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { loadPlating, savePlating } from '../../data/platings'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { LAYOUTS } from '../voyage/layout'
import * as art from './platingArt'
import { answerPlating, commitRuns, outcomeOf, savePlatingLog, sightOf } from './platingEvidence'
import { PLATING_LAYOUTS } from './platingLayout'
import { betterPlating, newPlating, platingPoints, platingReflection, platingStars, runOrder, validPlatingRecord, type PlatingState } from './platingModel'

const def = experimentDefFor('silver-pennies')!
const asked = def.explanation
const outcome = outcomeOf(def)
const COAT = 'zinc-coating-on-penny'
const NONE = 'no-zinc-coating-on-penny'
const done = (over: Partial<PlatingState> = {}): PlatingState => ({
  ...newPlating(),
  step: 'done', beat: 2, prep: true, wired: 'correct', guesses: [COAT, NONE, NONE, COAT], lookFirst: [true, true, true, true],
  log: { runs: 'Only red on zinc with power gave a coat.', bonus: 'The zinc went missing under the tip.' },
  lift: true, dry: true, bonus: true, bonusFirst: [true, true, true],
  question: asked.length, firstTry: asked.map(() => true),
  ...over,
})
const skipped = (over: Partial<PlatingState> = {}) => done({ bonus: false, bonusFirst: [], log: { runs: 'A coat formed.' }, ...over })

describe('plating rules', () => {
  it('reads every result from the lab', () => {
    expect((['correct', 'reversed', 'no-power', 'long'] as const).map((r) => [outcome(r), sightOf(def, r)])).toEqual([
      [COAT, 'bright'], [NONE, 'copper'], [NONE, 'copper'], [COAT, 'duller'],
    ])
  })
  it('runs the learner’s own wiring first, and all four runs either way', () => {
    expect(runOrder({ wired: 'reversed' })).toEqual(['reversed', 'correct', 'no-power', 'long'])
    expect([...runOrder({ wired: 'correct' })].sort()).toEqual([...runOrder({ wired: 'reversed' })].sort())
  })
  it('gives points for thinking only: nothing for connecting or starting', () => {
    expect(platingPoints({ ...newPlating(), step: 'runs', prep: false, wired: 'correct', guesses: [COAT], running: true }, outcome)).toBe(0)
    expect(platingPoints(done(), outcome)).toBe(PLATING_MAX)
    // Reversed first: the same guesses are graded against the runs in their new order.
    expect(platingPoints(done({ wired: 'reversed', guesses: [NONE, COAT, NONE, COAT] }), outcome)).toBe(PLATING_MAX - 40)
  })
  it('never makes a star depend on the bonus', () => {
    expect(platingStars(skipped())).toMatchObject({ finish: true, wire: true, questions: true, count: 3 })
    expect(platingStars(done({ wired: 'reversed' })).count).toBe(2)
    expect(betterPlating({ points: 10, stars: 3 }, done({ wired: 'reversed', guesses: [NONE, COAT, NONE, COAT] }), outcome)).toEqual({ points: PLATING_MAX - 40, stars: 3 })
  })
  it('has one right answer, that exists, in every question of Kobena’s own', () => {
    for (const q of [prepQuestion, liftQuestion, dryQuestion, ...bonusQuestions]) expect(q.choices.filter((c) => c.id === q.answer)).toHaveLength(1)
  })
  it('keeps the pictures the same shape as the other games, and well formed', () => {
    for (const id of ['wide', 'tall'] as const) expect([PLATING_LAYOUTS[id].w, PLATING_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
    // An attribute given twice makes a picture fail to load, with no error the game would show.
    const pictures = [art.floor(PLATING_LAYOUTS.wide), art.floor(PLATING_LAYOUTS.tall), art.zincStrip(240), art.clip('#c0392b'), ...Object.values(art).filter((x): x is string => typeof x === 'string' && x.startsWith('data:'))]
    expect(pictures.length).toBeGreaterThan(10)
    for (const src of pictures) {
      const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1))
      for (const [tag] of svg.matchAll(/<[a-zA-Z][^>]*>/g)) {
        const names = [...tag.matchAll(/\s([\w-]+)="/g)].map((m) => m[1])
        expect(new Set(names).size, tag).toBe(names.length)
      }
    }
  })
  it('gives no recipe, amount or thickness, and never says "guide"', () => {
    const own = JSON.stringify([platingText, prepQuestion, liftQuestion, dryQuestion, bonusQuestions])
    expect(own).not.toMatch(/[Gg]uide|hydroxide|NaOH|nano|micro|arcing|\$|°|\d ?(ml|g|V|volts?|minutes?)\b/)
    expect(JSON.stringify(asked.map((q) => [q.prompt, 'choices' in q ? q.choices.map((c) => [c.text, 'feedback' in c ? c.feedback : '']) : '', q.hint, q.feedbackCorrect, q.feedbackIncorrect]))).not.toMatch(/guide/i)
  })
})

describe('plating evidence', () => {
  const run = (v: PlatingState) => {
    let s = commitRuns(def, initialExperimentState(def), v)!
    s = savePlatingLog(def, s, v)
    for (const item of asked) {
      if (item.kind === 'single') s = answerPlating(def, s, item.id, [item.correctChoiceId])
      // Ticked in any order.
      else if (item.kind === 'multiple') s = answerPlating(def, s, item.id, [...item.correctChoiceIds].reverse())
    }
    return s
  }
  it('completes the official lab from four real trials and eight answers, with or without the bonus', () => {
    for (const v of [done(), skipped(), done({ wired: 'reversed' })]) {
      const s = run(v)
      expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(4)
      expect(evaluateCompletion(def, s).complete).toBe(true)
      expect(evaluateCompletion(def, commitRuns(def, s, v)!).complete).toBe(true)
    }
  })
  it('does not complete the lab before the questions are answered', () => {
    expect(evaluateCompletion(def, commitRuns(def, initialExperimentState(def), done())!).complete).toBe(false)
  })
  it('keeps wrong predictions as they were made', () => {
    const s = run(done({ guesses: [NONE, 'coating-on-zinc-electrode', NONE, COAT] }))
    expect(s.predictionHistory.map((x) => x.grade)).toEqual(['wrong', 'wrong', 'right', 'right'])
    expect(evaluateCompletion(def, s).complete).toBe(true)
  })
  it('keeps words written in the earlier lab bench', () => {
    const once = platingReflection(done(), platingText.logNames, 'My own note.')
    expect(once).toMatch(/^My own note\. Plating log\./)
    expect(platingReflection(done(), platingText.logNames, once)).toBe(once)
  })
})

describe('plating saves', () => {
  const read = (v: unknown) => validPlatingRecord(v, asked.length)
  it('accepts its own records and refuses ones it did not write', () => {
    for (const current of [newPlating(), done(), skipped()]) expect(read({ version: 1, current, best: null })).not.toBeNull()
    for (const bad of [
      null, {}, { version: 2, current: done(), best: null },
      { version: 1, current: done(), best: { points: 9999, stars: 3 } },
      { version: 1, current: done({ guesses: [COAT] }), best: null },
      { version: 1, current: done({ wired: null }), best: null },
      { version: 1, current: done({ dry: null }), best: null },
      { version: 1, current: done({ bonus: null }), best: null },
      { version: 1, current: done({ question: 2, firstTry: [true, true] }), best: null },
    ]) expect(read(bad)).toBeNull()
  })
  it('travels in a backup, and an older backup leaves this device’s game alone', async () => {
    await clearAllData()
    const record = { version: 1 as const, current: done(), best: { points: 390, stars: 3 } }
    await savePlating('explore', record)
    const text = await exportBackup()
    await clearAllData()
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadPlating('explore', def)).toEqual(record)

    const old = JSON.parse(text) as BackupFile
    old.schemaVersion = 6
    expect(parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) })).ok).toBe(false)
    for (const key of ['townChallenges', 'voyages', 'foundries', 'bays', 'markets', 'studios', 'platings'] as const) delete old.data[key]
    const older = parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) }))
    if (!older.ok) throw new Error(older.error)
    await restoreBackup(older.backup)
    expect(await loadPlating('explore', def)).toEqual(record)
  })
})
