import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bareCurrentDensityAPerM2, currentDemandPieces, demandAt } from '../sim/demand'
import { galvanicCouple } from '../sim/potentials'
import { type Scenario, simulateSteel } from '../sim/simulate'
import { careers } from './careers'
import { characters } from './characters'
import { dialogue } from './dialogue'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'
import { simulation } from './simulation'
import type { FixOption } from './types'
import { validateContent } from './validate'

const doc = readFileSync('docs/science-sources.md', 'utf8')
const m = missions.find((x) => x.id === 'shipyard')
if (!m) throw new Error('shipyard mission missing')
const fix = m.fix
const galvanicPartner = fix.galvanicPartner
if (!galvanicPartner) throw new Error('shipyard fix missing its galvanic partner')

const base = (): Scenario => ({
  environment: { kind: fix.environment.kind, temperatureC: fix.environment.temperatureC.value },
  coating: { kind: 'none' },
  protection: { kind: 'none' },
  steelAreaM2: fix.steelAreaM2,
  galvanicPartner,
})

/**
 * A fix survives when the steel loss over the design life stays below the allowance and any anodes
 * are still working at the end of it. DNV-RP-B401 says anodes must last at least the structure's
 * design life (docs/science-sources.md §4); it doesn't set that length. The mission's design life
 * (20 years) is a story parameter in missions.ts.
 */
const fails = (s: Scenario) => {
  const r = simulateSteel(s, fix.designLifeYears)
  return r.lossUm >= fix.allowanceUm.value || r.anodesUsedUpAtYears !== null
}

/** Every choice of option: anodes of each count from 1 to maxCount, or paint. */
function choices(): { label: string; cost: number; scenario: Scenario }[] {
  return fix.options.flatMap((o: FixOption): { label: string; cost: number; scenario: Scenario }[] => {
    if (o.kind === 'paint') {
      return [{ label: o.id, cost: o.cost, scenario: { ...base(), coating: { kind: 'paint' as const, scratch: o.scratch } } }]
    }
    return Array.from({ length: o.maxCount }, (_, i) => ({
      label: `${o.id} x${i + 1}`,
      cost: o.costEach * (i + 1),
      scenario: {
        ...base(),
        protection: { kind: 'sacrificial' as const, metal: o.metal, count: i + 1, massKg: o.massKg },
      },
    }))
  })
}

