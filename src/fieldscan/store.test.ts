// Field Scan rust checker: install, the separate store, the preview switch
// and privacy (owner decisions, 25 Dec 2026). Injected fetch and storage; the
// fetch serves the real committed bytes, so hashes are the real ones.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db as appDb } from '../data/db'
import { exportBackup } from '../data/backup'
import { ensureExploreProfile } from '../data/records'
import { saveFieldObservation } from '../data/fieldObservations'
import { FIELD_SCAN_RUST_CHECKER, packAssets, packBytes, packFolder } from './contract'
import type { FieldScanEngine } from './ortEngine'
import { FieldScanDb, installChecker, loadStoredPack, readCheckerStatus, removeCheckerPack, setCheckerPreview, storePack } from './packStore'
import { checkPhoto } from './pipeline'

const PACK_DIR = join('public', packFolder(FIELD_SCAN_RUST_CHECKER))
const real = new Map(packAssets(FIELD_SCAN_RUST_CHECKER).map((a) => [a.path, new Uint8Array(readFileSync(join(PACK_DIR, a.path)))]))
const PAGE = 'https://app.test/'

function fakeFetch(over: Record<string, Uint8Array> = {}) {
  let calls = 0
  const impl = (async (url: string, init?: RequestInit) => {
    calls++
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    const path = new URL(url).pathname.replace(/^.*refit-robust-dev-20261225\//, '')
    const body = over[path] ?? real.get(path)
    return body ? new Response(body.slice()) : new Response('no', { status: 404 })
  }) as unknown as typeof fetch
  return { impl, calls: () => calls }
}
const roomy = async () => ({ quota: 1e10, usage: 0 })

let n = 0
let db: FieldScanDb
beforeEach(() => {
  db = new FieldScanDb(`fieldscan-test-${++n}`)
})
afterEach(async () => {
  await db.delete()
})

describe('preview switch and status', () => {
  it('starts off with nothing stored; the switch is remembered on this device', async () => {
    expect(await readCheckerStatus(db)).toEqual({ previewOn: false, install: 'none' })
    await setCheckerPreview(true, db)
    expect(await readCheckerStatus(db)).toEqual({ previewOn: true, install: 'none' })
    await setCheckerPreview(false, db)
    expect((await readCheckerStatus(db)).previewOn).toBe(false)
  })
})

describe('install (download, verify, store)', () => {
  it('stores all eight verified files in one go, reports progress, and loads them back verified', async () => {
    const seen: number[] = []
    const r = await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy, onProgress: (got) => seen.push(got) })
    expect(r).toEqual({ ok: true })
    expect(seen.at(-1)).toBe(13_515_765)
    expect(await readCheckerStatus(db)).toEqual({ previewOn: false, install: 'stored' })
    expect(await db.files.count()).toBe(8)
    const loaded = await loadStoredPack(db)
    expect(loaded.ok).toBe(true)
    if (loaded.ok) {
      expect(loaded.pack.model.byteLength).toBe(1_905_880)
      expect(loaded.pack.contract).toBe(FIELD_SCAN_RUST_CHECKER)
    }
  })

  it('cancel keeps nothing and leaves an earlier good install alone', async () => {
    const ctrl = new AbortController()
    const r = await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy, signal: ctrl.signal, onProgress: (got) => got > 0 && ctrl.abort() })
    expect(r).toEqual({ ok: false, reason: 'cancelled' })
    expect(await db.files.count()).toBe(0)
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    const bad = real.get('model.onnx')!.slice()
    bad[5] = (bad[5]! + 1) % 256
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch({ 'model.onnx': bad }).impl, db, estimate: roomy })).toEqual({ ok: false, reason: 'verify-failed' })
    expect((await loadStoredPack(db)).ok).toBe(true)
  })

  it('wrong size or a bad hash is refused and nothing is stored', async () => {
    const short = real.get('ort-wasm-simd-threaded.wasm')!.slice(0, 100)
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch({ 'ort-wasm-simd-threaded.wasm': short }).impl, db, estimate: roomy })).toEqual({ ok: false, reason: 'interrupted' })
    const swapped = real.get('ort.js')!.slice()
    swapped[0] = 0x20
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch({ 'ort.js': swapped }).impl, db, estimate: roomy })).toEqual({ ok: false, reason: 'verify-failed' })
    expect(await db.files.count()).toBe(0)
    expect((await readCheckerStatus(db)).install).toBe('none')
  })

  it('not enough room: refused before downloading when the browser says so, and on a quota error while saving', async () => {
    const f = fakeFetch()
    const full = async () => ({ quota: 20_000_000, usage: 19_000_000 })
    expect(await installChecker({ pageHref: PAGE, fetchImpl: f.impl, db, estimate: full })).toEqual({ ok: false, reason: 'storage-full' })
    expect(f.calls()).toBe(0)
    const quotaDb = new FieldScanDb(`fieldscan-quota-${n}`)
    quotaDb.transaction = (async () => {
      throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' })
    }) as unknown as FieldScanDb['transaction']
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db: quotaDb, estimate: async () => ({}) })).toEqual({ ok: false, reason: 'storage-full' })
    const failDb = new FieldScanDb(`fieldscan-fail-${n}`)
    failDb.transaction = (async () => {
      throw new Error('disk error')
    }) as unknown as FieldScanDb['transaction']
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db: failDb, estimate: async () => ({}) })).toEqual({ ok: false, reason: 'storage-failed' })
    await quotaDb.delete()
    await failDb.delete()
  })

  it('storePack refuses an incomplete file set', async () => {
    const files = new Map(real)
    files.delete('model.onnx')
    expect(await storePack(files, db)).toEqual({ ok: false, reason: 'storage-failed' })
    expect(await db.files.count()).toBe(0)
  })
})

