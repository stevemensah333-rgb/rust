import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dialogue } from './dialogue'
import { lessonPlans } from './lessonPlans'
import { missions } from './missions'
import { quiz } from './quiz'
import { simulation } from './simulation'
import { validateContent } from './validate'

const doc = readFileSync('docs/science-sources.md', 'utf8')

/** Every object in the data file that carries a `source`, with its path. */
function sourced(node: unknown, path = ''): { path: string; source: string; placeholder: boolean }[] {
  if (Array.isArray(node)) return node.flatMap((n, i) => sourced(n, `${path}[${i}]`))
  if (typeof node !== 'object' || node === null) return []
  const o = node as Record<string, unknown>
  const here =
    typeof o.source === 'string' ? [{ path, source: o.source, placeholder: o.placeholder === true }] : []
  return [
    ...here,
    ...Object.entries(o).flatMap(([k, v]) => (k === 'source' ? [] : sourced(v, path ? `${path}.${k}` : k))),
  ]
}

const all = sourced(simulation)
const mid = (m: keyof typeof simulation.potentialsV) =>
  (simulation.potentialsV[m].low + simulation.potentialsV[m].high) / 2

describe('simulation data file', () => {
  it('has sources to check', () => {
    expect(all.length).toBeGreaterThan(30)
  })

  it('every source URL appears in docs/science-sources.md', () => {
    const missing = all.flatMap(({ path, source }) =>
      (source.match(/https?:\/\/[^\s)>]+/g) ?? []).filter((u) => !doc.includes(u)).map((u) => `${path}: ${u}`),
    )
    expect(missing).toEqual([])
  })

  it('every non-placeholder source names its confidence and a URL, and nothing unverified', () => {
    const bad = all
      .filter((s) => !s.placeholder)
      .filter(
        (s) =>
          !/verified primary|secondary|derived/i.test(s.source) ||
          /unverified/i.test(s.source) ||
          !/https?:\/\//.test(s.source),
      )
      .map((s) => s.path)
    expect(bad).toEqual([])
  })

  it('every placeholder says PLACEHOLDER', () => {
    expect(all.filter((s) => s.placeholder && !s.source.startsWith('PLACEHOLDER')).map((s) => s.path)).toEqual([])
  })

  it('passes validateContent', () => {
    expect(validateContent({ missions, dialogue, quiz, lessonPlans, simulation })).toEqual([])
  })

  it('lists Sn–Pb, Sn–Cu and Pb–Cu as unconfirmed, and nothing else', () => {
    const pairs = simulation.unconfirmedPairs.map((r) => [...r.applies].sort().join('–')).sort()
    expect(pairs).toEqual(['Cu–Pb', 'Cu–Sn', 'Pb–Sn'])
  })

  it('keeps the agreed order Mg < Zn < Al < Fe by midpoint', () => {
    expect(mid('Mg')).toBeLessThan(mid('Zn'))
    expect(mid('Zn')).toBeLessThan(mid('Al'))
    expect(mid('Al')).toBeLessThan(mid('Fe'))
  })

  it('makes every sacrificial anode more negative than the steel protection potential', () => {
    for (const a of Object.values(simulation.anodes)) {
      expect(a.potentialV.value).toBeLessThan(simulation.steelProtectionPotentialV.value)
    }
  })

  it('labels the 0.15 V full-effect point as a modelling choice, not as what its source measured', () => {
    expect(simulation.galvanicFullEffectV.source).toMatch(/^Derived \(researcher modelling choice\)/)
  })
})
