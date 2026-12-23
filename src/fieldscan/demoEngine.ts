// Experimental Field Scan demo engine. Loaded only with a dynamic import when
// the learner presses "Ask for a suggestion", never at startup: the runtime
// comes from the verified local pack (blob URLs), not from the app bundle.

import { FIELD_SCAN_V1_FP16 } from './contract'
import { type FieldScanEngine, startEngine } from './ortEngine'
import { loadStoredPack, readDemoStatus } from './packStore'
import { suggestForImageDemo } from './pipeline'
import { type MetalAnswer, type Suggestion, V1_DEMO_POLICY } from './policy'

export type DemoEngineStart = { ok: true; engine: FieldScanEngine } | { ok: false; reason: 'not-opted-in' | 'not-installed' | 'damaged' | 'runtime-failed' | 'crypto-unavailable' | 'storage-failed' }

export async function startDemoEngine(): Promise<DemoEngineStart> {
  const status = await readDemoStatus().catch(() => null)
  if (!status) return { ok: false, reason: 'storage-failed' }
  if (!status.optedIn) return { ok: false, reason: 'not-opted-in' }
  const stored = await loadStoredPack(undefined, FIELD_SCAN_V1_FP16)
  if (!stored.ok) return { ok: false, reason: stored.reason }
  try {
    return { ok: true, engine: await startEngine(stored.pack) }
  } catch {
    return { ok: false, reason: 'runtime-failed' }
  }
}

/** One suggestion for an in-memory photo. The photo bytes are dropped after preprocessing. */
export function demoSuggest(engine: FieldScanEngine, photo: Uint8Array, metal: MetalAnswer, signal?: AbortSignal): Promise<Suggestion> {
  return suggestForImageDemo(photo, metal, engine, V1_DEMO_POLICY, { optedIn: true, packVerified: true }, signal)
}
