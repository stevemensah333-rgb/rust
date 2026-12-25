// Field Scan rust checker: inference off the main thread.
//
// Receives the verified package bytes once (transferred, already hashed by
// packStore.loadStoredPack on the main thread), starts ONNX Runtime Web from
// blob URLs (1 thread, WASM, no proxy), then answers one photo at a time with
// an outcome only: the raw score never leaves this worker. Photo bytes,
// decoded pixels and tensors are dropped after each check.

import { FIELD_SCAN_RUST_CHECKER } from './contract'
import { type FieldScanEngine, startEngine } from './ortEngine'
import { checkPhoto } from './pipeline'
import { decideOutcome, type CheckOutcome } from './policy'
import { chwToModelInput } from './preprocess'

export type CheckerRequest =
  | { type: 'init'; js: ArrayBuffer; glue: ArrayBuffer; wasm: ArrayBuffer; model: ArrayBuffer }
  /** A whole photo, decoded here. */
  | { type: 'check'; id: number; photo: ArrayBuffer }
  /** 160 x 160 planar bytes, for browsers whose workers cannot decode (no OffscreenCanvas). */
  | { type: 'check-chw'; id: number; chw: ArrayBuffer }

export type CheckerReply = { type: 'ready'; canDecode: boolean } | { type: 'init-failed' } | { type: 'result'; id: number; outcome: CheckOutcome }

interface WorkerScope {
  onmessage: ((e: MessageEvent<CheckerRequest>) => void) | null
  postMessage(msg: CheckerReply): void
}
const scope = self as unknown as WorkerScope

let engine: FieldScanEngine | null = null

async function handle(msg: CheckerRequest): Promise<void> {
  if (msg.type === 'init') {
    if (engine) return scope.postMessage({ type: 'ready', canDecode: canDecode() })
    try {
      engine = await startEngine({
        contract: FIELD_SCAN_RUST_CHECKER,
        js: new Uint8Array(msg.js),
        glue: new Uint8Array(msg.glue),
        wasm: new Uint8Array(msg.wasm),
        model: new Uint8Array(msg.model),
      })
      scope.postMessage({ type: 'ready', canDecode: canDecode() })
    } catch {
      scope.postMessage({ type: 'init-failed' })
    }
    return
  }
  if (!engine) return scope.postMessage({ type: 'result', id: msg.id, outcome: { kind: 'unsuitable', reason: 'runtime-failed' } })
  let outcome: CheckOutcome
  if (msg.type === 'check') {
    outcome = await checkPhoto(engine, new Uint8Array(msg.photo))
  } else {
    try {
      const run = await engine.run(chwToModelInput(new Uint8Array(msg.chw)))
      outcome = decideOutcome(run.values, engine.contract)
    } catch {
      outcome = { kind: 'unsuitable', reason: 'runtime-failed' }
    }
  }
  scope.postMessage({ type: 'result', id: msg.id, outcome })
}

function canDecode(): boolean {
  return typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function'
}

scope.onmessage = (e) => {
  void handle(e.data)
}
