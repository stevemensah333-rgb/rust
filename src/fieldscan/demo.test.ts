// Experimental Field Scan demo (owner decision, 23 Dec 2026): the opt-in
// decision path and the local pack store. The release gates stay closed.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FIELD_SCAN_RELEASE_GATES, FIELD_SCAN_V1_FP16, type FieldScanModelContract, inferenceReleased, manifestFor } from './contract'
import { sha256Hex } from './integrity'
import { FieldScanDemoDb, importPackFiles, loadStoredPack, readDemoStatus, removeDemoPack, setDemoOptIn, type PickedFile } from './packStore'
import { type ModelRun, V1_DEMO_POLICY, V1_POSITIVE_ONLY_POLICY, decideDemoSuggestion, decideSuggestion, mayRunDemo, policyProblems } from './policy'

const run = (values: ArrayLike<number>, over: Partial<ModelRun> = {}): ModelRun => ({
  modelId: FIELD_SCAN_V1_FP16.id,
  modelVersion: FIELD_SCAN_V1_FP16.version,
  modelSha256: FIELD_SCAN_V1_FP16.model.sha256,
  outputName: 'corrosion_score',
  values,
  ...over,
})
const READY = { optedIn: true, packVerified: true }

describe('demo decisions', () => {
  it('leaves the release gates and the release policy closed', () => {
    expect(inferenceReleased()).toBe(false)
    expect(Object.values(FIELD_SCAN_RELEASE_GATES).every((v) => v === false)).toBe(true)
    expect(V1_POSITIVE_ONLY_POLICY.releaseEnabled).toBe(false)
    expect(V1_DEMO_POLICY.releaseEnabled).toBe(false)
    expect(decideSuggestion(V1_DEMO_POLICY, 'yes', run([0.999]))).toEqual({ kind: 'unavailable', reason: 'not-released' })
  })

  it('uses the exact model, the 0.98 cut and no negative class', () => {
    expect(policyProblems(V1_DEMO_POLICY)).toEqual([])
    expect(V1_DEMO_POLICY.positiveCutoff).toBe(0.98)
    expect(V1_DEMO_POLICY.negativeCutoff).toBeNull()
    expect(V1_DEMO_POLICY.modelSha256).toBe('8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19')
  })

  it('needs both the opt-in and a verified pack, and a confirmed metal object', () => {
    expect(mayRunDemo(V1_DEMO_POLICY, 'yes', READY)).toBe(true)
    expect(mayRunDemo(V1_DEMO_POLICY, 'yes', { optedIn: false, packVerified: true })).toBe(false)
    expect(mayRunDemo(V1_DEMO_POLICY, 'yes', { optedIn: true, packVerified: false })).toBe(false)
    for (const m of ['no', 'unsure'] as const) {
      expect(mayRunDemo(V1_DEMO_POLICY, m, READY)).toBe(false)
      expect(decideDemoSuggestion(V1_DEMO_POLICY, m, run([0.999]), READY)).toEqual({ kind: 'abstain', reason: 'metal-not-confirmed' })
    }
    expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([0.999]), { optedIn: false, packVerified: true })).toEqual({ kind: 'unavailable', reason: 'not-released' })
  })

  it('is positive only at or above 0.98 and abstains below; it never says clean or safe', () => {
    expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([0.98]), READY)).toEqual({ kind: 'possible-corrosion' })
    expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([1]), READY)).toEqual({ kind: 'possible-corrosion' })
    for (const low of [0, 0.01, 0.5, 0.979999]) {
      expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([low]), READY)).toEqual({ kind: 'abstain', reason: 'below-cutoff' })
    }
    const kinds = new Set([0, 0.2, 0.98, 1].map((v) => decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([v]), READY).kind))
    expect([...kinds].sort()).toEqual(['abstain', 'possible-corrosion'])
  })

  it('abstains on bad output and refuses another model', () => {
    for (const bad of [[Number.NaN], [Number.POSITIVE_INFINITY], [-0.1], [1.2], [], [0.99, 0.99]]) {
      expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run(bad), READY)).toEqual({ kind: 'abstain', reason: 'invalid-output' })
    }
    expect(decideDemoSuggestion(V1_DEMO_POLICY, 'yes', run([0.999], { modelSha256: '0'.repeat(64) }), READY)).toEqual({ kind: 'unavailable', reason: 'model-mismatch' })
    expect(decideDemoSuggestion({ ...V1_DEMO_POLICY, positiveCutoff: 0.5 }, 'yes', run([0.999]), READY)).toEqual({ kind: 'unavailable', reason: 'invalid-policy' })
  })
})

// A tiny stand-in pack (test only): four small byte strings with their real
// hashes, so import, storage and corruption can be tested without the weights.
const enc = (s: string) => new TextEncoder().encode(s)
const FAKE = { js: enc('export const js = 1'), glue: enc('export const glue = 22'), wasm: enc('\0asm-fake-wasm-333'), model: enc('fake-onnx-model-4444') }
let contract: FieldScanModelContract
const asset = async (path: string, b: Uint8Array) => ({ path, sha256: await sha256Hex(b), bytes: b.byteLength })
const file = (name: string, b: Uint8Array | string): PickedFile => {
  const bytes = typeof b === 'string' ? enc(b) : b
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.slice().buffer }
}
const allFiles = () => [file('a.mjs', FAKE.js), file('b.mjs', FAKE.glue), file('c.wasm', FAKE.wasm), file('m.onnx', FAKE.model)]

