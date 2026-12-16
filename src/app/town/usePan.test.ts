import { describe, expect, it } from 'vitest'
import { isDrag, keyDelta, panKeyDelta, safeOffset } from './usePan'

describe('usePan helpers', () => {
  it('a pointer move under 6 px is a tap, not a drag', () => {
    expect(isDrag(3, 4)).toBe(false)
    expect(isDrag(6, 0)).toBe(true)
  })
  it('arrow keys map to PAN_STEP moves', () => {
    expect(keyDelta('ArrowLeft')).toEqual({ x: -80, y: 0 })
    expect(keyDelta('ArrowDown')).toEqual({ x: 0, y: 80 })
    expect(keyDelta('PageUp')).toBeNull()
    expect(keyDelta('Tab')).toBeNull()
  })
  it('arrows with Alt, Ctrl or Meta held are left to the browser', () => {
    const key = { key: 'ArrowLeft', altKey: false, ctrlKey: false, metaKey: false }
    expect(panKeyDelta(key)).toEqual({ x: -80, y: 0 })
    expect(panKeyDelta({ ...key, altKey: true })).toBeNull()
    expect(panKeyDelta({ ...key, ctrlKey: true })).toBeNull()
    expect(panKeyDelta({ ...key, metaKey: true })).toBeNull()
  })
  it('safeOffset keeps the previous offset when the next one is not finite', () => {
    const prev = { x: 10, y: 20 }
    expect(safeOffset({ x: NaN, y: 5 }, prev)).toBe(prev)
    expect(safeOffset({ x: 1, y: Infinity }, prev)).toBe(prev)
    expect(safeOffset({ x: 1, y: 2 }, prev)).toEqual({ x: 1, y: 2 })
  })
})
