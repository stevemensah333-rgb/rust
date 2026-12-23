import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FIELD_SCAN_RELEASE_GATES, type FieldScanModelContract, type FieldScanReleaseGates, manifestFor } from './contract'
import { MAX_IMAGE_BYTES, checkImageBytes } from './imageInput'
import { sha256Hex, verifyAsset } from './integrity'
import { createOrtEngine, type OrtLike, type OrtSessionLike, type OrtTensorLike } from './ortEngine'
import { loadVerifiedPack, readBounded, resolvePackBase } from './packLoader'
import { V1_POSITIVE_ONLY_POLICY } from './policy'
import { contextKey, createScanJobs, suggestionBlockers, type SuggestionContext } from './session'

const OPEN = Object.fromEntries(Object.keys(FIELD_SCAN_RELEASE_GATES).map((k) => [k, true])) as unknown as FieldScanReleaseGates
const ON = { ...V1_POSITIVE_ONLY_POLICY, releaseEnabled: true }
const fixture = (name: string) => new Uint8Array(readFileSync(`e2e/fixtures/fieldscan/${name}`))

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
})

describe('suggestion session', () => {
  const ctx = (over: Partial<SuggestionContext> = {}): SuggestionContext => ({
    scope: 'explore',
    taskId: 'field:observe-corrosion',
    photoId: 'p1',
    metal: 'yes',
    localProcessingAgreed: true,
    packDownloadAgreed: false,
    ...over,
  })

  it('is blocked while the gates are closed, whatever the learner does', () => {
    expect(suggestionBlockers(ctx(), ON, true)).toEqual(['not-released'])
  })

  it('needs a photo, metal confirmed, local-processing consent and (if not installed) download consent', () => {
    expect(suggestionBlockers(ctx(), ON, true, OPEN)).toEqual([])
    expect(suggestionBlockers(ctx({ photoId: null, metal: 'unsure', localProcessingAgreed: false }), ON, false, OPEN)).toEqual([
      'no-photo',
      'metal-not-confirmed',
      'needs-local-processing-consent',
      'needs-download-consent',
    ])
    expect(suggestionBlockers(ctx({ packDownloadAgreed: true }), ON, false, OPEN)).toEqual([])
  })

  it('a result is dropped if the photo, task, learner or consent changed, or a newer job started', () => {
    const jobs = createScanJobs()
    const a = jobs.start(contextKey(ctx()))
    expect(jobs.accept(a, contextKey(ctx({ photoId: 'p2' })))).toBe(false)

    const b = jobs.start(contextKey(ctx()))
    expect(a.signal.aborted).toBe(true)
    const c = jobs.start(contextKey(ctx()))
    expect(jobs.accept(b, contextKey(ctx()))).toBe(false)
    expect(jobs.accept(c, contextKey(ctx()))).toBe(true)
    expect(jobs.accept(c, contextKey(ctx()))).toBe(false) // only once

    for (const change of [{ scope: 'student:c1:AB' }, { taskId: 'field:other' }, { localProcessingAgreed: false }, { metal: 'no' as const }]) {
      const j = jobs.start(contextKey(ctx()))
      jobs.contextChanged(contextKey(ctx(change)))
      expect(j.signal.aborted).toBe(true)
      expect(jobs.accept(j, contextKey(ctx()))).toBe(false)
    }
    const d = jobs.start(contextKey(ctx()))
    jobs.cancel()
    expect(d.signal.aborted).toBe(true)
    expect(jobs.running).toBe(false)
  })
})

