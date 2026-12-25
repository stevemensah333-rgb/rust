import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIELD_SCAN_RUST_CHECKER, FIELD_SCAN_V1_FP16, packAssets, packBytes, packFolder } from './contract'
import { MAX_IMAGE_BYTES, checkImageBytes } from './imageInput'
import { sha256Hex, verifyAsset } from './integrity'
import { createOrtEngine, type OrtLike, type OrtSessionLike, type OrtTensorLike, runtimeModuleSource } from './ortEngine'
import { canDownloadHere, downloadPack, readBounded, resolvePackBase } from './packLoader'
import { MIN_IMAGE_SIDE, unsuitableReason } from './pipeline'
import { contextKey, createScanJobs } from './session'

const fixture = (name: string) => new Uint8Array(readFileSync(`e2e/fixtures/fieldscan/${name}`))
const PACK_DIR = join('public', packFolder(FIELD_SCAN_RUST_CHECKER))

describe('integrity', () => {
  it('hashes with SHA-256 and checks size first', async () => {
    const abc = new TextEncoder().encode('abc')
    expect(await sha256Hex(abc)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    const asset = { path: 'a', sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', bytes: 3 }
    expect(await verifyAsset(abc, asset)).toEqual({ ok: true })
    expect(await verifyAsset(new TextEncoder().encode('abd'), asset)).toEqual({ ok: false, reason: 'hash-mismatch' })
    expect(await verifyAsset(new TextEncoder().encode('abcd'), asset)).toEqual({ ok: false, reason: 'size-mismatch' })
  })
})

describe('image input checks (before decoding)', () => {
  it('reads format and size from the file bytes', () => {
    expect(checkImageBytes(fixture('scene-480x360.png'))).toEqual({ ok: true, format: 'png', width: 480, height: 360 })
    expect(checkImageBytes(fixture('scene-480x360.jpg'))).toEqual({ ok: true, format: 'jpeg', width: 480, height: 360 })
    // Stored sideways; EXIF turns it upright later.
    expect(checkImageBytes(fixture('scene-exif6.jpg'))).toEqual({ ok: true, format: 'jpeg', width: 360, height: 480 })
  })

  it('reads WebP (VP8X) headers', () => {
    const b = new Uint8Array(30)
    b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58])
    b.set([0x7f, 0x02, 0x00], 24) // width - 1 = 639
    b.set([0xdf, 0x01, 0x00], 27) // height - 1 = 479
    expect(checkImageBytes(b)).toEqual({ ok: true, format: 'webp', width: 640, height: 480 })
  })

  it('refuses empty, unknown, SVG/GIF, broken and oversized input', () => {
    expect(checkImageBytes(new Uint8Array())).toEqual({ ok: false, reason: 'empty' })
    expect(checkImageBytes(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toEqual({ ok: false, reason: 'unsupported-format' })
    expect(checkImageBytes(new TextEncoder().encode('GIF89a......'))).toEqual({ ok: false, reason: 'unsupported-format' })
    expect(checkImageBytes(fixture('scene-480x360.jpg').slice(0, 40))).toEqual({ ok: false, reason: 'unreadable-header' })
    expect(checkImageBytes(new Uint8Array(MAX_IMAGE_BYTES + 1))).toEqual({ ok: false, reason: 'too-large-file' })
    const huge = fixture('scene-480x360.png').slice(0, 64)
    huge.set([0, 0, 0x27, 0x10, 0, 0, 0x27, 0x10], 16) // 10000 x 10000
    expect(checkImageBytes(huge)).toEqual({ ok: false, reason: 'too-many-pixels' })
  })

  it('every input problem maps to "couldn\u2019t check", never to a guess', () => {
    expect(MIN_IMAGE_SIDE).toBe(64)
    expect(unsuitableReason('too-small')).toBe('too-small')
    expect(unsuitableReason('too-many-pixels')).toBe('too-large')
    expect(unsuitableReason('too-large-file')).toBe('too-large')
    expect(unsuitableReason('empty')).toBe('unsupported-format')
    expect(unsuitableReason('unreadable-header')).toBe('unsupported-format')
    expect(unsuitableReason('decode-failed')).toBe('decode-failed')
    expect(unsuitableReason('anything else')).toBe('decode-failed')
  })
})

describe('stale results', () => {
  it('only the newest job for the current photo, task and learner is accepted', () => {
    const jobs = createScanJobs()
    const k = contextKey('explore', 'field:visible-corrosion', 'p1')
    const a = jobs.start(k)
    expect(jobs.accept(a, contextKey('explore', 'field:visible-corrosion', 'p2'))).toBe(false)
    const b = jobs.start(k)
    const c = jobs.start(k)
    expect(b.signal.aborted).toBe(true)
    expect(jobs.accept(b, k)).toBe(false)
    expect(jobs.accept(c, k)).toBe(true)
    expect(jobs.accept(c, k)).toBe(false) // only once
    for (const other of [contextKey('student:x', 'field:visible-corrosion', 'p1'), contextKey('explore', null, 'p1'), contextKey('explore', 'field:visible-corrosion', 'p9')]) {
      const j = jobs.start(k)
      jobs.contextChanged(other)
      expect(j.signal.aborted).toBe(true)
      expect(jobs.accept(j, k)).toBe(false)
    }
    const d = jobs.start(k)
    jobs.cancel()
    expect(d.signal.aborted).toBe(true)
    expect(jobs.running).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Download, with an injected fetch that serves the real committed bytes.

const realBytes = new Map(packAssets(FIELD_SCAN_RUST_CHECKER).map((a) => [a.path, new Uint8Array(readFileSync(join(PACK_DIR, a.path)))]))
const CHUNK = 1 << 20

function stream(bytes: Uint8Array, opts: { failAfter?: number } = {}): ReadableStream<Uint8Array> {
  let o = 0
  return new ReadableStream({
    pull(ctrl) {
      if (opts.failAfter !== undefined && o >= opts.failAfter) return ctrl.error(new TypeError('network connection lost'))
      if (o >= bytes.length) return ctrl.close()
      ctrl.enqueue(bytes.slice(o, o + CHUNK))
      o += CHUNK
    },
  })
}

type Override = Partial<Record<string, { status?: number; body?: Uint8Array; failAfter?: number; reject?: boolean }>>
function fakeFetch(over: Override = {}) {
  const seen: string[] = []
  const impl = (async (url: string, init?: RequestInit) => {
    seen.push(url)
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    const path = decodeURIComponent(new URL(url).pathname.replace(/^.*refit-robust-dev-20261225\//, ''))
    const o = over[path] ?? {}
    if (o.reject) throw new TypeError('Failed to fetch')
    const body = o.body ?? realBytes.get(path)
    if (!body || (o.status && o.status >= 400)) return new Response('missing', { status: o.status ?? 404 })
    return new Response(stream(body, { failAfter: o.failAfter }))
  }) as unknown as typeof fetch
  return { impl, seen }
}

describe('download (same origin, bounded, verified)', () => {
  const PAGE = 'https://app.test/'

  it('fetches every file from the versioned same-origin folder, with progress up to the total', async () => {
    const f = fakeFetch()
    const progress: number[] = []
    const r = await downloadPack({ pageHref: PAGE, fetchImpl: f.impl, onProgress: (got, total) => (expect(total).toBe(13_515_765), progress.push(got)) })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect([...r.files.keys()].sort()).toEqual(packAssets(FIELD_SCAN_RUST_CHECKER).map((a) => a.path).sort())
    expect(f.seen).toHaveLength(8)
    expect(f.seen.every((u) => u.startsWith('https://app.test/fieldscan/refit-robust-dev-20261225/'))).toBe(true)
    expect(progress[0]).toBe(0)
    expect(progress.at(-1)).toBe(packBytes(FIELD_SCAN_RUST_CHECKER))
    expect(progress.every((v, i) => i === 0 || v >= progress[i - 1]!)).toBe(true)
  })

  it('cancel stops the download and keeps nothing', async () => {
    const ctrl = new AbortController()
    const f = fakeFetch()
    const r = await downloadPack({ pageHref: PAGE, fetchImpl: f.impl, signal: ctrl.signal, onProgress: (got) => got > 3 * CHUNK && ctrl.abort() })
    expect(r).toEqual({ ok: false, reason: 'cancelled' })
    expect(f.seen.length).toBeLessThan(8)
  })

  it('an interrupted response, a short file or a lost connection is "interrupted"', async () => {
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'ort-wasm-simd-threaded.wasm': { failAfter: 2 * CHUNK } }).impl })).toEqual({ ok: false, reason: 'interrupted' })
    const short = realBytes.get('model.onnx')!.slice(0, 1000)
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'model.onnx': { body: short } }).impl })).toEqual({ ok: false, reason: 'interrupted' })
  })

  it('a bad hash or a wrong (too big) size fails verification', async () => {
    const tampered = realBytes.get('model.onnx')!.slice()
    tampered[1000] = (tampered[1000]! + 1) % 256
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'model.onnx': { body: tampered } }).impl })).toEqual({ ok: false, reason: 'verify-failed' })
    const bigger = new Uint8Array(realBytes.get('ort.js')!.length + 1)
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'ort.js': { body: bigger } }).impl })).toEqual({ ok: false, reason: 'verify-failed' })
    // Same length, threshold 0.55 -> 0.45: the pinned hash refuses it before it is read.
    const badManifest = new TextEncoder().encode(new TextDecoder().decode(realBytes.get('model_manifest.json')!).replace('"threshold": 0.55', '"threshold": 0.45'))
    expect(badManifest.length).toBe(realBytes.get('model_manifest.json')!.length)
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'model_manifest.json': { body: badManifest } }).impl })).toEqual({ ok: false, reason: 'verify-failed' })
  })

  it('a missing file or no connection is a network problem', async () => {
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'model.onnx': { status: 404 } }).impl })).toEqual({ ok: false, reason: 'network' })
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: fakeFetch({ 'ort.js': { reject: true } }).impl })).toEqual({ ok: false, reason: 'network' })
  })

  it('never from file:// (the portable file) and never for a model that is not allowlisted', async () => {
    const f = fakeFetch()
    expect(await downloadPack({ pageHref: 'file:///Users/x/rust-coast.html', fetchImpl: f.impl })).toEqual({ ok: false, reason: 'offline-file' })
    expect(await downloadPack({ pageHref: PAGE, fetchImpl: f.impl, contract: FIELD_SCAN_V1_FP16 })).toEqual({ ok: false, reason: 'verify-failed' })
    expect(f.seen).toEqual([])
    expect(canDownloadHere('file:///x/rust-coast.html')).toBe(false)
    expect(canDownloadHere('https://rust.example/#/field-scan')).toBe(true)
  })

  it('only the page origin over http(s): no other host, no file://', () => {
    expect(resolvePackBase('fieldscan/v/', 'https://app.test/a/')?.href).toBe('https://app.test/a/fieldscan/v/')
    expect(resolvePackBase('https://cdn.example/pack/', 'https://app.test/')).toBeNull()
    expect(resolvePackBase('//cdn.example/pack/', 'https://app.test/')).toBeNull()
    expect(resolvePackBase('fieldscan/v/', 'file:///Users/x/rust-coast.html')).toBeNull()
    expect(resolvePackBase('fieldscan/v/?v=1', 'https://app.test/')).toBeNull()
  })

  it('stops reading a body as soon as it passes the limit', async () => {
    expect(await readBounded(new Response('12345'), 4)).toEqual({ ok: false, reason: 'too-big' })
    const r = await readBounded(new Response('1234'), 4)
    expect(r.ok && Array.from(r.bytes)).toEqual([49, 50, 51, 52])
  })
})

