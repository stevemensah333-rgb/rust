// Field Scan rust checker: download the optional package from this app's own
// origin, only after the learner taps Download. Never at startup, never in a
// lab, never by the service worker (vite.config.ts keeps fieldscan/ out of
// the precache), never from a CDN, never from file:// (the portable single
// file keeps manual Field Scan only).
//
// Every file is read with a size bound, then checked against the allowlisted
// size and SHA-256 before anything is kept. The verified bytes are handed to
// packStore.ts, which stores them all together or not at all.

import { FIELD_SCAN_RUST_CHECKER, type FieldScanAsset, type FieldScanModelContract, isAllowlisted, packAssets, packBytes, packFolder, validateModelManifest } from './contract'
import { verifyAsset } from './integrity'

export interface VerifiedPack {
  contract: FieldScanModelContract
  js: Uint8Array
  glue: Uint8Array
  wasm: Uint8Array
  model: Uint8Array
}

export type DownloadProblem = 'offline-file' | 'not-same-origin' | 'network' | 'interrupted' | 'verify-failed' | 'cancelled' | 'crypto-unavailable'

export type DownloadResult = { ok: true; files: Map<string, Uint8Array> } | { ok: false; reason: DownloadProblem }

type Read = { ok: true; bytes: Uint8Array } | { ok: false; reason: 'too-big' | 'interrupted' | 'cancelled' }

/** Reads a response body, stopping as soon as it passes the limit. Reports each chunk. */
export async function readBounded(res: Response, maxBytes: number, signal?: AbortSignal, onChunk?: (n: number) => void): Promise<Read> {
  if (!res.body) return { ok: false, reason: 'interrupted' }
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined)
        return { ok: false, reason: 'cancelled' }
      }
      let step: ReadableStreamReadResult<Uint8Array>
      try {
        step = await reader.read()
      } catch {
        return { ok: false, reason: signal?.aborted ? 'cancelled' : 'interrupted' }
      }
      if (step.done) break
      total += step.value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        return { ok: false, reason: 'too-big' }
      }
      parts.push(step.value)
      onChunk?.(step.value.byteLength)
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // A cancelled stream may already be released.
    }
  }
  const out = new Uint8Array(total)
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.byteLength
  }
  return { ok: true, bytes: out }
}

/** The pack folder must be on this page's own http(s) origin. */
export function resolvePackBase(base: string, pageHref: string): URL | null {
  let page: URL
  let url: URL
  try {
    page = new URL(pageHref)
    url = new URL(base.endsWith('/') ? base : `${base}/`, page)
  } catch {
    return null
  }
  if (page.protocol !== 'http:' && page.protocol !== 'https:') return null
  if (url.origin !== page.origin) return null
  if (url.username || url.password || url.search || url.hash) return null
  return url
}

/** Whether this page can download the checker at all (not the portable file). */
export function canDownloadHere(pageHref: string): boolean {
  try {
    const p = new URL(pageHref).protocol
    return p === 'http:' || p === 'https:'
  } catch {
    return false
  }
}

export interface DownloadOptions {
  pageHref: string
  fetchImpl?: typeof fetch
  signal?: AbortSignal
  /** Bytes received so far across all files, and the package total. */
  onProgress?: (received: number, total: number) => void
  contract?: FieldScanModelContract
}

export async function downloadPack(opts: DownloadOptions): Promise<DownloadResult> {
  const c = opts.contract ?? FIELD_SCAN_RUST_CHECKER
  if (!isAllowlisted(c)) return { ok: false, reason: 'verify-failed' }
  if (!canDownloadHere(opts.pageHref)) return { ok: false, reason: 'offline-file' }
  const root = resolvePackBase(packFolder(c), opts.pageHref)
  if (!root) return { ok: false, reason: 'not-same-origin' }
  const doFetch = opts.fetchImpl ?? fetch
  const total = packBytes(c)
  let received = 0
  opts.onProgress?.(0, total)

  const fetchOne = async (a: FieldScanAsset): Promise<Uint8Array | DownloadProblem> => {
    if (opts.signal?.aborted) return 'cancelled'
    let res: Response
    try {
      res = await doFetch(new URL(a.path, root).href, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: opts.signal })
    } catch {
      return opts.signal?.aborted ? 'cancelled' : 'network'
    }
    if (!res.ok) return 'network'
    const before = received
    const read = await readBounded(res, a.bytes, opts.signal, (n) => {
      received += n
      opts.onProgress?.(received, total)
    })
    if (!read.ok) {
      received = before
      return read.reason === 'too-big' ? 'verify-failed' : read.reason
    }
    if (read.bytes.byteLength < a.bytes) return 'interrupted'
    const check = await verifyAsset(read.bytes, a)
    if (!check.ok) return check.reason === 'crypto-unavailable' ? 'crypto-unavailable' : 'verify-failed'
    return read.bytes
  }

  const files = new Map<string, Uint8Array>()
  for (const a of packAssets(c)) {
    const got = await fetchOne(a)
    if (typeof got === 'string') return { ok: false, reason: got }
    if (c.manifest && a.path === c.manifest.path) {
      let raw: unknown
      try {
        raw = JSON.parse(new TextDecoder().decode(got))
      } catch {
        return { ok: false, reason: 'verify-failed' }
      }
      if (!validateModelManifest(raw, c).ok) return { ok: false, reason: 'verify-failed' }
    }
    files.set(a.path, got)
  }
  return { ok: true, files }
}
