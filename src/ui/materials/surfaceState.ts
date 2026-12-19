// Named surface states for Rust Coast's procedural scenes. Every visual change is
// driven by a domain input — a metal's corrosion coverage (0..1, as produced by
// stripLevels / corrosionLevel), a coating with its scratch (the sim's Coating:
// exposed steel share = scratch.areaFraction), a deposit — never by elapsed
// real-time. The same input always yields the same params and the same seeded
// pattern, in 3D and in the flat presentation.
//
// Chemistry stays honest in colour: iron oxide is the rust ramp (orange→brown),
// but aluminium dulls to a near-white alumina veil, silver tarnishes dark grey,
// zinc blooms white-grey, copper darkens brown-mauve and copper *deposits* stay
// metallic copper. Orange never stands in for reactions that are not iron oxide.
import { strings } from '../../content/strings'
import type { Coating } from '../../sim/coatings'

export type SurfaceMetal = 'Fe' | 'Zn' | 'Cu' | 'Al' | 'Ag' | 'Sn' | 'Pb'

export type SurfaceInput =
  /** A bare metal surface, `coverage` = fraction converted/altered (0 clean .. 1). */
  | { kind: 'metal'; metal: SurfaceMetal; coverage: number }
  /** One metal deposited/plated onto another (e.g. copper onto steel). */
  | { kind: 'deposit'; depositMetal: SurfaceMetal; onMetal: SurfaceMetal; coverage: number }
  /** A coated steel: the sim's Coating (paint/zinc/tin film, optional scratch);
   *  `coverage` = corrosion level of the exposed substrate (from stripLevels). */
  | { kind: 'coated'; coating: Exclude<Coating, { kind: 'none' }>; coverage: number }
  | { kind: 'glass' }
  | { kind: 'electrolyte'; fill: number }

export type SurfaceStage = 'clean' | 'early' | 'moderate' | 'advanced'

export function stageFor(coverage: number): SurfaceStage {
  if (coverage <= 0) return 'clean'
  if (coverage < 0.4) return 'early'
  if (coverage < 0.75) return 'moderate'
  return 'advanced'
}

export interface SurfaceParams {
  kind: SurfaceInput['kind']
  /** Base surface colour (the film colour when coated). */
  base: string
  /** Altered-area colour: the reaction product — never a generic orange. */
  patch: string
  /** Pit colour (deeper alteration). */
  pit: string
  /** Substrate colour showing through film breaks (coated surfaces). */
  substrate: string
  coverage: number
  patchScale: number
  pitDensity: number
  flake: number
  roughness: number
  patchRoughness: number
  metalness: number
  /** Film colour, or null on uncoated surfaces. */
  film: string | null
  filmCoverage: number
  transparent: boolean
  opacity: number
  seed: number
  /** Observation label naming what is shown (strings.materials.labels). */
  label: string
  stage: SurfaceStage
}

const RUST = { patch: '#c8632a', pit: '#4a2312' } as const
const STEEL = '#8fa3b0'

interface ReactionSpec {
  base: string
  patch: string
  pit: string
  patchScale: number
  pitMax: number
  flakeFrom: number | null
  roughClean: number
  roughAltered: number
  metalClean: number
  metalAltered: number
  labels: Record<SurfaceStage, string>
}

