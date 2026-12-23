// The quality domain's contract: tiers differ only in presentation cost,
// fallbacks are decided in one place, High stays locked until a measured
// scene fits the budget, and the persisted preference is forgiving.
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TIER,
  QUALITY_SETTINGS,
  QUALITY_STORAGE_KEY,
  QUALITY_TIERS,
  effectivePixelRatio,
  highPermitted,
  loadTier,
  parseTier,
  presentationFor,
  saveTier,
  withinBudget,
  type KeyValueStorage,
} from './quality'

const fakeStorage = (initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  }
}

describe('tier settings are presentation cost only', () => {
  it('2D is flat; the other three are 3D with rising cost', () => {
    expect(QUALITY_SETTINGS['2d'].presentation).toBe('2d')
    for (const t of ['lite3d', 'standard', 'high'] as const) {
      expect(QUALITY_SETTINGS[t].presentation, t).toBe('3d')
    }
    expect(QUALITY_SETTINGS.lite3d.dprCap).toBe(1)
    expect(QUALITY_SETTINGS.lite3d.shadows).toBe(false)
    expect(QUALITY_SETTINGS.standard.dprCap).toBe(2)
    expect(QUALITY_SETTINGS.standard.shadowMapSize).toBe(1024)
    expect(QUALITY_SETTINGS.high.shadowMapSize).toBeGreaterThan(QUALITY_SETTINGS.standard.shadowMapSize)
  })

  it('pixel ratios are capped per tier', () => {
    expect(effectivePixelRatio('lite3d', 3)).toBe(1)
    expect(effectivePixelRatio('standard', 3)).toBe(2)
    expect(effectivePixelRatio('high', 3)).toBe(2)
    expect(effectivePixelRatio('standard', 1.5)).toBe(1.5)
    expect(effectivePixelRatio('standard', 0)).toBe(1)
  })

  it('the default tier is conservative (never High)', () => {
    expect(DEFAULT_TIER).not.toBe('high')
    expect(QUALITY_TIERS).toContain(DEFAULT_TIER)
  })
})

describe('presentationFor decides 3D vs flat in one place', () => {
  const ok = { webglAvailable: true, contextLost: false }

  it('shows the chosen 3D tier when WebGL is available', () => {
    expect(presentationFor('standard', ok)).toEqual({ presentation: '3d', effectiveTier: 'standard', reason: null })
    expect(presentationFor('lite3d', ok).presentation).toBe('3d')
    expect(presentationFor('high', ok).effectiveTier).toBe('high')
  })

  it('a chosen 2D tier is flat with no fallback reason', () => {
    expect(presentationFor('2d', { webglAvailable: false, contextLost: true })).toEqual({
      presentation: '2d',
      effectiveTier: '2d',
      reason: null,
    })
  })

  it('no WebGL demotes a 3D tier to flat, with a visible reason', () => {
    expect(presentationFor('standard', { webglAvailable: false, contextLost: false })).toEqual({
      presentation: '2d',
      effectiveTier: '2d',
      reason: 'webgl-unavailable',
    })
  })

  it('a lost context demotes to flat, with its own reason', () => {
    expect(presentationFor('lite3d', { webglAvailable: true, contextLost: true })).toMatchObject({
      presentation: '2d',
      reason: 'context-lost',
    })
  })
})

describe('the High budget gate', () => {
  it('locked with no measured scene, open inside the budget, locked over it', () => {
    expect(highPermitted(null)).toBe(false)
    expect(highPermitted({ geometries: 11, materials: 42, meshes: 79 })).toBe(true)
    expect(highPermitted({ geometries: 11, materials: 60, meshes: 79 })).toBe(false)
    expect(withinBudget({ geometries: 16, materials: 48, meshes: 120 })).toBe(true)
    expect(withinBudget({ geometries: 17, materials: 48, meshes: 120 })).toBe(false)
  })
})

describe('tier preference persistence', () => {
  it('round-trips through storage under its own key', () => {
    const s = fakeStorage()
    saveTier('lite3d', s)
    expect(s.data.get(QUALITY_STORAGE_KEY)).toBe('lite3d')
    expect(loadTier(s)).toBe('lite3d')
  })

  it('defaults when nothing is stored, null, or garbage', () => {
    expect(loadTier(fakeStorage())).toBe(DEFAULT_TIER)
    expect(loadTier(null)).toBe(DEFAULT_TIER)
    expect(loadTier(fakeStorage({ [QUALITY_STORAGE_KEY]: 'ultra' }))).toBe(DEFAULT_TIER)
    expect(parseTier(null)).toBeNull()
    expect(parseTier('2d')).toBe('2d')
  })

  it('never throws on a hostile store', () => {
    const hostile: KeyValueStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(loadTier(hostile)).toBe(DEFAULT_TIER)
    expect(() => saveTier('high', hostile)).not.toThrow()
  })
})

describe('C10 device-wide display defaults', () => {
  const store = (v: string | null) => ({ getItem: () => v, setItem: () => undefined })
  it('2D (flat) asks for flat views; Lite 3D for light mode; others change nothing', async () => {
    const { deviceWideDefaults } = await import('./quality')
    expect(deviceWideDefaults(store('2d'))).toEqual({ flat: true, lite: false })
    expect(deviceWideDefaults(store('lite3d'))).toEqual({ flat: false, lite: true })
    expect(deviceWideDefaults(store('standard'))).toEqual({ flat: false, lite: false })
    expect(deviceWideDefaults(store(null))).toEqual({ flat: false, lite: false })
    expect(deviceWideDefaults(null)).toEqual({ flat: false, lite: false })
  })
})
