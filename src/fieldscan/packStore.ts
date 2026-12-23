// Experimental Field Scan demo: the locally imported pack (owner decision,
// 23 Dec 2026). The person on this device picks the pack files themselves;
// nothing is downloaded. Every file must match an allowlisted size and
// SHA-256 before anything is stored, the files are written all together or
// not at all, and they are hashed again each time the engine starts, so a
// damaged pack is refused rather than run.
//
// The pack lives in its own IndexedDB database, never in the app database:
// it is not in .rustcoast backups, class packs or results files. Removing it
// (or clearing local data) deletes it. The demo is not a release: the release
// gates in contract.ts stay false.

import Dexie, { type Table } from 'dexie'
import { FIELD_SCAN_V1_FP16, type FieldScanAsset, type FieldScanModelContract, packAssets, validatePackManifest } from './contract'
import { sha256Hex, verifyAsset } from './integrity'
import type { VerifiedPack } from './packLoader'

export const DEMO_DB_NAME = 'rust-coast-fieldscan-demo'

interface PackFileRow {
  path: string
  sha256: string
  bytes: number
  data: ArrayBuffer
}

type MetaRow =
  | { key: 'optIn'; at: number }
  | { key: 'install'; modelId: string; modelVersion: string; paths: string[]; at: number }

export class FieldScanDemoDb extends Dexie {
  files!: Table<PackFileRow, string>
  meta!: Table<MetaRow, string>
  constructor(name = DEMO_DB_NAME) {
    super(name)
    this.version(1).stores({ files: 'path', meta: 'key' })
  }
}

let shared: FieldScanDemoDb | null = null
export function demoDb(): FieldScanDemoDb {
  shared ??= new FieldScanDemoDb()
  return shared
}

export type DemoInstall = 'none' | 'stored' | 'incomplete'
export interface DemoStatus {
  optedIn: boolean
  install: DemoInstall
}

/** Cheap status for screens: reads keys and the install record, never the 13 MB of bytes. */
export async function readDemoStatus(db: FieldScanDemoDb = demoDb(), contract: FieldScanModelContract = FIELD_SCAN_V1_FP16): Promise<DemoStatus> {
  const [opt, install, keys] = await Promise.all([db.meta.get('optIn'), db.meta.get('install'), db.files.toCollection().primaryKeys()])
  const want = packAssets(contract).map((a) => a.path)
  let state: DemoInstall = 'none'
  if (install && install.key === 'install') {
    const matches = install.modelId === contract.id && install.modelVersion === contract.version
    state = matches && want.every((p) => keys.includes(p)) ? 'stored' : 'incomplete'
  } else if (keys.length > 0) state = 'incomplete'
  return { optedIn: opt !== undefined, install: state }
}

export async function setDemoOptIn(on: boolean, db: FieldScanDemoDb = demoDb()): Promise<void> {
  if (on) await db.meta.put({ key: 'optIn', at: Date.now() })
  else await db.meta.delete('optIn')
}

/** What a picked file must offer (a browser File does). */
export interface PickedFile {
  readonly name: string
  readonly size: number
  arrayBuffer(): Promise<ArrayBuffer>
}

export type ImportProblem =
  | { reason: 'no-files' }
  | { reason: 'too-many-files' }
  | { reason: 'unknown-file'; name: string }
  | { reason: 'manifest-invalid' }
  | { reason: 'missing-files'; paths: string[] }
  | { reason: 'crypto-unavailable' }
  | { reason: 'storage-full' }
  | { reason: 'storage-failed' }

export type ImportResult = { ok: true; bytes: number } | ({ ok: false } & ImportProblem)

/** The pack has four files; a manifest.json may come with them. Anything more is a wrong pick. */
export const MAX_PICKED_FILES = 6
const MAX_MANIFEST_BYTES = 16 * 1024

/**
 * Checks every picked file against the allowlist (by size first, so nothing
 * large is read unless it could be a pack file), then stores the whole pack
 * in one transaction. On any problem nothing is stored and an existing pack
 * is left as it was. File names are not trusted: a file is identified by its
 * bytes.
 */
