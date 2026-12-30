import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { STUDIO_MAX, partQuestions, plateQuestion, studioText } from '../../content/exp5Studio'
import { experimentDefFor } from '../../content/experimentDefs'
import { backupChecksum, clearAllData, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { loadStudio, saveStudio } from '../../data/studios'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { LAYOUTS } from '../voyage/layout'
import { nanah, contact, foil, relay, spoon, studio } from './studioArt'
import { allFades, answerStudio, commitSpoons, saveStudioLog } from './studioEvidence'
import { STUDIO_LAYOUTS } from './studioLayout'
import { SETUPS, betterStudio, newStudio, studioPoints, studioReflection, studioStars, validStudioRecord, type StudioState } from './studioModel'

const def = experimentDefFor('quick-silver')!
const asked = def.explanation
const fades = allFades(def)
const done = (over: Partial<StudioState> = {}): StudioState => ({
  ...newStudio(),
  step: 'done', beat: 1, guesses: [true, false, false], placed: [...SETUPS], soaked: true, lookFirst: [true, true, true], mitts: true,
  log: { tests: 'Only the first spoon went bright.', plate: 'No silver is lost.' },
  partFirst: partQuestions.map(() => true), plate: true,
  question: asked.length, firstTry: asked.map(() => true),
  ...over,
})

describe('studio rules', () => {
  it('reads every result from the lab: only contact in the bath fades the tarnish', () => {
    expect(fades).toEqual([true, false, false])
  })
  it('gives points for thinking only: nothing for placing spoons or starting the timer', () => {
    expect(studioPoints({ ...newStudio(), step: 'test', guesses: [true, false, false], placed: [...SETUPS], soaked: true }, fades)).toBe(0)
    expect(studioPoints(done(), fades)).toBe(STUDIO_MAX)
    expect(studioPoints(done({ guesses: [false, true, true] }), fades)).toBe(STUDIO_MAX - 60)
  })
  it('gives the safety star only for safe hands first time', () => {
    expect(studioStars(done())).toMatchObject({ mitts: true, count: 3 })
    expect(studioStars(done({ mitts: false })).count).toBe(2)
    expect(betterStudio({ points: 10, stars: 3 }, done({ mitts: false }), fades)).toEqual({ points: STUDIO_MAX - 20, stars: 3 })
  })
  it('has one right answer, that exists, in every question of Nanah’s own', () => {
    for (const q of [...partQuestions, plateQuestion]) expect(q.choices.filter((c) => c.id === q.answer)).toHaveLength(1)
  })
  it('keeps the pictures the same shape as the other games, and well formed', () => {
    for (const id of ['wide', 'tall'] as const) expect([STUDIO_LAYOUTS[id].w, STUDIO_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
    // An attribute given twice makes a picture fail to load, with no error the game would show.
    for (const src of [studio(STUDIO_LAYOUTS.wide), studio(STUDIO_LAYOUTS.tall), spoon(true), spoon(false), foil(true), relay, contact(true), contact(false), nanah]) {
      const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1))
      for (const [tag] of svg.matchAll(/<[a-zA-Z][^>]*>/g)) {
        const names = [...tag.matchAll(/\s([\w-]+)="/g)].map((m) => m[1])
        expect(new Set(names).size, tag).toBe(names.length)
      }
    }
  })
  it('gives no recipe, temperature or smell, and never says "guide"', () => {
    const own = JSON.stringify([studioText, partQuestions, plateQuestion])
    expect(own).not.toMatch(/[Gg]uide|baking|boil|smell|odou?r|°|\d ?(ml|g|tsp|spoonfuls?)\b/)
    expect(own).not.toMatch(/cathodic protection/i)
    expect(JSON.stringify(asked.map((q) => (q.kind === 'single' ? [q.prompt, q.choices, q.hint, q.feedbackCorrect, q.feedbackIncorrect] : [])))).not.toMatch(/guide/i)
  })
})

describe('studio evidence', () => {
  const run = (v: StudioState) => {
    let s = commitSpoons(def, initialExperimentState(def), v)!
    s = saveStudioLog(def, s, v)
    for (const item of asked) if (item.kind === 'single') s = answerStudio(def, s, item.id, [item.correctChoiceId])
    return s
  }
  it('completes the official lab from three real trials and five answers', () => {
    const s = run(done())
    expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(3)
    expect(s.learnerObservations.map((o) => o.text)).toEqual([studioText.faded, studioText.dark, studioText.dark])
    expect(evaluateCompletion(def, s).complete).toBe(true)
    expect(s.reflection).toContain('Only the first spoon went bright.')
    expect(evaluateCompletion(def, commitSpoons(def, s, done())!).complete).toBe(true)
  })
  it('keeps wrong predictions as they were made', () => {
    const s = run(done({ guesses: [false, true, false] }))
    expect(s.predictionHistory.map((x) => x.choiceId)).toEqual(['tarnish-stays', 'tarnish-lifts', 'tarnish-stays'])
    expect(s.predictionHistory.map((x) => x.grade)).toEqual(['wrong', 'wrong', 'right'])
    expect(evaluateCompletion(def, s).complete).toBe(true)
  })
  it('keeps words written in the earlier lab bench', () => {
    const once = studioReflection(done(), studioText.logNames, 'My own note.')
    expect(once).toMatch(/^My own note\. Studio log\./)
    expect(studioReflection(done(), studioText.logNames, once)).toBe(once)
  })
})

describe('studio saves', () => {
  const read = (v: unknown) => validStudioRecord(v, asked.length)
  it('accepts its own records and refuses ones it did not write', () => {
    expect(read({ version: 1, current: newStudio(), best: null })).not.toBeNull()
    expect(read({ version: 1, current: done(), best: { points: STUDIO_MAX, stars: 3 } })).not.toBeNull()
    for (const bad of [
      null, {}, { version: 2, current: done(), best: null },
      { version: 1, current: done(), best: { points: 9999, stars: 3 } },
      { version: 1, current: done({ guesses: [true] }), best: null },
      { version: 1, current: done({ placed: ['contact'] }), best: null },
      { version: 1, current: done({ mitts: null }), best: null },
      { version: 1, current: done({ question: 2, firstTry: [true, true] }), best: null },
    ]) expect(read(bad)).toBeNull()
  })
  it('travels in a backup, and an older backup leaves this device’s game alone', async () => {
    await clearAllData()
    const record = { version: 1 as const, current: done(), best: { points: 320, stars: 2 } }
    await saveStudio('explore', record)
    const text = await exportBackup()
    await clearAllData()
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.error)
    await restoreBackup(parsed.backup)
    expect(await loadStudio('explore', def)).toEqual(record)

    const old = JSON.parse(text) as BackupFile
    old.schemaVersion = 6
    expect(parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) })).ok).toBe(false)
    for (const key of ['townChallenges', 'voyages', 'foundries', 'bays', 'markets', 'studios', 'platings'] as const) delete old.data[key]
    const older = parseBackup(JSON.stringify({ ...old, checksum: backupChecksum(old) }))
    if (!older.ok) throw new Error(older.error)
    await restoreBackup(older.backup)
    expect(await loadStudio('explore', def)).toEqual(record)
  })
})
