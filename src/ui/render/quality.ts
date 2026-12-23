// The rendering adapter boundary's quality domain: pure TypeScript, no DOM
// and no renderer imports. Simulation and experiment state live elsewhere
// (pure domain); 3D and 2D presentations are adapters that consume the same
// state and actions. A quality tier changes only presentation cost — pixel
// ratio caps, shadows, antialiasing — never the science: there is no tier
// at which a reading, control, evidence item or assessment differs.
//
// Tiers start conservative: Standard caps the pixel ratio at 2, Lite 3D at
// 1 with no shadows, and High (2048px shadows) is offered only after a
// Standard scene has reported stats inside the shared budget. The user's
// tier preference persists separately from reduced motion (a media query,
// never stored here).

export type QualityTier = '2d' | 'lite3d' | 'standard' | 'high'
export type PresentationKind = '2d' | '3d'

export const QUALITY_TIERS: readonly QualityTier[] = ['2d', 'lite3d', 'standard', 'high']

/** Conservative starting tier: capped pixel ratio, shadows on, no High by default. */
export const DEFAULT_TIER: QualityTier = 'standard'

export interface QualitySettings {
  tier: QualityTier
  presentation: PresentationKind
  /** Hard cap applied to window.devicePixelRatio. */
  dprCap: number
  shadows: boolean
  /** Directional shadow map edge length in px (0 when shadows are off). */
  shadowMapSize: number
  antialias: boolean
}

export const QUALITY_SETTINGS: Record<QualityTier, QualitySettings> = {
  '2d': { tier: '2d', presentation: '2d', dprCap: 1, shadows: false, shadowMapSize: 0, antialias: false },
  lite3d: { tier: 'lite3d', presentation: '3d', dprCap: 1, shadows: false, shadowMapSize: 0, antialias: false },
  standard: { tier: 'standard', presentation: '3d', dprCap: 2, shadows: true, shadowMapSize: 1024, antialias: true },
  high: { tier: 'high', presentation: '3d', dprCap: 2, shadows: true, shadowMapSize: 2048, antialias: true },
}

/** The pixel ratio a renderer should use for a tier on this display. */
export function effectivePixelRatio(tier: QualityTier, deviceDpr: number): number {
  const dpr = deviceDpr > 0 ? deviceDpr : 1
  return Math.min(dpr, QUALITY_SETTINGS[tier].dprCap)
}

// -- Scene budget: what "within budget" means for unlocking High -----------

export interface SceneStats {
  geometries: number
  materials: number
  meshes: number
}

/** Shared ceiling for a reusable scene (mirrors the scene builders' tests). */
export const SCENE_BUDGET: SceneStats = { geometries: 16, materials: 48, meshes: 120 }

export function withinBudget(stats: SceneStats): boolean {
  return (
    stats.geometries <= SCENE_BUDGET.geometries &&
    stats.materials <= SCENE_BUDGET.materials &&
    stats.meshes <= SCENE_BUDGET.meshes
  )
}

/** High is permitted only once a real scene has run inside the budget. */
export function highPermitted(stats: SceneStats | null): boolean {
  return stats !== null && withinBudget(stats)
}

// -- Which presentation to show, and why ------------------------------------

export type FallbackReason = 'webgl-unavailable' | 'context-lost'

export interface PresentationDecision {
  presentation: PresentationKind
  /** The tier actually in force ('2d' whenever a fallback is showing). */
  effectiveTier: QualityTier
  /** Null when the chosen tier is showing as requested. */
  reason: FallbackReason | null
}

/**
 * The one place that decides 3D vs flat: the chosen tier, demoted to flat
 * when WebGL is unavailable or its context was lost. A user who chose 2D
 * gets no fallback reason — nothing has gone wrong.
 */
export function presentationFor(
  tier: QualityTier,
  env: { webglAvailable: boolean; contextLost: boolean },
): PresentationDecision {
  if (tier === '2d') return { presentation: '2d', effectiveTier: '2d', reason: null }
  if (env.contextLost) return { presentation: '2d', effectiveTier: '2d', reason: 'context-lost' }
  if (!env.webglAvailable) return { presentation: '2d', effectiveTier: '2d', reason: 'webgl-unavailable' }
  return { presentation: '3d', effectiveTier: tier, reason: null }
}

// -- Preference persistence (separate from reduced motion) ------------------

export const QUALITY_STORAGE_KEY = 'rust-coast:render-quality:v1'

export interface KeyValueStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function parseTier(raw: string | null | undefined): QualityTier | null {
  return QUALITY_TIERS.includes(raw as QualityTier) ? (raw as QualityTier) : null
}

/** The saved tier, or the conservative default. Never throws. */
export function loadTier(storage: KeyValueStorage | null = defaultStorage()): QualityTier {
  try {
    return parseTier(storage?.getItem(QUALITY_STORAGE_KEY)) ?? DEFAULT_TIER
  } catch {
    return DEFAULT_TIER
  }
}

/** Persist the tier preference. Never throws; a full/blocked store is fine. */
export function saveTier(tier: QualityTier, storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(QUALITY_STORAGE_KEY, tier)
  } catch {
    // Preference persistence is a nicety, never a reason to break the bench.
  }
}

/**
 * C10: the device-wide display setting as a default for the town and the
 * start page. "2D (flat)" asks for flat pictures there too, unless the
 * learner chose 3D on that view; "Lite 3D" asks for the town's light mode.
 * A per-view choice always wins; the science never changes.
 */
export function deviceWideDefaults(storage: KeyValueStorage | null = defaultStorage()): { flat: boolean; lite: boolean } {
  const tier = loadTier(storage)
  return { flat: tier === '2d', lite: tier === 'lite3d' }
}
