import { describe, expect, it } from 'vitest'
import { createAtomModel, ionCharge, stepAtomModel, type AtomModel } from './atomModel'
import type { MetalId } from '../../content/types'

function run(anode: MetalId, cathode: MetalId | null, seed: number, seconds: number): AtomModel {
  let m = createAtomModel(anode, cathode, seed)
  for (let i = 0; i < seconds * 60; i++) m = stepAtomModel(m, 1000 / 60)
  return m
}

describe('atom model', () => {
  it('a frame time earlier than the last one (as Firefox can give) never runs time backwards', () => {
    const m = run('Fe', 'Cu', 1, 20)
    expect(stepAtomModel(m, -40)).toEqual(stepAtomModel(m, 0))
  })

  it('releases two electrons for every iron ion (Fe → Fe²⁺ + 2e⁻)', () => {
    const m = run('Fe', 'Cu', 1, 20)
    expect(m.counters.ionsReleased).toBeGreaterThan(3)
    expect(m.counters.electronsReleased).toBe(2 * m.counters.ionsReleased)
  })

  it('releases three electrons for every aluminium ion (Al → Al³⁺ + 3e⁻)', () => {
    const m = run('Al', 'Cu', 1, 20)
    expect(ionCharge('Al')).toBe(3)
    expect(m.counters.ionsReleased).toBeGreaterThan(3)
    expect(m.counters.electronsReleased).toBe(3 * m.counters.ionsReleased)
  })

  it('uses four electrons for every oxygen molecule reduced', () => {
    const m = run('Fe', 'Cu', 2, 40)
    expect(m.counters.o2Reduced).toBeGreaterThan(0)
    expect(m.counters.electronsConsumed).toBe(4 * m.counters.o2Reduced)
    expect(m.hydroxide.length).toBeGreaterThan(0)
  })

  it('never consumes more electrons than were released', () => {
    let m = createAtomModel('Zn', 'Cu', 3)
    for (let i = 0; i < 3000; i++) {
      m = stepAtomModel(m, 16)
      expect(m.counters.electronsConsumed).toBeLessThanOrEqual(m.counters.electronsReleased)
    }
  })

  it('releases nothing with no cathode', () => {
    const m = run('Fe', null, 4, 20)
    expect(m.counters.ionsReleased).toBe(0)
    expect(m.counters.electronsReleased).toBe(0)
    expect(m.ions).toHaveLength(0)
    expect(m.electrons).toHaveLength(0)
  })

  it('is deterministic for a seed', () => {
    expect(run('Fe', 'Cu', 7, 10)).toEqual(run('Fe', 'Cu', 7, 10))
    expect(run('Fe', 'Cu', 7, 10)).not.toEqual(run('Fe', 'Cu', 8, 10))
  })
})
