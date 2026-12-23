// ONNX Runtime Web adapter for a verified Field Scan pack.
//
// The runtime is not an app dependency: its JS comes from the verified pack
// bytes (blob URL), its WASM is handed over as verified bytes, one thread, no
// proxy worker, WASM backend only. This module is never imported by the app
// shell; it is loaded on demand, after the release gates and consent.

import type { FieldScanModelContract } from './contract'
import type { VerifiedPack } from './packLoader'
import type { ModelRun } from './policy'

/** The small part of onnxruntime-web this adapter uses. */
export interface OrtTensorLike {
  readonly data: unknown
  readonly dims: readonly number[]
  dispose?(): void
}
export interface OrtSessionLike {
  readonly inputNames: readonly string[]
  readonly outputNames: readonly string[]
  run(feeds: Record<string, OrtTensorLike>): Promise<Record<string, OrtTensorLike>>
  release(): Promise<void>
}
export interface OrtLike {
  env: { wasm: { numThreads?: number; proxy?: boolean; wasmPaths?: unknown; wasmBinary?: unknown } }
  Tensor: new (type: 'float32', data: Float32Array, dims: readonly number[]) => OrtTensorLike
  InferenceSession: { create(model: Uint8Array, options?: Record<string, unknown>): Promise<OrtSessionLike> }
}

export interface FieldScanEngine {
  readonly contract: FieldScanModelContract
  run(input: Float32Array, signal?: AbortSignal): Promise<ModelRun>
  dispose(): Promise<void>
}

function blobUrl(bytes: Uint8Array, type: string): string {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return URL.createObjectURL(new Blob([copy.buffer], { type }))
}

/** Imports the verified runtime JS from its bytes. Browser only. */
export async function importVerifiedRuntime(js: Uint8Array): Promise<OrtLike> {
  const url = blobUrl(js, 'text/javascript')
  try {
    return (await import(/* @vite-ignore */ url)) as OrtLike
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * In a browser pass blob URLs made from the verified glue and WASM bytes.
 * (ONNX Runtime 1.22 resolves the WASM path against the glue module's URL
 * even when given wasmBinary, which fails for a blob: glue, so the WASM goes
 * in as a verified blob URL too.) Without URLs the verified bytes are used.
 */
export async function createOrtEngine(ort: OrtLike, pack: VerifiedPack, urls?: { glue: string; wasm: string }): Promise<FieldScanEngine> {
  const c = pack.contract
  ort.env.wasm.numThreads = c.runtime.threads
  ort.env.wasm.proxy = false
  if (urls) ort.env.wasm.wasmPaths = { mjs: urls.glue, wasm: urls.wasm }
  else ort.env.wasm.wasmBinary = pack.wasm
  const session = await ort.InferenceSession.create(pack.model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  if (!session.inputNames.includes(c.input.name) || !session.outputNames.includes(c.output.name)) {
    await session.release()
    throw new Error('model-io-mismatch')
  }
  const [, ch, h, w] = c.input.shape
  const length = ch * h * w
  let disposed = false
  return {
    contract: c,
    async run(input, signal) {
      if (disposed) throw new Error('engine-disposed')
      if (input.length !== length) throw new Error('bad-input-length')
      if (signal?.aborted) throw new Error('aborted')
      const tensor = new ort.Tensor('float32', input, c.input.shape)
      let out: Record<string, OrtTensorLike> | null = null
      try {
        out = await session.run({ [c.input.name]: tensor })
        const t = out[c.output.name]
        const data = t?.data
        const values = data instanceof Float32Array || data instanceof Float64Array ? Array.from(data) : []
        return { modelId: c.id, modelVersion: c.version, modelSha256: c.model.sha256, outputName: c.output.name, values }
      } finally {
        tensor.dispose?.()
        if (out) for (const v of Object.values(out)) v.dispose?.()
      }
    },
    async dispose() {
      if (disposed) return
      disposed = true
      await session.release()
    },
  }
}

/** Verified pack -> ready engine. Browser only. The temporary blob URLs are freed once the session exists. */
export async function startEngine(pack: VerifiedPack): Promise<FieldScanEngine> {
  const urls = { glue: blobUrl(pack.glue, 'text/javascript'), wasm: blobUrl(pack.wasm, 'application/wasm') }
  try {
    const ort = await importVerifiedRuntime(pack.js)
    return await createOrtEngine(ort, pack, urls)
  } finally {
    URL.revokeObjectURL(urls.glue)
    URL.revokeObjectURL(urls.wasm)
  }
}
