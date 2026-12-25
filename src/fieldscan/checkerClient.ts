// Field Scan rust checker: main-thread side. Loaded with a dynamic import
// when the learner presses "Check this photo", never at startup.
//
// Reads the stored package, hashes every file again (a damaged package is
// marked and refused), then hands the verified bytes to the checker worker.
// Each photo's bytes are transferred to the worker and not kept here.

import CheckerWorker from './checker.worker.ts?worker&inline'
import type { CheckerReply, CheckerRequest } from './checker.worker'
import { loadStoredPack } from './packStore'
import { imageBytesToChw, unsuitableReason } from './pipeline'
import type { CheckOutcome } from './policy'

export interface CheckerSession {
  check(photo: Blob): Promise<CheckOutcome>
  dispose(): void
}

export type CheckerStart = { ok: true; session: CheckerSession } | { ok: false; reason: 'not-installed' | 'damaged' | 'crypto-unavailable' | 'storage-failed' | 'runtime-failed' }

/** How long the runtime may take to start before we give up (ms). A responsiveness bound, not a science value. */
const START_TIMEOUT_MS = 60_000

export async function startChecker(): Promise<CheckerStart> {
  const stored = await loadStoredPack()
  if (!stored.ok) return stored
  let worker: Worker
  try {
    worker = new CheckerWorker()
  } catch {
    return { ok: false, reason: 'runtime-failed' }
  }
  const pending = new Map<number, (o: CheckOutcome) => void>()
  let seq = 0
  let dead = false
  let canDecode = true

  const failAll = () => {
    dead = true
    for (const resolve of pending.values()) resolve({ kind: 'unsuitable', reason: 'runtime-failed' })
    pending.clear()
  }

  const ready = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), START_TIMEOUT_MS)
    worker.onmessage = (e: MessageEvent<CheckerReply>) => {
      const msg = e.data
      if (msg.type === 'ready') {
        clearTimeout(timer)
        canDecode = msg.canDecode
        resolve(true)
      } else if (msg.type === 'init-failed') {
        clearTimeout(timer)
        resolve(false)
      } else if (msg.type === 'result') {
        pending.get(msg.id)?.(msg.outcome)
        pending.delete(msg.id)
      }
    }
    worker.onerror = () => {
      clearTimeout(timer)
      failAll()
      resolve(false)
    }
  })

  const { js, glue, wasm, model } = stored.pack
  const init: CheckerRequest = { type: 'init', js: js.buffer as ArrayBuffer, glue: glue.buffer as ArrayBuffer, wasm: wasm.buffer as ArrayBuffer, model: model.buffer as ArrayBuffer }
  worker.postMessage(init, [init.js, init.glue, init.wasm, init.model])

  if (!(await ready)) {
    worker.terminate()
    return { ok: false, reason: 'runtime-failed' }
  }

  const send = (msg: CheckerRequest, transfer: Transferable[]): Promise<CheckOutcome> =>
    new Promise((resolve) => {
      if (dead) return resolve({ kind: 'unsuitable', reason: 'runtime-failed' })
      pending.set(msg.type === 'init' ? -1 : msg.id, resolve)
      worker.postMessage(msg, transfer)
    })

  return {
    ok: true,
    session: {
      async check(photo) {
        const id = ++seq
        let bytes: ArrayBuffer
        try {
          bytes = await photo.arrayBuffer()
        } catch {
          return { kind: 'unsuitable', reason: 'decode-failed' }
        }
        if (canDecode) return send({ type: 'check', id, photo: bytes }, [bytes])
        // Older browsers: decode here, then send only the small model input.
        const input = await imageBytesToChw(new Uint8Array(bytes)).catch(() => ({ ok: false as const, reason: 'decode-failed' }))
        if (!input.ok) return { kind: 'unsuitable', reason: unsuitableReason(input.reason) }
        const chw = input.chw.buffer as ArrayBuffer
        return send({ type: 'check-chw', id, chw }, [chw])
      },
      dispose() {
        failAll()
        worker.terminate()
      },
    },
  }
}