describe('shipyard content', () => {
  it('passes validateContent', () => {
    expect(validateContent({ missions, dialogue, quiz, lessonPlans, simulation, characters, careers })).toEqual([])
  })

  it('has the shipyard mission with brief, success and failure scenes', () => {
    expect(m.structure).toBe('shipyard')
    expect(m.priority).toBe('core')
    for (const id of [m.briefSceneId, m.successSceneId, m.failureSceneId]) {
      expect(dialogue.some((d) => d.id === id)).toBe(true)
    }
  })

  it('graded prediction is steel vs copper, and the engine says steel is the anode', () => {
    expect(m.prediction.galvanicPair).toEqual(['Fe', 'Cu'])
    const c = galvanicCouple('Fe', 'Cu')
    expect(c.anode).toBe('Fe')
    expect(c.cathode).toBe('Cu')
  })

  it('doing nothing fails within the design life', () => {
    expect(fails(base())).toBe(true)
    const yearsToFail = [1, 2, 5, 10, 15, 19].find((y) => simulateSteel(base(), y).lossUm >= fix.allowanceUm.value)
    expect(yearsToFail).toBeDefined()
  })

  it('offers no paint: the shipyard fix is anodes only', () => {
    expect(fix.options.some((o) => o.kind === 'paint')).toBe(false)
  })

  it('every offered fix: more anodes never does worse', () => {
    const anodes = fix.options.flatMap((o) => (o.kind === 'anodes' ? [o] : []))
    expect(anodes.length).toBeGreaterThan(0)
    for (const o of anodes) {
      let previous = simulateSteel(base(), fix.designLifeYears).lossUm
      for (let count = 1; count <= o.maxCount; count++) {
        const scenario: Scenario = {
          ...base(),
          protection: { kind: 'sacrificial', metal: o.metal, count, massKg: o.massKg },
        }
        const loss = simulateSteel(scenario, fix.designLifeYears).lossUm
        expect(loss, `${o.id} x${count}`).toBeLessThanOrEqual(previous)
        previous = loss
      }
    }
  })

  it('at least one fix within budget survives the design life', () => {
    expect(choices().some((c) => c.cost <= fix.budget && !fails(c.scenario))).toBe(true)
  })

  it('some surviving fix costs more than the budget, so overspending is possible', () => {
    const surviving = choices().filter((c) => !fails(c.scenario))
    expect(Math.min(...surviving.map((c) => c.cost))).toBeLessThanOrEqual(fix.budget)
    expect(surviving.some((c) => c.cost > fix.budget)).toBe(true)
  })

  it('aluminium and magnesium work within budget, but cheap zinc alone does not', () => {
    const ok = (prefix: string) => choices().some((c) => c.label.startsWith(prefix) && c.cost <= fix.budget && !fails(c.scenario))
    expect(ok('aluminium')).toBe(true)
    expect(ok('magnesium')).toBe(true)
    expect(ok('zinc')).toBe(false)
  })

  it('anode sizing uses the sourced DNV tropical seawater density (0.070 A/m²), not the 0.1 placeholder', () => {
    const env = { kind: fix.environment.kind, temperatureC: fix.environment.temperatureC.value }
    expect(bareCurrentDensityAPerM2(env)).toBe(simulation.currentDensity.seawaterMeanAPerM2.tropical.value)
    expect(simulation.currentDensity.seawaterMeanAPerM2.tropical.value).toBe(0.07)
    expect(simulation.currentDensity.seawaterMeanAPerM2.tropical.placeholder).not.toBe(true)
    const demandA = demandAt(currentDemandPieces({ kind: 'none' }, env, fix.steelAreaM2, Infinity, simulation, galvanicPartner.areaM2), 0)
    expect(demandA).toBeCloseTo((fix.steelAreaM2 + galvanicPartner.areaM2) * 0.07, 9)
  })

  it('magnesium carries a one-line hint, sourced from science-sources.md, that it belongs in soil and fresh water', () => {
    const mg = fix.options.find((o) => o.kind === 'anodes' && o.metal === 'Mg')
    const note = mg?.kind === 'anodes' ? mg.note : undefined
    expect(note?.text).toMatch(/soil and fresh water/)
    expect(note?.text).toMatch(/zinc or aluminium/)
    expect(note?.text.split(/(?<=\.)\s/).length).toBe(1) // one line
    expect(note?.source).toMatch(/science-sources\.md §4/)
    expect(doc).toContain('Where each anode belongs')
    expect(doc).toMatch(/seldom used in seawater/)
    // Only magnesium has one.
    expect(fix.options.filter((o) => o.kind === 'anodes' && o.note)).toHaveLength(1)
  })

  it('every surviving anode fix keeps its anodes working for the whole design life', () => {
    for (const c of choices().filter((x) => !fails(x.scenario))) {
      expect(simulateSteel(c.scenario, fix.designLifeYears).anodesUsedUpAtYears, c.label).toBeNull()
    }
    // The lesson is that anodes protect the steel, not that it scrapes under the allowance:
    // a within-budget winner loses far less than doing nothing.
    const none = simulateSteel(base(), fix.designLifeYears).lossUm
    for (const c of choices().filter((x) => x.cost <= fix.budget && !fails(x.scenario))) {
      expect(simulateSteel(c.scenario, fix.designLifeYears).lossUm, c.label).toBeLessThan(none * 0.1)
    }
  })

  it('a single anode of any metal is not enough', () => {
    const singles = choices().filter((c) => c.label.endsWith(' x1'))
    expect(singles).toHaveLength(fix.options.filter((o) => o.kind === 'anodes').length)
    for (const c of singles) expect(fails(c.scenario), c.label).toBe(true)
  })

  it('zinc can work if the player overspends', () => {
    expect(choices().some((c) => c.label.startsWith('zinc') && c.cost > fix.budget && !fails(c.scenario))).toBe(true)
  })

  it('every zinc choice within budget fails', () => {
    const zinc = choices().filter((c) => c.label.startsWith('zinc') && c.cost <= fix.budget)
    expect(zinc.every((c) => fails(c.scenario))).toBe(true)
  })

  it('every career-card source URL is in docs/science-sources.md', () => {
    const urls = careers.flatMap((c) => c.sources)
    expect(urls.length).toBeGreaterThanOrEqual(3)
    for (const url of urls) expect(doc, url).toContain(url)
  })

  it('characters use skin tones outside the rust ramp', () => {
    const rust = ['#E8A15B', '#C8632A', '#8A3A1C', '#4A2312']
    for (const c of characters) expect(rust).not.toContain(c.skin.toUpperCase())
    expect(new Set(characters.map((c) => c.skin)).size).toBe(characters.length)
  })
})

describe('copy rulings (Task 11)', () => {
  it('the success line credits the anodes, not zinc', () => {
    const lines = dialogue.find((d) => d.id === 'shipyard-success')?.lines.map((l) => l.text) ?? []
    expect(lines.some((l) => l.startsWith("The anodes gave themselves up so the steel didn't have to."))).toBe(true)
    expect(lines.join(' ')).not.toMatch(/zinc/i)
  })

  it('the success scene says real ships use paint too, and points to the bridge for coatings', () => {
    const lines = dialogue.find((d) => d.id === 'shipyard-success')?.lines.map((l) => l.text) ?? []
    expect(lines.length).toBeLessThanOrEqual(3)
    expect(lines.join(' ')).toMatch(/paint as well as anodes/)
    expect(lines.join(' ')).toMatch(/bridge/)
  })

  it('no explain answer ends with a full stop, so the correct one is not given away', () => {
    const texts = quiz.filter((q) => q.missionId === 'shipyard').flatMap((q) => q.choices.map((c) => c.text))
    expect(texts.length).toBeGreaterThan(0)
    expect(texts.filter((t) => /[.!?]$/.test(t))).toEqual([])
  })
})