describe('demo pack store', () => {
  let db: FieldScanDemoDb
  beforeEach(async () => {
    contract = {
      ...FIELD_SCAN_V1_FP16,
      model: await asset('m.onnx', FAKE.model),
      runtime: {
        ...FIELD_SCAN_V1_FP16.runtime,
        files: { js: await asset('a.mjs', FAKE.js), glue: await asset('b.mjs', FAKE.glue), wasm: await asset('c.wasm', FAKE.wasm) },
      },
    }
    db = new FieldScanDemoDb(`demo-test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('starts off and empty; the opt-in is a separate choice', async () => {
    expect(await readDemoStatus(db, contract)).toEqual({ optedIn: false, install: 'none' })
    await setDemoOptIn(true, db)
    expect(await readDemoStatus(db, contract)).toEqual({ optedIn: true, install: 'none' })
    await setDemoOptIn(false, db)
    expect((await readDemoStatus(db, contract)).optedIn).toBe(false)
  })

  it('imports a complete pack by content, not by name, and loads it verified', async () => {
    const r = await importPackFiles([file('anything.bin', FAKE.model), ...allFiles().slice(0, 3)], db, contract)
    expect(r).toEqual({ ok: true, bytes: Object.values(FAKE).reduce((n, b) => n + b.byteLength, 0) })
    expect((await readDemoStatus(db, contract)).install).toBe('stored')
    const loaded = await loadStoredPack(db, contract)
    expect(loaded.ok).toBe(true)
    if (loaded.ok) expect(new TextDecoder().decode(loaded.pack.model)).toBe('fake-onnx-model-4444')
  })

  it('accepts a matching manifest.json and refuses a manifest for anything else', async () => {
    const good = file('manifest.json', JSON.stringify(manifestFor(contract)))
    expect((await importPackFiles([...allFiles(), good], db, contract)).ok).toBe(true)
    const other = file('manifest.json', JSON.stringify({ ...manifestFor(contract), modelId: 'something-else' }))
    expect(await importPackFiles([...allFiles(), other], db, contract)).toEqual({ ok: false, reason: 'manifest-invalid' })
  })

  it('refuses missing, unknown or changed files, and then stores nothing', async () => {
    expect(await importPackFiles(allFiles().slice(0, 3), db, contract)).toEqual({ ok: false, reason: 'missing-files', paths: ['m.onnx'] })
    expect(await importPackFiles([...allFiles().slice(0, 3), file('m.onnx', 'fake-onnx-model-4445')], db, contract)).toEqual({ ok: false, reason: 'unknown-file', name: 'm.onnx' })
    expect(await importPackFiles([...allFiles(), file('holiday.jpg', 'x')], db, contract)).toEqual({ ok: false, reason: 'unknown-file', name: 'holiday.jpg' })
    expect(await importPackFiles([], db, contract)).toEqual({ ok: false, reason: 'no-files' })
    expect(await importPackFiles([...allFiles(), ...allFiles()], db, contract)).toEqual({ ok: false, reason: 'too-many-files' })
    expect(await readDemoStatus(db, contract)).toEqual({ optedIn: false, install: 'none' })
  })

  it('a failed import leaves an existing good pack in place', async () => {
    await importPackFiles(allFiles(), db, contract)
    await importPackFiles([file('m.onnx', 'nope')], db, contract)
    expect((await loadStoredPack(db, contract)).ok).toBe(true)
  })

  it('refuses a stored pack that was damaged or partly deleted', async () => {
    await importPackFiles(allFiles(), db, contract)
    await db.files.update('m.onnx', { data: enc('fake-onnx-model-XXXX').buffer })
    expect(await loadStoredPack(db, contract)).toEqual({ ok: false, reason: 'damaged' })
    await importPackFiles(allFiles(), db, contract)
    await db.files.delete('c.wasm')
    expect((await readDemoStatus(db, contract)).install).toBe('incomplete')
    expect(await loadStoredPack(db, contract)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('a pack stored for another model version is not used', async () => {
    await importPackFiles(allFiles(), db, contract)
    const newer = { ...contract, version: '2.0.0' }
    expect((await readDemoStatus(db, newer)).install).toBe('incomplete')
    expect((await loadStoredPack(db, newer)).ok).toBe(false)
  })

  it('removal deletes the files; "everything" also turns the demo off', async () => {
    await setDemoOptIn(true, db)
    await importPackFiles(allFiles(), db, contract)
    await removeDemoPack(db)
    expect(await readDemoStatus(db, contract)).toEqual({ optedIn: true, install: 'none' })
    expect(await loadStoredPack(db, contract)).toEqual({ ok: false, reason: 'not-installed' })
    await importPackFiles(allFiles(), db, contract)
    await removeDemoPack(db, true)
    expect(await readDemoStatus(db, contract)).toEqual({ optedIn: false, install: 'none' })
    expect(await db.files.count()).toBe(0)
  })
})
