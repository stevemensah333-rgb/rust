// Field Scan rust checker: the separate on-device store and the preview
// switch (owner decision, 25 Dec 2026).
//
// The verified package lives in its own IndexedDB database, never in the app
// database: it is not in .rustcoast backups, class packs or results files.
// The database name is the one the 23 Dec experimental demo used, so its
// remove action (and Clear local data) also clears any files left from that
// demo. Files are written all together or not at all, and they are hashed
// again each time the checker starts; a damaged package is marked damaged and
// never run.

import Dexie, { type Table } from 'dexie'
import { FIELD_SCAN_RUST_CHECKER, type FieldScanModelContract, packAssets, packBytes, runtimeAssets } from './contract'
import { verifyAsset } from './integrity'
import { type DownloadOptions, type DownloadProblem, type VerifiedPack, downloadPack } from './packLoader'

export const FIELD_SCAN_DB_NAME = 'rust-coast-fieldscan-demo'

interface PackFileRow {
  path: string
  sha256: string
  bytes: number
  data: ArrayBuffer
}

type MetaRow =
  | { key: 'preview'; at: number }
  /** Left by the 23 Dec demo; removed with everything else. */
  | { key: 'optIn'; at: number }
  | { key: 'install'; modelId: string; modelVersion: string; paths: string[]; at: number; damaged?: boolean }

export class FieldScanDb extends Dexie {
  files!: Table<PackFileRow, string>
  meta!: Table<MetaRow, string>
  constructor(name = FIELD_SCAN_DB_NAME) {
    super(name)
    this.version(1).stores({ files: 'path', meta: 'key' })
  }
}

let shared: FieldScanDb | null = null
export function fieldScanDb(): FieldScanDb {
  shared ??= new FieldScanDb()
  return shared
}

/** 'damaged' also covers files from another model (for example the old demo) and partial packages. */
export type CheckerInstall = 'none' | 'stored' | 'damaged'
export interface CheckerStatus {
  previewOn: boolean
  install: CheckerInstall
}

/** Cheap status for screens: reads keys and the install record, never the 13.5 MB of bytes. */
export async function readCheckerStatus(db: FieldScanDb = fieldScanDb(), c: FieldScanModelContract = FIELD_SCAN_RUST_CHECKER): Promise<CheckerStatus> {
  const [preview, install, keys] = await Promise.all([db.meta.get('preview'), db.meta.get('install'), db.files.toCollection().primaryKeys()])
  const want = packAssets(c).map((a) => a.path)
  let state: CheckerInstall = 'none'
  if (install && install.key === 'install') {
    const matches = install.modelId === c.id && install.modelVersion === c.version && install.damaged !== true
    state = matches && want.every((p) => keys.includes(p)) && keys.length === want.length ? 'stored' : 'damaged'
  } else if (keys.length > 0) state = 'damaged'
  return { previewOn: preview !== undefined, install: state }
}

export async function setCheckerPreview(on: boolean, db: FieldScanDb = fieldScanDb()): Promise<void> {
  if (on) await db.meta.put({ key: 'preview', at: Date.now() })
  else await db.meta.delete('preview')
}

export type StoreProblem = 'storage-full' | 'storage-failed'

function isQuotaError(e: unknown): boolean {
  const err = e as { name?: string; inner?: { name?: string } } | null
  return err?.inner?.name === 'QuotaExceededError' || err?.name === 'QuotaExceededError'
}

/** Writes a fully verified package in one transaction, replacing anything stored before. */
export async function storePack(
  files: ReadonlyMap<string, Uint8Array>,
  db: FieldScanDb = fieldScanDb(),
  c: FieldScanModelContract = FIELD_SCAN_RUST_CHECKER,
): Promise<{ ok: true } | { ok: false; reason: StoreProblem }> {
  const assets = packAssets(c)
  if (!assets.every((a) => files.get(a.path)?.byteLength === a.bytes)) return { ok: false, reason: 'storage-failed' }
  const rows: PackFileRow[] = assets.map((a) => {
    const view = files.get(a.path)!
    const data = view.byteOffset === 0 && view.byteLength === view.buffer.byteLength && view.buffer instanceof ArrayBuffer ? view.buffer : view.slice().buffer
    return { path: a.path, sha256: a.sha256, bytes: a.bytes, data }
  })
  try {
    await db.transaction('rw', db.files, db.meta, async () => {
      await db.files.clear()
      await db.files.bulkPut(rows)
      await db.meta.put({ key: 'install', modelId: c.id, modelVersion: c.version, paths: assets.map((a) => a.path), at: Date.now() })
    })
  } catch (e) {
    return { ok: false, reason: isQuotaError(e) ? 'storage-full' : 'storage-failed' }
  }
  return { ok: true }
}

