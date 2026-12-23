// SHA-256 and size checks for optional Field Scan pack files.
// A matching hash shows the bytes are the allowlisted ones; it does not make
// an unknown file trustworthy, which is why only allowlisted hashes are used.

import type { FieldScanAsset } from './contract'

export async function sha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new Error('crypto-unavailable')
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  // Copy into a plain ArrayBuffer so SharedArrayBuffer-backed views are refused cleanly.
  const copy = new Uint8Array(view.byteLength)
  copy.set(view)
  const digest = await subtle.digest('SHA-256', copy.buffer)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export type AssetCheck = { ok: true } | { ok: false; reason: 'size-mismatch' | 'hash-mismatch' | 'crypto-unavailable' }

export async function verifyAsset(bytes: Uint8Array, expected: FieldScanAsset): Promise<AssetCheck> {
  if (bytes.byteLength !== expected.bytes) return { ok: false, reason: 'size-mismatch' }
  let hex: string
  try {
    hex = await sha256Hex(bytes)
  } catch {
    return { ok: false, reason: 'crypto-unavailable' }
  }
  return hex === expected.sha256 ? { ok: true } : { ok: false, reason: 'hash-mismatch' }
}
