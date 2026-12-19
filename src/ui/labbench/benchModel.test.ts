// The bench model is the contract both presentations share: readings come from the
// sim (never invented), are null while the circuit is open, and are stable for a
// pair. Visual/contact states are pure derivations of the one BenchState.
import { describe, expect, it } from 'vitest'
import { emptyBench, type BenchState } from '../../mission/bench'
import { KIT } from '../../app/mission/metalTones'
import { galvanicCouple, voltmeterReading } from '../../sim/potentials'
import {
  BENCH_METALS, benchReading, contactFor, itemVisualState, seededRngForPair, slotOfMetal,
} from './benchModel'

const bench = (patch: Partial<BenchState>): BenchState => ({ ...emptyBench, ...patch })

describe('benchReading', () => {
  it('is null while the circuit is open', () => {
    expect(benchReading(emptyBench)).toBeNull()
    expect(benchReading(bench({ slots: ['Fe', null], clips: [true, false] }))).toBeNull()
    expect(benchReading(bench({ slots: ['Fe', 'Cu'], clips: [true, false] }))).toBeNull()
    expect(benchReading(bench({ slots: ['Fe', 'Cu'], clips: [false, false] }))).toBeNull()
  })

  it('matches the sim model exactly for a closed pair', () => {
    const state = bench({ slots: ['Fe', 'Cu'], clips: [true, true] })
    const expected = voltmeterReading('Fe', 'Cu', seededRngForPair('Fe', 'Cu'))
    expect(benchReading(state)).toBe(expected)
    const couple = galvanicCouple('Fe', 'Cu')
    expect(expected).toBeGreaterThanOrEqual(couple.rangeV[0])
    expect(expected).toBeLessThanOrEqual(couple.rangeV[1])
  })

  it('is stable for a pair and symmetric in slot order', () => {
    const a = bench({ slots: ['Zn', 'Cu'], clips: [true, true] })
    const b = bench({ slots: ['Cu', 'Zn'], clips: [true, true] })
    expect(benchReading(a)).toBe(benchReading(a))
    expect(benchReading(a)).toBe(benchReading(b))
  })

  it('reads zero for the same metal in both beakers', () => {
    expect(benchReading(bench({ slots: ['Sn', 'Sn'], clips: [true, true] }))).toBe(0)
  })
})

describe('bench state derivations', () => {
  it('keeps the tray order in step with the mission kit', () => {
    expect([...BENCH_METALS]).toEqual(KIT)
  })

  it('maps contact none → clipped → valid', () => {
    expect(contactFor(bench({ slots: ['Fe', 'Cu'], clips: [false, true] }), 0)).toBe('none')
    expect(contactFor(bench({ slots: ['Fe', null], clips: [true, false] }), 0)).toBe('clipped')
    expect(contactFor(bench({ slots: ['Fe', 'Cu'], clips: [true, true] }), 1)).toBe('valid')
    expect(contactFor(emptyBench, 0)).toBe('none')
  })

  it('classifies item visuals: held, placed, inspecting, idle', () => {
    const state = bench({ slots: ['Fe', null], held: 'Cu' })
    expect(itemVisualState(state, null, 'Cu')).toBe('selected')
    expect(itemVisualState(state, null, 'Fe')).toBe('placed')
    expect(itemVisualState(state, null, 'Zn')).toBe('idle')
    expect(itemVisualState(state, 'battery', 'battery')).toBe('inspecting')
    expect(itemVisualState(state, 'coated', 'coated')).toBe('inspecting')
    expect(slotOfMetal(state, 'Fe')).toBe(0)
    expect(slotOfMetal(state, 'Cu')).toBeNull()
  })

  it('seeds pairs order-insensitively', () => {
    expect(seededRngForPair('Al', 'Zn')()).toBe(seededRngForPair('Zn', 'Al')())
  })
})