const L = strings.materials.labels
const REACTIONS: Record<SurfaceMetal, ReactionSpec> = {
  Fe: {
    base: STEEL, patch: RUST.patch, pit: RUST.pit, patchScale: 0.16, pitMax: 1, flakeFrom: 0.62,
    roughClean: 0.42, roughAltered: 0.96, metalClean: 0.85, metalAltered: 0.25,
    labels: { clean: L.steelClean, early: L.steelEarly, moderate: L.steelModerate, advanced: L.steelAdvanced },
  },
  Zn: {
    base: '#93a8b5', patch: '#d9e0e3', pit: '#aebbc0', patchScale: 0.2, pitMax: 0.12, flakeFrom: null,
    roughClean: 0.5, roughAltered: 0.9, metalClean: 0.7, metalAltered: 0.3,
    labels: { clean: L.zincMetalClean, early: L.zincBloom, moderate: L.zincBloom, advanced: L.zincBloom },
  },
  Cu: {
    base: '#c8838d', patch: '#8c4a58', pit: '#5d2f3a', patchScale: 0.14, pitMax: 0.3, flakeFrom: null,
    roughClean: 0.38, roughAltered: 0.8, metalClean: 0.9, metalAltered: 0.45,
    labels: { clean: L.copperClean, early: L.copperEarly, moderate: L.copperAdvanced, advanced: L.copperAdvanced },
  },
  Al: {
    base: '#b4c0c8', patch: '#e6ebed', pit: '#9aa7ae', patchScale: 0.3, pitMax: 0.25, flakeFrom: null,
    roughClean: 0.45, roughAltered: 0.88, metalClean: 0.85, metalAltered: 0.35,
    labels: { clean: L.aluminiumClean, early: L.aluminiumEarly, moderate: L.aluminiumModerate, advanced: L.aluminiumAdvanced },
  },
  Ag: {
    base: '#ccd1d6', patch: '#454b53', pit: '#2c3138', patchScale: 0.22, pitMax: 0.35, flakeFrom: null,
    roughClean: 0.28, roughAltered: 0.82, metalClean: 0.95, metalAltered: 0.4,
    labels: { clean: L.silverClean, early: L.silverEarly, moderate: L.silverModerate, advanced: L.silverAdvanced },
  },
  Sn: {
    base: '#a7aeb3', patch: '#767f85', pit: '#565e63', patchScale: 0.18, pitMax: 0.3, flakeFrom: null,
    roughClean: 0.5, roughAltered: 0.85, metalClean: 0.8, metalAltered: 0.4,
    labels: { clean: L.tinClean, early: L.tinDull, moderate: L.tinDull, advanced: L.tinDull },
  },
  Pb: {
    base: '#737c85', patch: '#4c545c', pit: '#333a40', patchScale: 0.18, pitMax: 0.3, flakeFrom: null,
    roughClean: 0.55, roughAltered: 0.88, metalClean: 0.75, metalAltered: 0.35,
    labels: { clean: L.leadClean, early: L.leadDull, moderate: L.leadDull, advanced: L.leadDull },
  },
}

