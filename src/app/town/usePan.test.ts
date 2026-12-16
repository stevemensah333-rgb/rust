import { describe, expect, it } from 'vitest'
import { glideStep, isDrag, keyDelta, panKeyDelta, safeOffset } from './usePan'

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
  it('a glide step stays inside the world for the view size now, even if the window was resized mid-glide', () => {
    const world = { w: 1600, h: 900 }
    // The glide was planned for a 1000 px view (to x = 600), then the view grew to 1300 px wide.
    const view = { w: 1300, h: 700 }
    const step = glideStep({ x: 0, y: 0 }, { x: 600, y: 200 }, 10_000, world, view)
    expect(step).toEqual({ x: 300, y: 200 })
  })
})
