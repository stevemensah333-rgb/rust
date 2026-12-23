import { describe, expect, it } from 'vitest'
import { type BenchState, benchPair, benchReducer, circuitClosed, lockedBench } from './benchState'

const empty: BenchState = { slots: [null, null], clips: [false, false], held: null }

describe('the lab bench', () => {
  it('reset empties the slots, the clips and the hand', () => {
    const busy: BenchState = { slots: ['Fe', 'Cu'], clips: [true, false], held: 'Zn' }
    expect(benchReducer(busy, { type: 'reset' })).toEqual(empty)
  })

  it('tap-tap: pick a metal, then a slot, places it', () => {
    const picked = benchReducer(empty, { type: 'pick', metal: 'Fe' })
    expect(picked.held).toBe('Fe')
    const dropped = benchReducer(picked, { type: 'drop', slot: 1 })
    expect(dropped.slots).toEqual([null, 'Fe'])
    expect(dropped.held).toBeNull()
  })

  it('drop with nothing held changes nothing', () => {
    expect(benchReducer(empty, { type: 'drop', slot: 0 })).toEqual(empty)
  })

  it('drag: place puts a metal straight into a slot', () => {
    const s = benchReducer(empty, { type: 'place', metal: 'Cu', slot: 0 })
    expect(s.slots).toEqual(['Cu', null])
    expect(s.held).toBeNull()
  })

  it('placing into a filled slot swaps the metal back to the tray', () => {
    const a = benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 })
    const b = benchReducer(a, { type: 'place', metal: 'Zn', slot: 0 })
    expect(b.slots).toEqual(['Zn', null])
  })

  it('the tray keeps its metals, so one metal can go in both slots', () => {
    const a = benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 })
    const b = benchReducer(a, { type: 'place', metal: 'Fe', slot: 1 })
    expect(b.slots).toEqual(['Fe', 'Fe'])
  })

  it('removing a metal unclips that slot', () => {
    let s = benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 })
    s = benchReducer(s, { type: 'place', metal: 'Cu', slot: 1 })
    s = benchReducer(s, { type: 'clip', slot: 0 })
    s = benchReducer(s, { type: 'clip', slot: 1 })
    s = benchReducer(s, { type: 'remove', slot: 0 })
    expect(s.slots).toEqual([null, 'Cu'])
    expect(s.clips).toEqual([false, true])
  })

  it('replacing a metal unclips its slot too', () => {
    let s = benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 })
    s = benchReducer(s, { type: 'clip', slot: 0 })
    s = benchReducer(s, { type: 'place', metal: 'Zn', slot: 0 })
    expect(s.clips[0]).toBe(false)
  })

  it('cannot clip an empty slot', () => {
    expect(benchReducer(empty, { type: 'clip', slot: 0 }).clips).toEqual([false, false])
  })

  it('the circuit closes only with two metals and two clips', () => {
    let s = benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 })
    expect(circuitClosed(s)).toBe(false)
    s = benchReducer(s, { type: 'place', metal: 'Cu', slot: 1 })
    s = benchReducer(s, { type: 'clip', slot: 0 })
    expect(circuitClosed(s)).toBe(false)
    s = benchReducer(s, { type: 'clip', slot: 1 })
    expect(circuitClosed(s)).toBe(true)
    s = benchReducer(s, { type: 'unclip', slot: 1 })
    expect(circuitClosed(s)).toBe(false)
  })

  it('the same metal in both slots is allowed and gives a pair', () => {
    let s = benchReducer(empty, { type: 'place', metal: 'Zn', slot: 0 })
    s = benchReducer(s, { type: 'place', metal: 'Zn', slot: 1 })
    expect(benchPair(s)).toEqual(['Zn', 'Zn'])
  })

  it('has no pair until both slots are filled', () => {
    expect(benchPair(empty)).toBeNull()
    expect(benchPair(benchReducer(empty, { type: 'place', metal: 'Fe', slot: 0 }))).toBeNull()
  })

  it('cancel drops what you are holding', () => {
    const s = benchReducer(empty, { type: 'pick', metal: 'Fe' })
    expect(benchReducer(s, { type: 'cancel' }).held).toBeNull()
  })

  it('picking the metal you already hold puts it down', () => {
    const s = benchReducer(empty, { type: 'pick', metal: 'Fe' })
    expect(benchReducer(s, { type: 'pick', metal: 'Fe' }).held).toBeNull()
  })
})

describe('the locked bench', () => {
  it('holds the pair with both clips on and nothing in the hand, so the circuit is closed', () => {
    const locked = lockedBench(['Fe', 'Cu'])
    expect(locked).toEqual({ slots: ['Fe', 'Cu'], clips: [true, true], held: null })
    expect(circuitClosed(locked)).toBe(true)
    expect(benchPair(locked)).toEqual(['Fe', 'Cu'])
  })
})
