import { describe, expect, it } from 'vitest'
import { GLIDE_MS, centerOn, clampPan, glideOffset, panBy, panRoom } from './pan'

const world = { w: 1600, h: 900 }
const view = { w: 1366, h: 700 }

describe('pan', () => {
  it('clampPan keeps the view inside the world', () => {
    expect(clampPan({ x: -50, y: -50 }, world, view)).toEqual({ x: 0, y: 0 })
    expect(clampPan({ x: 9999, y: 9999 }, world, view)).toEqual({ x: 234, y: 200 })
  })
  it('a view larger than the world is centred', () => {
    expect(clampPan({ x: 0, y: 0 }, world, { w: 2000, h: 1000 })).toEqual({ x: -200, y: -50 })
  })
  it('panBy moves then clamps', () => {
    expect(panBy({ x: 100, y: 100 }, 80, -500, world, view)).toEqual({ x: 180, y: 0 })
  })
  it('centerOn puts the target mid-view, clamped', () => {
    expect(centerOn({ x: 800, y: 450 }, world, view)).toEqual({ x: 117, y: 100 })
    expect(centerOn({ x: 0, y: 0 }, world, view)).toEqual({ x: 0, y: 0 })
  })
  it('glideOffset eases from→to over GLIDE_MS and never goes past either end', () => {
    const from = { x: 0, y: 0 }
    const to = { x: 100, y: 50 }
    expect(glideOffset(from, to, 0)).toEqual(from)
    expect(glideOffset(from, to, GLIDE_MS)).toEqual(to)
    expect(glideOffset(from, to, GLIDE_MS * 5)).toEqual(to)
    expect(glideOffset(from, to, -40)).toEqual(from)
    expect(glideOffset(from, to, NaN)).toEqual(from)
    const mid = glideOffset(from, to, GLIDE_MS / 2)
    expect(mid.x).toBeGreaterThan(50)
    expect(mid.x).toBeLessThan(100)
  })
})

describe('panRoom', () => {
  it('says which ways the view can still move', () => {
    expect(panRoom({ x: 0, y: 0 }, world, view)).toEqual({ left: false, right: true, up: false, down: true })
    expect(panRoom({ x: 234, y: 200 }, world, view)).toEqual({ left: true, right: false, up: true, down: false })
    expect(panRoom({ x: 100, y: 100 }, world, view)).toEqual({ left: true, right: true, up: true, down: true })
  })
  it('a view larger than the world cannot move at all', () => {
    const big = { w: 2000, h: 1000 }
    expect(panRoom(clampPan({ x: 0, y: 0 }, world, big), world, big)).toEqual({ left: false, right: false, up: false, down: false })
  })
  it('a view not measured yet cannot move', () => {
    expect(panRoom({ x: 0, y: 0 }, world, { w: 0, h: 0 }).left).toBe(false)
  })
})