export async function importPackFiles(
  picked: readonly PickedFile[],
  db: FieldScanDemoDb = demoDb(),
  contract: FieldScanModelContract = FIELD_SCAN_V1_FP16,
): Promise<ImportResult> {
  if (picked.length === 0) return { ok: false, reason: 'no-files' }
  if (picked.length > MAX_PICKED_FILES) return { ok: false, reason: 'too-many-files' }
  const assets = packAssets(contract)
  const found = new Map<string, { asset: FieldScanAsset; data: ArrayBuffer }>()
  for (const file of picked) {
    if (file.name === 'manifest.json' && file.size <= MAX_MANIFEST_BYTES) {
      let raw: unknown
      try {
        raw = JSON.parse(new TextDecoder().decode(await file.arrayBuffer()))
      } catch {
        return { ok: false, reason: 'manifest-invalid' }
      }
      const check = validatePackManifest(raw, [contract])
      if (!check.ok) return { ok: false, reason: 'manifest-invalid' }
      continue
    }
    const sameSize = assets.filter((a) => a.bytes === file.size)
    if (sameSize.length === 0) return { ok: false, reason: 'unknown-file', name: file.name }
    const data = await file.arrayBuffer()
    let hex: string
    try {
      hex = await sha256Hex(data)
    } catch {
      return { ok: false, reason: 'crypto-unavailable' }
    }
    const asset = sameSize.find((a) => a.sha256 === hex)
    if (!asset) return { ok: false, reason: 'unknown-file', name: file.name }
    found.set(asset.path, { asset, data })
  }
  const missing = assets.filter((a) => !found.has(a.path)).map((a) => a.path)
  if (missing.length > 0) return { ok: false, reason: 'missing-files', paths: missing }

  try {
    await db.transaction('rw', db.files, db.meta, async () => {
      await db.files.clear()
      await db.files.bulkPut(assets.map((a) => ({ path: a.path, sha256: a.sha256, bytes: a.bytes, data: found.get(a.path)!.data })))
      await db.meta.put({ key: 'install', modelId: contract.id, modelVersion: contract.version, paths: assets.map((a) => a.path), at: Date.now() })
    })
  } catch (e) {
    const name = (e as { name?: string; inner?: { name?: string } } | null)?.inner?.name ?? (e as { name?: string } | null)?.name
    return { ok: false, reason: name === 'QuotaExceededError' ? 'storage-full' : 'storage-failed' }
  }
  return { ok: true, bytes: assets.reduce((n, a) => n + a.bytes, 0) }
}

export type StoredPack = { ok: true; pack: VerifiedPack } | { ok: false; reason: 'not-installed' | 'damaged' | 'crypto-unavailable' | 'storage-failed' }

/** Reads the stored pack and hashes every file again. Damaged or partial packs are refused. */
export async function loadStoredPack(db: FieldScanDemoDb = demoDb(), contract: FieldScanModelContract = FIELD_SCAN_V1_FP16): Promise<StoredPack> {
  let rows: (PackFileRow | undefined)[]
  try {
    const status = await readDemoStatus(db, contract)
    if (status.install !== 'stored') return { ok: false, reason: status.install === 'none' ? 'not-installed' : 'damaged' }
    rows = await db.files.bulkGet(packAssets(contract).map((a) => a.path))
  } catch {
    return { ok: false, reason: 'storage-failed' }
  }
  const bytes: Uint8Array[] = []
  for (const [i, asset] of packAssets(contract).entries()) {
    const row = rows[i]
    if (!row || !(row.data instanceof ArrayBuffer)) return { ok: false, reason: 'damaged' }
    const view = new Uint8Array(row.data)
    const check = await verifyAsset(view, asset)
    if (!check.ok) return { ok: false, reason: check.reason === 'crypto-unavailable' ? 'crypto-unavailable' : 'damaged' }
    bytes.push(view)
  }
  const [js, glue, wasm, model] = bytes as [Uint8Array, Uint8Array, Uint8Array, Uint8Array]
  return { ok: true, pack: { contract, js, glue, wasm, model } }
}

/** Deletes the pack files. The opt-in choice is kept unless `everything` is set. */
export async function removeDemoPack(db: FieldScanDemoDb = demoDb(), everything = false): Promise<void> {
  await db.transaction('rw', db.files, db.meta, async () => {
    await db.files.clear()
    await db.meta.delete('install')
    if (everything) await db.meta.delete('optIn')
  })
}
