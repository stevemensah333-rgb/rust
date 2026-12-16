import { describe, expect, it } from 'vitest'
import masks from '../../assets/rust/masks.json'
import { type RustMask, patchShade, stageKey, visibleShapes } from './rustStage'

const mask = masks.masks[0] as RustMask

describe('rust stages (design §9: patches spread, darken through the ramp, then flake and hole)', () => {
  it('shows nothing on clean steel (level 0)', () => {
    expect(visibleShapes(mask, 0)).toEqual([])
  })

  it('shows more as corrosion grows, and everything at level 1', () => {
    const counts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((l) => visibleShapes(mask, l).length)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]!)
    expect(counts.at(-1)).toBe(mask.shapes.length)
  })

  it('keeps flakes until 0.6 and holes until 0.85', () => {
    expect(visibleShapes(mask, 0.59).some((s) => s.kind === 'flake')).toBe(false)
    expect(visibleShapes(mask, 0.84).some((s) => s.kind === 'hole')).toBe(false)
    expect(visibleShapes(mask, 1).some((s) => s.kind === 'flake')).toBe(true)
    expect(visibleShapes(mask, 1).some((s) => s.kind === 'hole')).toBe(true)
  })

  it('darkens a patch through the ramp as it ages: rust-1 → rust-2 → rust-3 → rust-4', () => {
    expect(patchShade(0.3, 0.3)).toBe(1)
    expect(patchShade(0.5, 0.3)).toBe(2)
    expect(patchShade(0.7, 0.3)).toBe(3)
    expect(patchShade(1, 0.3)).toBe(4)
  })

  it('clamps levels outside 0–1', () => {
    expect(visibleShapes(mask, -1)).toEqual([])
    expect(visibleShapes(mask, 2).length).toBe(mask.shapes.length)
  })

  it('every mask threshold lies between 0 and 1', () => {
    for (const m of masks.masks) for (const s of m.shapes) expect(s.threshold > 0 && s.threshold <= 1).toBe(true)
  })
})

describe('stageKey', () => {
  it('stays the same while no shape appears and no patch darkens, and changes when one does', () => {
    const levels = Array.from({ length: 201 }, (_, i) => i / 200)
    const keys = levels.map((l) => stageKey(mask, l))
    for (let i = 1; i < levels.length; i++) {
      const same = visibleShapes(mask, levels[i]!).length === visibleShapes(mask, levels[i - 1]!).length &&
        visibleShapes(mask, levels[i]!).every((s, j) => s.kind !== 'patch' || patchShade(levels[i]!, s.threshold) === patchShade(levels[i - 1]!, visibleShapes(mask, levels[i - 1]!)[j]!.threshold))
      expect(keys[i] === keys[i - 1], `at ${levels[i]}`).toBe(same)
    }
    expect(stageKey(mask, 0)).not.toBe(stageKey(mask, 0.95))
  })
})