describe('ONNX Runtime adapter plumbing (test double, not a model)', () => {
  // A stand-in runtime that echoes a fixed number. It checks wiring only;
  // it is never a prediction and never reaches the app.
  function double(inputNames = ['image'], outputNames = ['corrosion_score']) {
    const log: string[] = []
    const ort: OrtLike = {
      env: { wasm: {} },
      Tensor: class implements OrtTensorLike {
        dims: readonly number[]
        data: Float32Array
        constructor(_t: 'float32', data: Float32Array, dims: readonly number[]) {
          this.data = data
          this.dims = dims
        }
        dispose() {
          log.push('dispose-input')
        }
      },
      InferenceSession: {
        async create(): Promise<OrtSessionLike> {
          return {
            inputNames,
            outputNames,
            async run(feeds) {
              log.push(`run:${Object.keys(feeds).join(',')}`)
              return { corrosion_score: { data: new Float32Array([0.5]), dims: [1, 1], dispose: () => log.push('dispose-output') } }
            },
            async release() {
              log.push('release')
            },
          }
        },
      },
    }
    return { ort, log }
  }
  const pack = (c = FIELD_SCAN_RUST_CHECKER) => ({ contract: c, js: new Uint8Array(), glue: new Uint8Array(), wasm: new Uint8Array([1]), model: new Uint8Array([2]) })

  it('single thread, no proxy, verified glue/WASM blob URLs; checks I/O names and input length; frees tensors', async () => {
    const { ort, log } = double()
    const engine = await createOrtEngine(ort, pack(), { glue: 'blob:glue', wasm: 'blob:wasm' })
    expect(ort.env.wasm).toMatchObject({ numThreads: 1, proxy: false, wasmPaths: { mjs: 'blob:glue', wasm: 'blob:wasm' } })
    expect(ort.env.wasm.wasmBinary).toBeUndefined()
    await expect(engine.run(new Float32Array(10))).rejects.toThrow('bad-input-length')
    const r = await engine.run(new Float32Array(3 * 160 * 160))
    expect(r).toEqual({ modelId: 'fieldscan-refit-robust-dev', modelVersion: 'refit-robust-dev-20261225', values: [0.5] })
    expect(log).toEqual(['run:image', 'dispose-input', 'dispose-output'])
    await engine.dispose()
    await expect(engine.run(new Float32Array(3 * 160 * 160))).rejects.toThrow('engine-disposed')
    expect(log.at(-1)).toBe('release')
  })

  it('refuses v1 and a model whose input or output names differ from the contract', async () => {
    await expect(createOrtEngine(double().ort, pack(FIELD_SCAN_V1_FP16))).rejects.toThrow('model-not-allowlisted')
    await expect(createOrtEngine(double(['input']).ort, pack())).rejects.toThrow('model-io-mismatch')
    await expect(createOrtEngine(double(['image'], ['logits']).ort, pack())).rejects.toThrow('model-io-mismatch')
  })

  it('imports the IIFE runtime by appending an export in memory; the stored bytes are unchanged', () => {
    const js = realBytes.get('ort.js')!
    const before = js.slice()
    const src = runtimeModuleSource(js, 'iife')
    expect(typeof src).toBe('string')
    expect(String(src).endsWith('\nexport default ort;\n')).toBe(true)
    expect(String(src).length).toBeGreaterThan(48_000)
    expect(js).toEqual(before)
    expect(runtimeModuleSource(js, 'esm')).toBe(js)
  })
})
