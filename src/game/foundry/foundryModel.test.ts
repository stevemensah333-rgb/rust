import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { beats, cards, foundryText, hiddenChoices, results, sights } from '../../content/exp2Foundry'
import { experimentDefFor } from '../../content/experimentDefs'
import { askedItems, loadFoundry, saveFoundry } from '../../data/foundries'
import { clearAllData, exportBackup, parseBackup, restoreBackup } from '../../data/backup'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { displacementTraitsFor } from '../../ui/labframe/displacementView'
import { answerLab, commitTubes, outcomeOf } from './evidence'
import { FOUNDRY_LAYOUTS } from './foundryLayout'
import { LAYOUTS } from '../voyage/layout'
import { SPECIMENS, betterFoundry, foundryPoints, foundryStars, newFoundry, payOf, placeMetal, rankedRight, validFoundryRecord, type FoundryState } from './foundryModel'

const def = experimentDefFor('mr-copper-miss-sulfate')!
const asked = askedItems(def)
const done = (over: Partial<FoundryState> = {}): FoundryState => ({
  ...newFoundry(),
  step: 'paid',
  tubes: ['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn'],
  predicted: ['deposit', 'deposit', 'nothing', 'deposit', 'slow', 'deposit'],
  ran: true,
  notes: [['coat', 'late'], ['coat'], ['little'], ['bubbles', 'coat'], ['cloudy'], []],
  log: { tubes: 'Magnesium fizzed most.', rank: 'Aluminium was late.' },
  ranking: ['Mg', 'Al', 'Zn', 'Fe', 'Pb', 'Sn'],
  rankTries: [['Mg', 'Al', 'Zn', 'Fe', 'Pb', 'Sn']],
  hiddenFound: true,
  beat: beats.length - 1,
  card: 4,
  cardFirst: [true, true, true, true],
  question: asked.length,
  firstTry: asked.map(() => true),
  ...over,
})

describe('foundry rules', () => {
  it('pays for thinking, not for scrubbing or starting the timer', () => {
    expect(foundryPoints({ ...newFoundry(), step: 'watch', tubes: done().tubes, predicted: done().predicted, ran: true })).toBe(0)
    expect(foundryPoints(done())).toBe(550)
    expect(foundryStars(done()).count).toBe(3)
    expect(betterFoundry({ points: 550, stars: 3 }, done({ rankTries: [done().ranking as never, done().ranking as never] }))).toEqual({ points: 550, stars: 3 })
  })
  it('accepts tin and lead either way round, and nothing else', () => {
    expect(rankedRight(['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb'])).toBe(6)
    expect(rankedRight(['Mg', 'Al', 'Zn', 'Fe', 'Pb', 'Sn'])).toBe(6)
    expect(rankedRight(['Mg', 'Zn', 'Al', 'Fe', 'Sn', 'Pb'])).toBe(4)
  })
  it('moves a metal rather than copying it', () => {
    expect(placeMetal(['Mg', null, 'Al'], 'Mg', 2)).toEqual([null, null, 'Mg'])
  })
  it('pays every finished job, more for careful work, and nothing before the report is in', () => {
    expect(payOf(done({ step: 'ask' })).total).toBe(0)
    expect(payOf(done())).toEqual({ tests: 150, rank: 100, hidden: 50, cards: 100, total: 400 })
    const slow = done({ rankTries: [done().ranking as never, done().ranking as never], hiddenTries: 2, cardFirst: [false, false, true, true] })
    expect(payOf(slow).total).toBe(150 + 50 + 25 + 70)
    expect(foundryStars(slow)).toEqual({ finish: true, rank: false, cards: false, count: 1 })
  })
  it('trusts only records it could have written', () => {
    const ok = { version: 1, current: done(), best: { points: 550, stars: 3 } }
    const read = (x: unknown) => validFoundryRecord(JSON.parse(JSON.stringify(x)), asked.length)
    expect(read(ok)).toEqual(ok)
    expect(read({ version: 1, current: newFoundry(), best: null })?.current).toEqual(newFoundry())
    for (const bad of [{ question: 0 }, { cardFirst: [true] }, { ranking: ['Mg', 'Mg', null, null, null, null] }, { rankTries: [] }, { notes: [['gold'], [], [], [], [], []] }, { log: { tubes: 'x'.repeat(301) } }, { hiddenFound: false }])
      expect(read({ ...ok, current: { ...done(), ...bad } }), JSON.stringify(bad)).toBeNull()
    expect(read({ ...ok, best: { points: 551, stars: 3 } })).toBeNull()
  })
})