const FILMS: Record<'paint' | 'zinc' | 'tin', { film: string; intactLabel: string; wornLabel: string; goneLabel: string }> = {
  paint: { film: '#6a4fa3', intactLabel: L.polymerIntact, wornLabel: L.polymerWorn, goneLabel: L.polymerFlaked },
  zinc: { film: '#93a8b5', intactLabel: L.zincCoatingIntact, wornLabel: L.zincCoatingWorn, goneLabel: L.zincCoatingGone },
  tin: { film: '#a7aeb3', intactLabel: L.tinCoatingIntact, wornLabel: L.tinCoatingWorn, goneLabel: L.tinCoatingWorn },
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (from: number, v: number) => clamp01((v - from) / Math.max(0.0001, 1 - from))

function seedFor(key: string): number {
  let h = 2166136261
  for (const ch of key) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function metalParams(metal: SurfaceMetal, coverage: number): SurfaceParams {
  const spec = REACTIONS[metal]
  const cov = clamp01(coverage)
  const stage = stageFor(cov)
  return {
    kind: 'metal',
    base: spec.base,
    patch: spec.patch,
    pit: spec.pit,
    substrate: spec.base,
    coverage: cov,
    patchScale: spec.patchScale,
    pitDensity: ramp(0.3, cov) * spec.pitMax,
    flake: spec.flakeFrom === null ? 0 : ramp(spec.flakeFrom, cov),
    roughness: lerp(spec.roughClean, spec.roughAltered, cov),
    patchRoughness: spec.roughAltered,
    metalness: lerp(spec.metalClean, spec.metalAltered, cov),
    film: null,
    filmCoverage: 0,
    transparent: false,
    opacity: 1,
    seed: seedFor(`metal:${metal}:${stage}`),
    label: spec.labels[stage],
    stage,
  }
}

function depositParams(input: Extract<SurfaceInput, { kind: 'deposit' }>): SurfaceParams {
  const on = REACTIONS[input.onMetal]
  const cov = clamp01(input.coverage)
  const stage = stageFor(cov)
  const dep = REACTIONS[input.depositMetal]
  const label =
    input.depositMetal === 'Cu' && input.onMetal === 'Fe'
      ? stage === 'clean' ? L.copperDepositClean : stage === 'early' ? L.copperDepositEarly : L.copperDepositAdvanced
      : dep.labels[stage]
  return {
    kind: 'deposit',
    base: on.base,
    // Deposited metal stays metal: the deposit's own clean tone, low roughness.
    patch: dep.base,
    pit: dep.pit,
    substrate: on.base,
    coverage: cov,
    patchScale: 0.13,
    pitDensity: 0,
    flake: 0,
    roughness: on.roughClean,
    patchRoughness: 0.35,
    metalness: 0.8,
    film: null,
    filmCoverage: 0,
    transparent: false,
    opacity: 1,
    seed: seedFor(`deposit:${input.depositMetal}-on-${input.onMetal}:${stage}`),
    label,
    stage,
  }
}

function coatedParams(input: Extract<SurfaceInput, { kind: 'coated' }>): SurfaceParams {
  const spec = FILMS[input.coating.kind]
  const cov = clamp01(input.coverage)
  const exposed = input.coating.scratch ? clamp01(input.coating.scratch.areaFraction) : 0
  const filmCoverage = 1 - exposed
  const stage: SurfaceStage = filmCoverage >= 0.99 ? 'clean' : filmCoverage >= 0.4 ? 'early' : 'advanced'
  const label = filmCoverage >= 0.99 ? spec.intactLabel : filmCoverage >= 0.4 ? spec.wornLabel : spec.goneLabel
  const isPaint = input.coating.kind === 'paint'
  return {
    kind: 'coated',
    base: spec.film,
    // Beneath a broken film the substrate corrodes in its own colours: iron oxide
    // under paint, white bloom then rust under zinc, dull grey under tin.
    patch: isPaint ? RUST.patch : input.coating.kind === 'zinc' ? '#d9e0e3' : '#767f85',
    pit: isPaint ? RUST.pit : input.coating.kind === 'zinc' ? RUST.patch : '#565e63',
    substrate: STEEL,
    coverage: cov,
    patchScale: 0.16,
    pitDensity: ramp(0.25, cov),
    flake: isPaint ? ramp(0.55, 1 - filmCoverage) : 0,
    roughness: isPaint ? 0.62 : 0.55,
    patchRoughness: 0.95,
    metalness: isPaint ? 0.05 : 0.55,
    film: spec.film,
    filmCoverage,
    transparent: false,
    opacity: 1,
    seed: seedFor(`coated:${input.coating.kind}:${stage}`),
    label,
    stage,
  }
}

/** The deterministic visual parameters for a named surface state. */
export function surfaceParams(input: SurfaceInput): SurfaceParams {
  switch (input.kind) {
    case 'metal':
      return metalParams(input.metal, input.coverage)
    case 'deposit':
      return depositParams(input)
    case 'coated':
      return coatedParams(input)
    case 'glass':
      return {
        kind: 'glass', base: '#dfeef2', patch: '#dfeef2', pit: '#dfeef2', substrate: '#dfeef2',
        coverage: 0, patchScale: 0, pitDensity: 0, flake: 0,
        roughness: 0.12, patchRoughness: 0.12, metalness: 0,
        film: null, filmCoverage: 0, transparent: true, opacity: 0.28,
        seed: seedFor('glass'), label: L.glass, stage: 'clean',
      }
    case 'electrolyte': {
      const fill = clamp01(input.fill)
      return {
        kind: 'electrolyte', base: '#e08a3c', patch: '#e08a3c', pit: '#e08a3c', substrate: '#e08a3c',
        coverage: fill, patchScale: 0, pitDensity: 0, flake: 0,
        roughness: 0.3, patchRoughness: 0.3, metalness: 0,
        film: null, filmCoverage: 0, transparent: true, opacity: 0.92,
        seed: seedFor('electrolyte'), label: L.electrolyte, stage: 'clean',
      }
    }
  }
}

export interface PatternBlobs {
  patches: { x: number; y: number; r: number }[]
  pits: { x: number; y: number; r: number }[]
  flakes: { x: number; y: number; r: number; rot: number }[]
  /** Film breaks showing the substrate (coated surfaces). */
  holes: { x: number; y: number; r: number }[]
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The seeded pattern for a surface: patch blobs, pits, flakes and film holes in
 * UV space (0..1). One generator feeds the 3D canvas masks and the flat SVG, so
 * both presentations show the same pattern for the same named state.
 */
export function patternBlobs(p: SurfaceParams): PatternBlobs {
  const rnd = mulberry32(p.seed)
  const patches: PatternBlobs['patches'] = []
  const patchCount = Math.round(p.coverage * 44)
  for (let i = 0; i < patchCount; i++) {
    patches.push({ x: rnd(), y: rnd(), r: p.patchScale * (0.45 + rnd() * 0.95) })
  }
  const pits: PatternBlobs['pits'] = []
  const pitCount = Math.round(p.pitDensity * 90)
  for (let i = 0; i < pitCount; i++) {
    pits.push({ x: rnd(), y: rnd(), r: 0.008 + rnd() * 0.014 })
  }
  const flakes: PatternBlobs['flakes'] = []
  const flakeCount = Math.round(p.flake * 36)
  for (let i = 0; i < flakeCount; i++) {
    flakes.push({ x: rnd(), y: rnd(), r: 0.02 + rnd() * 0.035, rot: rnd() * Math.PI })
  }
  const holes: PatternBlobs['holes'] = []
  if (p.film !== null) {
    const holeCount = Math.round((1 - p.filmCoverage) * 30)
    for (let i = 0; i < holeCount; i++) {
      holes.push({ x: rnd(), y: rnd(), r: 0.05 + rnd() * 0.1 })
    }
  }
  return { patches, pits, flakes, holes }
}
