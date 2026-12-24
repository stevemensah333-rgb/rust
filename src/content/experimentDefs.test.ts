import { describe, expect, it } from 'vitest'
import { experimentDefs } from './experimentDefs'
import { experiments } from './experiments'
import { PIER_PROTECTION_CHALLENGE_ID, SHIPYARD_ANODE_CHALLENGE_ID } from '../town/challenge'
import { applicationTasks } from './tasks'
import { simulation } from './simulation'
import { strings } from './strings'
import { deriveAllObservations } from '../sim/experiment'
import type { ExperimentDefinition } from './types'

const defOf = (id: string): ExperimentDefinition => {
  const d = experimentDefs.find((x) => x.experimentId === id)
  if (!d) throw new Error(`missing def ${id}`)
  return d
}

describe('the six official experiments have session definitions', () => {
  it('covers exactly the official catalogue ids, matched by number order', () => {
    expect(experimentDefs.map((d) => d.experimentId)).toEqual(experiments.map((e) => e.id))
    expect(new Set(experimentDefs.map((d) => d.experimentId)).size).toBe(6)
  })

  it('gives every definition variables, channels, a prediction and explanation items', () => {
    for (const d of experimentDefs) {
      expect(d.variables.length, `${d.experimentId} variables`).toBeGreaterThan(0)
      expect(d.channels.length, `${d.experimentId} channels`).toBeGreaterThan(0)
      expect(d.prediction.choices.length, `${d.experimentId} prediction choices`).toBeGreaterThan(1)
      expect(d.explanation.length, `${d.experimentId} explanation items`).toBeGreaterThan(0)
      expect(d.sources.length, `${d.experimentId} sources`).toBeGreaterThan(0)
      expect(d.assumptions.length, `${d.experimentId} assumptions`).toBeGreaterThan(0)
    }
  })

  it('keeps ids unique within each definition and channels reading only declared variables', () => {
    for (const d of experimentDefs) {
      expect(new Set(d.variables.map((v) => v.id)).size).toBe(d.variables.length)
      expect(new Set(d.channels.map((c) => c.id)).size).toBe(d.channels.length)
      const varIds = new Set(d.variables.map((v) => v.id))
      for (const c of d.channels) {
        for (const r of c.reads) expect(varIds.has(r), `${d.experimentId}/${c.id} reads ${r}`).toBe(true)
      }
      for (const item of d.explanation) {
        const choiceIds = item.choices.map((c) => c.id)
        expect(new Set(choiceIds).size, `${d.experimentId}/${item.id} choice ids unique`).toBe(choiceIds.length)
        if (item.kind === 'single') {
          expect(choiceIds.includes(item.correctChoiceId), `${d.experimentId}/${item.id} correct choice`).toBe(true)
        } else if (item.kind === 'multiple') {
          expect(item.correctChoiceIds.length, `${d.experimentId}/${item.id} correct set`).toBeGreaterThan(0)
          expect(new Set(item.correctChoiceIds).size).toBe(item.correctChoiceIds.length)
          for (const id of item.correctChoiceIds) expect(choiceIds.includes(id), `${d.experimentId}/${item.id} correct ${id}`).toBe(true)
        } else {
          expect([...item.correctOrder].sort(), `${d.experimentId}/${item.id} order is a permutation`).toEqual([...choiceIds].sort())
          // C08: an equivalent group names real ids that sit together in the reference order.
          for (const group of item.equivalentGroups ?? []) {
            const at = group.map((id) => item.correctOrder.indexOf(id)).sort((x, y) => x - y)
            expect(at.every((i) => i >= 0), `${d.experimentId}/${item.id} group ids exist`).toBe(true)
            expect(at.at(-1)! - at[0]! + 1, `${d.experimentId}/${item.id} group is contiguous`).toBe(group.length)
          }
        }
        expect(item.hint.trim()).not.toBe('')
      }
      expect(new Set(d.prediction.choices.map((c) => c.id)).size).toBe(d.prediction.choices.length)
    }
  })

  it('traces every variable, channel, prediction and explanation item to a source', () => {
    for (const d of experimentDefs) {
      const lines = [
        ...d.variables.map((v) => v.source),
        ...d.channels.map((c) => c.source),
        d.prediction.source,
        ...d.explanation.map((e) => e.source),
        ...d.sources,
      ]
      for (const line of lines) {
        expect(line.trim(), `${d.experimentId} source`).not.toBe('')
        expect(line.startsWith('FIXTURE'), `${d.experimentId} real defs never claim fixture provenance`).toBe(false)
      }
    }
  })

  it('takes temperature bounds live from the sourced simulation values', () => {
    for (const d of experimentDefs) {
      for (const v of d.variables) {
        if (v.kind !== 'temperature') continue
        expect(v.min, `${d.experimentId}/${v.id} min`).toBe(simulation.temperature.minC.value)
        expect(v.max, `${d.experimentId}/${v.id} max`).toBe(simulation.temperature.maxC.value)
        expect(v.unit).toBe(simulation.temperature.minC.unit)
        expect(v.source).toBe(simulation.temperature.minC.source)
      }
    }
  })

  it('potential-difference channels read two metals, so same-metal true-zero stays expressible', () => {
    for (const d of experimentDefs) {
      for (const c of d.channels) {
        if (c.derivation !== 'potential-difference' && c.derivation !== 'galvanic-roles') continue
        const metals = c.reads.filter((id) => d.variables.find((v) => v.id === id)?.kind === 'metal')
        expect(metals.length, `${d.experimentId}/${c.id}`).toBe(2)
      }
    }
  })

  it('experiments without a sourced rate model no numeric corrosion rate', () => {
    // Poly Coat (aluminium/polymer), Quick Silver and Silver Pennies have no
    // sourced rate in this repo: their expectation channels must be qualitative.
    for (const [expId, channelId] of [
      ['poly-coat', 'reaction-observation'],
      ['quick-silver', 'reversal'],
      ['silver-pennies', 'plating'],
    ] as const) {
      expect(channelOfUnit(expId, channelId)).toBe('—')
    }
    function channelOfUnit(expId: string, channelId: string): string {
      const c = defOf(expId).channels.find((x) => x.id === channelId)
      if (!c) throw new Error(channelId)
      return c.unit
    }
  })
})