export type InstallProblem = DownloadProblem | StoreProblem
export type InstallResult = { ok: true } | { ok: false; reason: InstallProblem }

export interface InstallOptions extends DownloadOptions {
  db?: FieldScanDb
  /** navigator.storage.estimate, injectable for tests. */
  estimate?: () => Promise<{ quota?: number; usage?: number }>
}

/** Download, verify, store. Refuses early when the browser says there is clearly not enough room. */
export async function installChecker(opts: InstallOptions): Promise<InstallResult> {
  const c = opts.contract ?? FIELD_SCAN_RUST_CHECKER
  const estimate = opts.estimate ?? (typeof navigator !== 'undefined' && navigator.storage?.estimate ? () => navigator.storage.estimate() : undefined)
  if (estimate) {
    try {
      const { quota, usage } = await estimate()
      if (typeof quota === 'number' && typeof usage === 'number' && Number.isFinite(quota) && quota - usage < packBytes(c)) return { ok: false, reason: 'storage-full' }
    } catch {
      // No estimate: try anyway; a real quota error is still caught below.
    }
  }
  const got = await downloadPack({ ...opts, contract: c })
  if (!got.ok) return got
  if (opts.signal?.aborted) return { ok: false, reason: 'cancelled' }
  return storePack(got.files, opts.db, c)
}

export type StoredPack = { ok: true; pack: VerifiedPack } | { ok: false; reason: 'not-installed' | 'damaged' | 'crypto-unavailable' | 'storage-failed' }

async function markDamaged(db: FieldScanDb): Promise<void> {
  try {
    const row = await db.meta.get('install')
    if (row && row.key === 'install') await db.meta.put({ ...row, damaged: true })
  } catch {
    // Status falls back to the key check.
  }
}

/** Reads the stored package and hashes every file again. A damaged or partial package is marked and refused. */
export async function loadStoredPack(db: FieldScanDb = fieldScanDb(), c: FieldScanModelContract = FIELD_SCAN_RUST_CHECKER): Promise<StoredPack> {
  let rows: (PackFileRow | undefined)[]
  try {
    const status = await readCheckerStatus(db, c)
    if (status.install !== 'stored') return { ok: false, reason: status.install === 'none' ? 'not-installed' : 'damaged' }
    rows = await db.files.bulkGet(packAssets(c).map((a) => a.path))
  } catch {
    return { ok: false, reason: 'storage-failed' }
  }
  const byPath = new Map<string, Uint8Array>()
  for (const [i, asset] of packAssets(c).entries()) {
    const row = rows[i]
    if (!row || !(row.data instanceof ArrayBuffer)) {
      await markDamaged(db)
      return { ok: false, reason: 'damaged' }
    }
    const view = new Uint8Array(row.data)
    const check = await verifyAsset(view, asset)
    if (!check.ok) {
      if (check.reason === 'crypto-unavailable') return { ok: false, reason: 'crypto-unavailable' }
      await markDamaged(db)
      return { ok: false, reason: 'damaged' }
    }
    byPath.set(asset.path, view)
  }
  const [js, glue, wasm, model] = runtimeAssets(c).map((a) => byPath.get(a.path)!) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array]
  return { ok: true, pack: { contract: c, js, glue, wasm, model } }
}

/** Deletes the package. The preview choice is kept unless `everything` is set. */
export async function removeCheckerPack(db: FieldScanDb = fieldScanDb(), everything = false): Promise<void> {
  await db.transaction('rw', db.files, db.meta, async () => {
    await db.files.clear()
    await db.meta.delete('install')
    if (everything) {
      await db.meta.delete('preview')
      await db.meta.delete('optIn')
    }
  })
}
