// Optional Field Scan pack: fetch from the app's own origin, verify, hand over
// bytes. Never called at startup and refused while the release gates are
// closed. No CDN, no redirects, no other origins, no file:// (the portable
// single file keeps manual Field Scan only). Caching for offline use is a
// later, separately reviewed step (install / remove / status).

import { ALLOWLISTED_MODELS, FIELD_SCAN_RELEASE_GATES, type FieldScanAsset, type FieldScanModelContract, type FieldScanReleaseGates, inferenceReleased, validatePackManifest } from './contract'
import { verifyAsset } from './integrity'

export interface VerifiedPack {
  contract: FieldScanModelContract
  js: Uint8Array
  glue: Uint8Array
  wasm: Uint8Array
  model: Uint8Array
}

export type PackLoad = { ok: true; pack: VerifiedPack } | { ok: false; reason: string }

const MAX_MANIFEST_BYTES = 16 * 1024

/** Reads a response body, stopping as soon as it passes the limit. */
export async function readBounded(res: Response, maxBytes: number, signal?: AbortSignal): Promise<Uint8Array | null> {
  if (!res.body) return null
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      if (signal?.aborted) {
        await reader.cancel()
        return null
      }
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        return null
      }
      parts.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const out = new Uint8Array(total)
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.byteLength
  }
  return out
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

export interface LoadPackOptions {
  pageHref: string
  fetchImpl?: typeof fetch
  signal?: AbortSignal
  gates?: FieldScanReleaseGates
  allowlist?: readonly FieldScanModelContract[]
}

export async function loadVerifiedPack(base: string, opts: LoadPackOptions): Promise<PackLoad> {
  if (!inferenceReleased(opts.gates ?? FIELD_SCAN_RELEASE_GATES)) return { ok: false, reason: 'not-released' }
  const root = resolvePackBase(base, opts.pageHref)
  if (!root) return { ok: false, reason: 'not-same-origin' }
  const doFetch = opts.fetchImpl ?? fetch
  const get = async (path: string, max: number): Promise<Uint8Array | null> => {
    let res: Response
    try {
      res = await doFetch(new URL(path, root).href, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: opts.signal })
    } catch {
      return null
    }
    if (!res.ok) return null
    return readBounded(res, max, opts.signal)
  }

  const manifestBytes = await get('manifest.json', MAX_MANIFEST_BYTES)
  if (!manifestBytes) return { ok: false, reason: 'manifest-unavailable' }
  let raw: unknown
  try {
    raw = JSON.parse(new TextDecoder().decode(manifestBytes))
  } catch {
    return { ok: false, reason: 'manifest-not-json' }
  }
  const checked = validatePackManifest(raw, opts.allowlist ?? ALLOWLISTED_MODELS)
  if (!checked.ok) return { ok: false, reason: `manifest-${checked.reason}` }
  const c = checked.contract

  const fetchOne = async (a: FieldScanAsset): Promise<Uint8Array | string> => {
    const bytes = await get(a.path, a.bytes)
    if (!bytes) return `missing-${a.path}`
    const v = await verifyAsset(bytes, a)
    return v.ok ? bytes : `${v.reason}-${a.path}`
  }
  const js = await fetchOne(c.runtime.files.js)
  if (typeof js === 'string') return { ok: false, reason: js }
  const glue = await fetchOne(c.runtime.files.glue)
  if (typeof glue === 'string') return { ok: false, reason: glue }
  const wasm = await fetchOne(c.runtime.files.wasm)
  if (typeof wasm === 'string') return { ok: false, reason: wasm }
  const model = await fetchOne(c.model)
  if (typeof model === 'string') return { ok: false, reason: model }
  return { ok: true, pack: { contract: c, js, glue, wasm, model } }
}