describe('foundry evidence', () => {
  it('predictions are marked by the lab’s own rule', () => {
    const s = commitTubes(def, initialExperimentState(def), done())!
    expect(s.predictionHistory.map((p) => p.grade)).toEqual(Array(6).fill('right'))
  })
  it('records six trials with the learner’s notes, hands over every ranking tried, and completes the lab once', () => {
    const v = done({ rankTries: [['Zn', 'Al', 'Mg', 'Fe', 'Sn', 'Pb'], ['Mg', 'Al', 'Zn', 'Fe', 'Pb', 'Sn']] })
    let s = commitTubes(def, initialExperimentState(def), v)!
    expect(s.phase).toBe('explain')
    expect(evaluateCompletion(def, s).complete).toBe(false)
    expect(s.reflection).toBe('Foundry log. Tubes: Magnesium fizzed most. | Ranking: Aluminium was late.')
    expect(s.learnerObservations.map((o) => o.text)).toEqual(['Reddish-brown coat, Slow to start', 'Reddish-brown coat', 'Little or no change', 'Bubbles, Reddish-brown coat', 'Cloudy liquid', ''])
    for (const q of asked) s = answerLab(def, s, v, q.id, q.correctChoiceId)
    expect(s.explainAttempts.filter((a) => a.itemId === 'displacement-order').map((a) => a.correct)).toEqual([false, true])
    expect(evaluateCompletion(def, s).complete).toBe(true)
    expect(s.phase).toBe('complete')
    const again = commitTubes(def, s, v)!
    expect(evaluateCompletion(def, again).complete).toBe(true)
  })
})

describe('foundry content', () => {
  it('describes each tube the way the lab reports it', () => {
    for (const m of SPECIMENS) {
      const t = displacementTraitsFor(m, outcomeOf(def, m))
      expect(/coat (grows|covers)/.test(sights[m]), m).toBe(t.deposit !== 'none')
      expect(/bubbles/i.test(sights[m]), m).toBe(t.bubbles)
      expect(/cloudy/.test(sights[m]), m).toBe(t.cloudy)
      expect(/blue fades/.test(sights[m]), m).toBe(t.blueFaded)
    }
  })
  it('never names the hidden metal, a guide or a temperature too early', () => {
    const { labAfter: _l, toStory: _s, names: _n, ...rest } = foundryText
    const early = JSON.stringify([rest.labBefore, rest.clean, rest.cleanWhy, rest.loadTitle, rest.load, rest.predictChoices, rest.board, rest.noteDone, rest.rankRight, rest.hidden, results, sights])
    expect(early).not.toMatch(/copper|sulfate/i)
    expect(JSON.stringify([foundryText, sights, results, cards, beats, hiddenChoices])).not.toMatch(/guide|°|\d ?C\b|\bship\b|sail|harbour|voyage/i)
  })
  it('shares the voyage’s frame sizes, so one stage fits both', () => {
    for (const id of ['wide', 'tall'] as const) expect([FOUNDRY_LAYOUTS[id].w, FOUNDRY_LAYOUTS[id].h]).toEqual([LAYOUTS[id].w, LAYOUTS[id].h])
  })
  it('travels in backups', async () => {
    await clearAllData()
    await saveFoundry('explore', { version: 1, current: done(), best: { points: 500, stars: 2 } })
    const parsed = parseBackup(await exportBackup())
    if (!parsed.ok) throw new Error(parsed.error)
    await clearAllData()
    expect(await loadFoundry('explore', def)).toBeNull()
    await restoreBackup(parsed.backup)
    expect((await loadFoundry('explore', def))?.best).toEqual({ points: 500, stars: 2 })
  })
})