describe('pack loader (same origin, bounded, allowlisted)', () => {
  const enc = (s: string) => new TextEncoder().encode(s)
  async function testContract(): Promise<FieldScanModelContract> {
    const a = async (path: string, body: string) => ({ path, sha256: await sha256Hex(enc(body)), bytes: enc(body).length })
    return {
      id: 'test-model',
      version: 'test',
      model: await a('m.onnx', 'MODEL'),
      input: { name: 'image', dtype: 'float32', shape: [1, 3, 2, 2] },
      output: { name: 'corrosion_score', semantics: 'uncalibrated-sigmoid-score' },
      preprocessing: { exifOrientation: true, colour: 'rgb', resize: 'pillow-bilinear', side: 2, layout: 'planar-chw', scale: 'divide-by-255', normalisation: 'in-graph-imagenet' },
      runtime: { package: 'onnxruntime-web', version: '1.22.0', backend: 'wasm', threads: 1, files: { js: await a('r.mjs', 'JS'), glue: await a('g.mjs', 'GLUE'), wasm: await a('w.wasm', 'WASM') } },
    }
  }
  const bodies: Record<string, string> = { 'm.onnx': 'MODEL', 'r.mjs': 'JS', 'g.mjs': 'GLUE', 'w.wasm': 'WASM' }
  function fakeFetch(c: FieldScanModelContract, override: Record<string, string> = {}) {
    const seen: string[] = []
    const impl = (async (url: string) => {
      seen.push(url)
      const name = url.split('/').pop() ?? ''
      const body = name === 'manifest.json' ? JSON.stringify(manifestFor(c)) : (override[name] ?? bodies[name])
      return body === undefined ? new Response('no', { status: 404 }) : new Response(body)
    }) as unknown as typeof fetch
    return { impl, seen }
  }

  it('refuses to load anything while the gates are closed', async () => {
    const c = await testContract()
    const f = fakeFetch(c)
    expect(await loadVerifiedPack('fieldscan-pack/', { pageHref: 'https://app.test/', fetchImpl: f.impl, allowlist: [c] })).toEqual({ ok: false, reason: 'not-released' })
    expect(f.seen).toEqual([])
  })

  it('loads and verifies every file from the same origin', async () => {
    const c = await testContract()
    const f = fakeFetch(c)
    const r = await loadVerifiedPack('fieldscan-pack/', { pageHref: 'https://app.test/x/', fetchImpl: f.impl, allowlist: [c], gates: OPEN })
    expect(r.ok).toBe(true)
    expect(f.seen.every((u) => u.startsWith('https://app.test/x/fieldscan-pack/'))).toBe(true)
  })

  it('refuses a tampered, missing or oversized file', async () => {
    const c = await testContract()
    for (const [over, reason] of [
      [{ 'm.onnx': 'MODEX' }, 'hash-mismatch-m.onnx'],
      [{ 'w.wasm': 'WASM!!' }, 'missing-w.wasm'],
    ] as const) {
      const r = await loadVerifiedPack('fieldscan-pack/', { pageHref: 'https://app.test/', fetchImpl: fakeFetch(c, over).impl, allowlist: [c], gates: OPEN })
      expect(r).toEqual({ ok: false, reason })
    }
  })

  it('only the page origin over http(s): no other host, no file://', () => {
    expect(resolvePackBase('fieldscan-pack', 'https://app.test/a/')?.href).toBe('https://app.test/a/fieldscan-pack/')
    expect(resolvePackBase('https://cdn.example/pack/', 'https://app.test/')).toBeNull()
    expect(resolvePackBase('//cdn.example/pack/', 'https://app.test/')).toBeNull()
    expect(resolvePackBase('fieldscan-pack/', 'file:///Users/x/rust-coast.html')).toBeNull()
    expect(resolvePackBase('fieldscan-pack/?v=1', 'https://app.test/')).toBeNull()
  })

  it('stops reading a body as soon as it passes the limit', async () => {
    expect(await readBounded(new Response('12345'), 4)).toBeNull()
    expect(Array.from((await readBounded(new Response('1234'), 4)) ?? [])).toEqual([49, 50, 51, 52])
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
  const pack = (c: FieldScanModelContract) => ({ contract: c, js: new Uint8Array(), glue: new Uint8Array(), wasm: new Uint8Array([1]), model: new Uint8Array([2]) })

  it('single thread, no proxy, verified glue/WASM blob URLs; checks I/O names and input length; frees tensors', async () => {
    const { FIELD_SCAN_V1_FP16 } = await import('./contract')
    const { ort, log } = double()
    const engine = await createOrtEngine(ort, pack(FIELD_SCAN_V1_FP16), { glue: 'blob:glue', wasm: 'blob:wasm' })
    expect(ort.env.wasm).toMatchObject({ numThreads: 1, proxy: false, wasmPaths: { mjs: 'blob:glue', wasm: 'blob:wasm' } })
    expect(ort.env.wasm.wasmBinary).toBeUndefined()
    await expect(engine.run(new Float32Array(10))).rejects.toThrow('bad-input-length')
    const r = await engine.run(new Float32Array(3 * 160 * 160))
    expect(r).toMatchObject({ modelId: 'fieldscan-v1-fp16', outputName: 'corrosion_score', values: [0.5] })
    expect(log).toEqual(['run:image', 'dispose-input', 'dispose-output'])
    await engine.dispose()
    await expect(engine.run(new Float32Array(3 * 160 * 160))).rejects.toThrow('engine-disposed')
    expect(log.at(-1)).toBe('release')
  })

  it('refuses a model whose input or output names differ from the contract', async () => {
    const { FIELD_SCAN_V1_FP16 } = await import('./contract')
    await expect(createOrtEngine(double(['input']).ort, pack(FIELD_SCAN_V1_FP16))).rejects.toThrow('model-io-mismatch')
    await expect(createOrtEngine(double(['image'], ['logits']).ort, pack(FIELD_SCAN_V1_FP16))).rejects.toThrow('model-io-mismatch')
  })
})