describe('stored package is re-verified on every load', () => {
  it('a corrupted stored file is marked damaged and never run; re-download repairs it', async () => {
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    const row = await db.files.get('model.onnx')
    const bytes = new Uint8Array(row!.data.slice(0))
    bytes[1000] = (bytes[1000]! + 1) % 256
    await db.files.update('model.onnx', { data: bytes.buffer })
    expect(await loadStoredPack(db)).toEqual({ ok: false, reason: 'damaged' })
    expect((await readCheckerStatus(db)).install).toBe('damaged')
    expect(await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })).toEqual({ ok: true })
    expect((await readCheckerStatus(db)).install).toBe('stored')
  })

  it('a missing file, or files left by the old v1 demo, count as damaged', async () => {
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    await db.files.delete('ort.js')
    expect((await readCheckerStatus(db)).install).toBe('damaged')
    expect(await loadStoredPack(db)).toEqual({ ok: false, reason: 'damaged' })
    await removeCheckerPack(db)
    await db.files.put({ path: 'fieldscan_v1_weight_fp16.onnx', sha256: '8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19', bytes: 3, data: new Uint8Array([1, 2, 3]).buffer })
    await db.meta.put({ key: 'install', modelId: 'fieldscan-v1-fp16', modelVersion: '1.0.0-experimental', paths: ['fieldscan_v1_weight_fp16.onnx'], at: 1 })
    expect((await readCheckerStatus(db)).install).toBe('damaged')
    expect(await loadStoredPack(db)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('remove deletes the files; "everything" also turns the preview off (and clears the old demo opt-in)', async () => {
    await setCheckerPreview(true, db)
    await db.meta.put({ key: 'optIn', at: 1 })
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    await removeCheckerPack(db)
    expect(await readCheckerStatus(db)).toEqual({ previewOn: true, install: 'none' })
    expect(await loadStoredPack(db)).toEqual({ ok: false, reason: 'not-installed' })
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    await removeCheckerPack(db, true)
    expect(await readCheckerStatus(db)).toEqual({ previewOn: false, install: 'none' })
    expect(await db.files.count()).toBe(0)
    expect(await db.meta.count()).toBe(0)
  })
})

describe('privacy: a check leaves nothing photo-like anywhere', () => {
  it('after a check, the app database, the checker store and a backup hold no photo, score or result', async () => {
    await ensureExploreProfile(appDb)
    await setCheckerPreview(true, db)
    await installChecker({ pageHref: PAGE, fetchImpl: fakeFetch().impl, db, estimate: roomy })
    const photo = new Uint8Array(readFileSync('e2e/fixtures/fieldscan/scene-480x360.jpg'))
    // A stand-in engine (not a model): the check returns an outcome only.
    const engine: FieldScanEngine = {
      contract: FIELD_SCAN_RUST_CHECKER,
      run: async () => ({ modelId: FIELD_SCAN_RUST_CHECKER.id, modelVersion: FIELD_SCAN_RUST_CHECKER.version, values: [0.9] }),
      dispose: async () => undefined,
    }
    const outcome = await checkPhoto(engine, photo)
    expect(Object.values(outcome).some((v) => typeof v === 'number')).toBe(false)
    // The learner saves their own words; the record has no photo and no classification.
    await saveFieldObservation(
      {
        version: 2,
        id: 'note-1',
        profileId: 'explore',
        taskId: 'field:visible-corrosion',
        tags: ['visible-corrosion'],
        provenance: 'field-photo',
        description: 'Brown flakes on a gate.',
        confirmed: true,
        relatedExperimentId: null,
        photo: null,
        classification: null,
        createdAt: 1,
      },
      appDb,
    )
    const appRows = JSON.stringify(await appDb.meta.toArray())
    const backup = await exportBackup(appDb)
    for (const text of [appRows, backup]) {
      expect(text).not.toMatch(/data:image|blob:|corrosion_score|Possible corrosion|No obvious corrosion|refit-robust|fieldscan|\.onnx|ort-wasm/)
    }
    expect(backup.length).toBeLessThan(200_000)
    // The checker store holds only the package files and two small records.
    expect((await db.files.toCollection().primaryKeys()).sort()).toEqual(packAssets(FIELD_SCAN_RUST_CHECKER).map((a) => a.path).sort())
    expect((await db.meta.toCollection().primaryKeys()).sort()).toEqual(['install', 'preview'])
    const stored = await db.files.toArray()
    const photoHead = Array.from(photo.slice(0, 16)).join(',')
    expect(stored.every((r) => !Array.from(new Uint8Array(r.data).slice(0, 16)).join(',').startsWith(photoHead))).toBe(true)
    expect(stored.reduce((s, r) => s + r.bytes, 0)).toBe(packBytes(FIELD_SCAN_RUST_CHECKER))
    // No other browser storage, logging or network sending in the checker code (the e2e test also reads localStorage).
    const sources = [...readdirSync('src/fieldscan').filter((f) => /\.ts$/.test(f) && !f.endsWith('.test.ts')).map((f) => join('src/fieldscan', f)), 'src/app/fieldscan/RustChecker.tsx', 'src/app/fieldscan/CheckerPanel.tsx']
    for (const f of sources) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/localStorage|sessionStorage|console\.|sendBeacon|XMLHttpRequest|WebSocket/)
    }
  })
})
