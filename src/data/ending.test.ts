import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { endingText, jobs, summerLabs } from '../content/ending'
import { experimentDefFor } from '../content/experimentDefs'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'
import { fixes, GAME_BUDGET } from '../content/exp1Voyage'
import { jobArt } from '../game/ending/endingArt'
import { ENDING_LAYOUTS } from '../game/ending/endingLayout'
import { newPlating } from '../game/plating/platingModel'
import { LAYOUTS } from '../game/voyage/layout'
import { newVoyage } from '../game/voyage/voyageModel'
import { experimentReducer, toSessionCheckpoint } from '../sim/experiment'
import { completeOfficially } from '../test/completionKit'
import { db } from './db'
import { loadSummer } from './ending'
import { saveExperimentSession } from './experimentSessions'
import { readPlating, savePlating } from './platings'
import { experimentSessionKey } from './sessionKey'
import { saveVoyage } from './voyages'

const CLASS = 'student:c1:ama'
const finish = async (who: string, count = 6) => {
  for (const l of summerLabs.slice(0, count)) await saveExperimentSession(who, completeOfficially(experimentDefFor(l.experimentId)!))
}

describe('summer ending', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })
  it('counts official labs only, for this learner only', async () => {
    await finish('explore', 5)
    await savePlating('explore', { version: 1, current: newPlating(), best: { points: 390, stars: 3 } })
    expect(await loadSummer('explore')).toMatchObject({ done: 5, total: 6, points: 390, stars: 3 })
    expect(await loadSummer(CLASS)).toMatchObject({ done: 0, points: 0, stars: 0, budget: null })
  })
  it('adds up best games, and leaves gaps for labs done without one', async () => {
    await finish('explore')
    await savePlating('explore', { version: 1, current: newPlating(), best: { points: 300, stars: 2 } })
    const docked = { ...newVoyage(), step: 'dock' as const, met: ['anode', 'cathode', 'metallic', 'electrolyte'] as never, poured: [true, true, true, true], predicted: 3, look: 2, reached: 2, spotted: true, question: 8, firstTry: Array<boolean>(8).fill(true), threatNamed: true, fix: 'zinc' as const }
    await saveVoyage('explore', { version: 1, current: docked, plan: null, best: { points: 500, stars: 3 } })
    const s = await loadSummer('explore')
    expect(s).toMatchObject({ done: 6, points: 800, stars: 5, budget: GAME_BUDGET - fixes.find((f) => f.id === 'zinc')!.price })
    expect(s.best).toEqual([{ points: 500, stars: 3 }, null, null, null, null, { points: 300, stars: 2 }])
  })
  it('follows the official order, with ten jobs that each have a picture', () => {
    expect(summerLabs.map((l) => l.experimentId)).toEqual([...OFFICIAL_EXPERIMENT_IDS])
    expect(jobs).toHaveLength(10)
    expect(Object.keys(jobArt).sort()).toEqual(jobs.map((j) => j.id).sort())
    for (const l of summerLabs) expect(jobs.some((j) => j.from.some((f) => summerLabs[f.lab - 1] === l))).toBe(true)
  })
  it('claims only what the labs show', () => {
    // In Experiment 5 the foil cleans the silver: that is not cathodic protection.
    expect(jobs.find((j) => j.id === 'pipeline')!.from.map((f) => f.lab)).not.toContain(5)
    expect(JSON.stringify([jobs.map((j) => j.from), endingText])).not.toMatch(/chrome|electroform|gold|shelf|recharg|guide/i)
  })
  it('draws well-formed pictures in the same shape as the games', () => {
    for (const id of ['wide', 'tall'] as const) expect([ENDING_LAYOUTS[id].w, ENDING_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
    for (const src of Object.values(jobArt)) {
      const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1))
      for (const [tag] of svg.matchAll(/<[a-zA-Z][^>]*>/g)) {
        const names = [...tag.matchAll(/\s([\w-]+)="/g)].map((m) => m[1])
        expect(new Set(names).size, tag).toBe(names.length)
      }
    }
  })
  it('keeps the browser tests’ six finished labs up to date', async () => {
    const rows = summerLabs.map((l) => ({ key: experimentSessionKey('explore', l.experimentId), value: toSessionCheckpoint(completeOfficially(experimentDefFor(l.experimentId)!)), schemaVersion: 4 }))
    const coat = 'zinc-coating-on-penny'
    const none = 'no-zinc-coating-on-penny'
    const signed = { ...newPlating(), step: 'done', prep: true, wired: 'correct', guesses: [coat, none, none, coat], lookFirst: [true, true, true, true], log: { runs: 'A coat formed.' }, lift: true, dry: true, bonus: false, question: 8, firstTry: Array(8).fill(true) }
    expect(readPlating({ version: 1, current: signed, best: null }, experimentDefFor('silver-pennies')!)).not.toBeNull()
    rows.push({ key: 'plating:explore', value: { version: 1, current: signed, best: { points: 390, stars: 3 } } as never, schemaVersion: 4 })
    await expect(`${JSON.stringify(rows, null, 1)}\n`).toMatchFileSnapshot('../../e2e/fixtures/six-labs.json')
  })
  it('keeps the browser tests’ part-finished labs up to date', async () => {
    const def = (id: string) => experimentDefFor(id)!
    const saved = (id: string, reflection: string | null, opts: Parameters<typeof completeOfficially>[1]) => {
      const s = completeOfficially(def(id), opts)
      return { experimentId: id, value: toSessionCheckpoint(reflection === null ? s : experimentReducer(s, { type: 'setReflection', text: reflection }, def(id))) }
    }
    const sets = {
      // One trial of a lab, nothing explained yet.
      'quick-silver-started': [saved('quick-silver', null, { only: ['contact'], skipExplanation: true })],
      'poly-coat-started': [saved('poly-coat', null, { only: ['water'], skipExplanation: true })],
      'exp1-one-cup': [saved('corrosion-exposure', null, { only: ['saltWater'], skipExplanation: true })],
      // What a class learner hands in: Exp1 unfinished, Exp3 with one miss, Exp4 with a wrong prediction.
      class: [
        saved('corrosion-exposure', 'Gate evidence: peroxide and salt darkened the wool.', { only: ['peroxideSalt'], predict: 'peroxideSalt' }),
        saved('fruit-juice-objective', 'Gate evidence: magnesium read highest; glass would give no circuit.', { predict: 'sample', missFirst: ['fruit-juice-why-difference'] }),
        saved('poly-coat', 'Gate evidence: strong acid bubbled vigorously; bare means no liner.', { predict: 'water' }),
      ],
    }
    await expect(`${JSON.stringify(sets, null, 1)}\n`).toMatchFileSnapshot('../../e2e/fixtures/part-labs.json')
  })
})