describe('application challenges stay separate linked content', () => {
  it('the fruit-juice experiment links the optional shipyard town challenge with its own assumptions', () => {
    const link = defOf('fruit-juice-objective').challengeLink
    if (!link) throw new Error('expected a challenge link')
    expect(link.challengeId).toBe(SHIPYARD_ANODE_CHALLENGE_ID)
    expect(link.relationship.trim()).not.toBe('')
    expect(link.separateAssumptions.length).toBeGreaterThan(0)
  })

  it('the corrosion-exposure experiment links the optional pier decision with its own assumptions (V3.2 Task 7)', () => {
    const link = defOf('corrosion-exposure').challengeLink
    if (!link) throw new Error('expected a challenge link')
    expect(link.challengeId).toBe(PIER_PROTECTION_CHALLENGE_ID)
    expect(link.openLabel).toBe('Try the pier decision')
    expect(link.relationship.trim()).not.toBe('')
    expect(link.separateAssumptions.join(' ')).toMatch(/educator review/)
  })

  it('every link names its application task’s own lab, and no other definition claims a challenge', () => {
    for (const d of experimentDefs) {
      const task = applicationTasks.find((a) => a.linkedExperimentId === d.experimentId)
      if (task) expect(d.challengeLink?.challengeId).toBe(task.challengeId)
      else expect(d.challengeLink).toBeUndefined()
    }
  })
})

describe('every derivation output is displayable and placeholder-free (H1/H2 regression)', () => {
  const METAL_IDS = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
  // Cartesian grid of apparatus combinations per def (temperature omitted:
  // derivations treat it as "not set", which is itself a legal setup).
  const grid = (def: ExperimentDefinition): Record<string, string | boolean>[] => {
    let combos: Record<string, string | boolean>[] = [{}]
    for (const v of def.variables) {
      const values: (string | boolean)[] =
        v.kind === 'boolean' ? [true, false] : v.kind === 'temperature' ? [] : [...(v.options ?? [])]
      if (values.length === 0) continue
      combos = combos.flatMap((base) => values.map((value) => ({ ...base, [v.id]: value })))
    }
    return combos
  }

  it('qualitative values all have display labels; numeric readings are never placeholders', () => {
    for (const def of experimentDefs) {
      for (const apparatus of grid(def)) {
        for (const obs of deriveAllObservations(def, apparatus)) {
          if (obs.status !== 'reading') continue
          expect(obs.provenance.placeholder, `${def.experimentId}/${obs.channelId} placeholder reading for ${JSON.stringify(apparatus)}`).toBe(false)
          if (typeof obs.value === 'string' && !METAL_IDS.includes(obs.value)) {
            expect(
              (strings.lab.observationValues as Record<string, string>)[obs.value],
              `${def.experimentId}/${obs.channelId} unlabelled qualitative value '${obs.value}'`,
            ).toBeTruthy()
          }
        }
      }
    }
  })
})

describe('teacher results count wording', () => {
  it('uses the singular for exactly one submission', () => {
    expect(strings.teacher.resultsCount(1)).toBe('1 result submission received')
    expect(strings.teacher.resultsCount(0)).toBe('0 result submissions received')
    expect(strings.teacher.resultsCount(7)).toBe('7 result submissions received')
  })
})
