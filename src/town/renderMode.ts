// How the town hub draws (V3.1 A05): the 3D model, its light mode, or the
// illustrated map. Pure TypeScript, no React or DOM; the caller gathers the
// device signals (src/app/town/deviceSignals.ts).
//
// WebGL alone is never proof the 3D town will run well. 3D is the default
// only on a capable desktop or laptop (fine pointer, enough memory and cores,
// a hardware graphics renderer, no data saver, not marked slow before), and
// a slow first measurement after it opens sends it back to the map. Portrait
// phones always get the illustrated map; landscape phones and tablets are
// offered 3D. A learner's own choice is remembered and wins wherever 3D is
// offered. The map is always a complete alternative.
import type { ViewportKind } from './viewport'

export type TownRender = '3d' | '2d'

export interface DeviceSignals {
  webgl: boolean
  /** True when WebGL runs on the CPU (SwiftShader, llvmpipe…); null when unknown. */
  softwareRenderer: boolean | null
  /** navigator.deviceMemory in GB, when the browser reports it. */
  deviceMemory: number | null
  /** navigator.hardwareConcurrency, when reported. */
  cores: number | null
  saveData: boolean
  coarsePointer: boolean
  viewport: ViewportKind
}

export interface RenderDecision {
  /** Whether the 3D button is offered at all. */
  offer3d: boolean
  /** What the hub draws now. */
  render: TownRender
  /** Draw 3D in its light mode (fewer plants, coarser ground, no shadows on software renderers). */
  lite: boolean
  /** True when 3D would be the device default (no learner choice involved). */
  capable: boolean
}

/** Game value: a median frame longer than this (ms) after warm-up counts as slow. */
export const SLOW_FRAME_MS = 45

/** Game value: at least this much memory (GB) and this many cores for full-detail 3D. */
const FULL_MEMORY_GB = 8
const FULL_CORES = 8
/** Game value: below this much memory (GB) or these cores, 3D is never the default. */
const MIN_MEMORY_GB = 4
const MIN_CORES = 4

export function decideRender(signals: DeviceSignals, preference: TownRender | null, markedSlow: boolean): RenderDecision {
  const offer3d = signals.webgl && signals.viewport !== 'phone-portrait'
  const memory = signals.deviceMemory ?? FULL_MEMORY_GB
  const cores = signals.cores ?? FULL_CORES
  const capable =
    offer3d &&
    signals.viewport === 'full' &&
    !signals.coarsePointer &&
    !signals.saveData &&
    signals.softwareRenderer !== true &&
    memory >= MIN_MEMORY_GB &&
    cores >= MIN_CORES &&
    !markedSlow
  const lite = signals.softwareRenderer === true || signals.coarsePointer || signals.viewport !== 'full' || memory < FULL_MEMORY_GB || cores < FULL_CORES || markedSlow
  let render: TownRender
  if (!offer3d) render = '2d'
  else if (preference !== null) render = preference
  else render = capable ? '3d' : '2d'
  return { offer3d, render, lite, capable }
}

/** The median of measured frame intervals (ms), ignoring the first `warmup` frames; null with fewer than `minKept` left. */
export function medianFrame(intervals: readonly number[], warmup = 10, minKept = 10): number | null {
  const kept = intervals.slice(warmup).filter((ms) => Number.isFinite(ms) && ms > 0)
  if (kept.length < minKept) return null
  const sorted = [...kept].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]!
}

/**
 * What to do after the first 3D measurement: keep it, or (when 3D was the
 * device's own default, not the learner's choice) fall back to the map.
 */
/** Game value: the longest the first measurement may take (ms); a device too slow to give enough frames in time is measured on what it gave. */
export const MEASURE_MAX_MS = 5000

/**
 * The median for a finished measurement: the usual warm-up when there were
 * plenty of frames; on a device so slow it ran out of time, skip only the
 * first two and use what is left (at least three frames).
 */
export function measuredMedian(intervals: readonly number[]): number | null {
  return intervals.length >= 20 ? medianFrame(intervals) : medianFrame(intervals, 2, 3)
}

export function afterMeasure(medianMs: number | null, chosenByLearner: boolean): 'keep' | 'fall-back' {
  if (medianMs === null || medianMs <= SLOW_FRAME_MS) return 'keep'
  return chosenByLearner ? 'keep' : 'fall-back'
}
