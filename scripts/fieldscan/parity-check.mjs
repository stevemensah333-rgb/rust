// HISTORICAL (v1, 23 Dec 2026). The app no longer imports or runs v1 (owner
// decisions, 25 Dec 2026); this script targets the removed v1 flow and is kept
// only as the record behind docs/fieldscan-model-v1.md. For the shipped rust
// checker use scripts/fieldscan/checker-parity.mjs.
// Field Scan v1: measure the optional pack and check browser/native parity.
//
// Developer tool only. Weights and runtime are NOT in this repository; point
// the script at local copies:
//
//   node scripts/fieldscan/parity-check.mjs \
//     --model /path/to/fieldscan_v1_weight_fp16.onnx \
//     --ort   /path/to/node_modules   (containing onnxruntime-web@1.22.0 and onnxruntime-node@1.22.0)
//     --out   /path/to/scratch-dir    (outside the repo; the pack is assembled here)
//
// It (1) checks every file against the allowlisted contract, (2) prints raw,
// gzip and brotli sizes, (3) runs the procedural fixtures through the app's
// real browser path (decode + EXIF + Pillow-bilinear + verified pack loader +
// ONNX Runtime Web, 1 thread) in Chromium and (4) compares the raw scores with
// onnxruntime-node on the Pillow reference tensors. Scores of procedural
// images mean nothing about corrosion; this checks numbers, not the model.

import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, resolve } from 'node:path'
import { gunzipSync, gzipSync, brotliCompressSync, constants as Z } from 'node:zlib'
import { chromium } from '@playwright/test'
import { build } from 'vite'

const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`)
  if (i < 0 || !process.argv[i + 1]) throw new Error(`missing --${k}`)
  return resolve(process.argv[i + 1])
}
const MODEL = arg('model')
const ORT = arg('ort')
const OUT = arg('out')
const REPO = resolve(new URL('../..', import.meta.url).pathname)
if (OUT.startsWith(REPO)) throw new Error('--out must be outside the repository')

const sha = (b) => createHash('sha256').update(b).digest('hex')
const PACK = join(OUT, 'site', 'fieldscan-pack')
mkdirSync(PACK, { recursive: true })

// 1. Contract (parsed from the TypeScript source so there is one truth).
const src = readFileSync(join(REPO, 'src/fieldscan/contract.ts'), 'utf8')
const assets = [...src.matchAll(/\{ path: '([^']+)', sha256: '([0-9a-f]{64})', bytes: ([\d_]+) \}/g)].map((m) => ({ path: m[1], sha256: m[2], bytes: Number(m[3].replaceAll('_', '')) }))
const sources = {
  'ort.wasm.min.mjs': join(ORT, 'onnxruntime-web/dist/ort.wasm.min.mjs'),
  'ort-wasm-simd-threaded.mjs': join(ORT, 'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs'),
  'ort-wasm-simd-threaded.wasm': join(ORT, 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
  'fieldscan_v1_weight_fp16.onnx': MODEL,
}
let raw = 0, gz = 0, br = 0
console.log('file | bytes | gzip-9 | brotli-11 | sha256 ok')
for (const a of assets) {
  const b = readFileSync(sources[a.path])
  const ok = b.length === a.bytes && sha(b) === a.sha256
  if (!ok) throw new Error(`${a.path} does not match the allowlisted contract`)
  const g = gzipSync(b, { level: 9 }).length
  const r = brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 11 } }).length
  raw += b.length; gz += g; br += r
  console.log(`${a.path} | ${b.length} | ${g} | ${r} | yes`)
  copyFileSync(sources[a.path], join(PACK, a.path))
}
console.log(`TOTAL | ${raw} | ${gz} | ${br}`)
const manifest = { manifestVersion: 1, modelId: 'fieldscan-v1-fp16', modelVersion: '1.0.0-experimental', runtime: { package: 'onnxruntime-web', version: '1.22.0' }, files: assets }
writeFileSync(join(PACK, 'manifest.json'), JSON.stringify(manifest))

// 2. Native reference on the Pillow tensors.
const require = createRequire(join(ORT, 'x.js'))
const ortNode = require('onnxruntime-node')
const fixtures = JSON.parse(readFileSync(join(REPO, 'e2e/fixtures/fieldscan/manifest.json'), 'utf8')).fixtures
const session = await ortNode.InferenceSession.create(MODEL)
const native = {}
for (const f of fixtures) {
  const chw = gunzipSync(readFileSync(join(REPO, 'e2e/fixtures/fieldscan', `${f.file}.ref.bin.gz`)))
  const x = Float32Array.from(chw, (v) => v / 255)
  const out = await session.run({ image: new ortNode.Tensor('float32', x, [1, 3, 160, 160]) })
  native[f.file] = out.corrosion_score.data[0]
}

// 3. Browser: the app's own modules, bundled for a plain page.
const entry = join(OUT, 'harness-entry.ts')
writeFileSync(entry, [
  `export { loadVerifiedPack } from '${REPO}/src/fieldscan/packLoader.ts'`,
  `export { startEngine } from '${REPO}/src/fieldscan/ortEngine.ts'`,
  `export { imageBytesToChw } from '${REPO}/src/fieldscan/pipeline.ts'`,
  `export { chwToModelInput } from '${REPO}/src/fieldscan/preprocess.ts'`,
  `export { FIELD_SCAN_RELEASE_GATES } from '${REPO}/src/fieldscan/contract.ts'`,
].join('\n'))
const bundle = await build({ configFile: false, logLevel: 'silent', publicDir: false, build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: () => 'h.mjs' } } })
const chunk = (Array.isArray(bundle) ? bundle[0] : bundle).output.find((o) => o.type === 'chunk')
writeFileSync(join(OUT, 'site', 'harness.mjs'), chunk.code)
writeFileSync(join(OUT, 'site', 'index.html'), '<!doctype html><title>parity</title>')
for (const f of fixtures) copyFileSync(join(REPO, 'e2e/fixtures/fieldscan', f.file), join(OUT, 'site', f.file))

const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' }
const server = createServer((req, res) => {
  const p = join(OUT, 'site', decodeURIComponent(new URL(req.url, 'http://x').pathname))
  try {
    const b = readFileSync(p)
    res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' })
    res.end(b)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`

const browser = await chromium.launch()
const page = await browser.newPage()
const requests = []
page.on('request', (r) => requests.push(r.url()))
page.on('console', (m) => console.log(`[page ${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => console.log(`[page error] ${e.message}`))
page.setDefaultTimeout(120_000)
await page.goto(`${origin}/index.html`)
const files = Object.fromEntries(fixtures.map((f) => [f.file, readFileSync(join(REPO, 'e2e/fixtures/fieldscan', f.file)).toString('base64')]))
await page.evaluate(async () => {
  const h = await import('/harness.mjs')
  const open = Object.fromEntries(Object.keys(h.FIELD_SCAN_RELEASE_GATES).map((k) => [k, true])) // developer check only
  const t0 = performance.now()
  console.log('loading pack')
  const loaded = await h.loadVerifiedPack('fieldscan-pack/', { pageHref: location.href, gates: open })
  if (!loaded.ok) throw new Error(loaded.reason)
  const t1 = performance.now()
  console.log('pack verified; starting runtime')
  const engine = await h.startEngine(loaded.pack)
  const t2 = performance.now()
  window.__fs = { h, engine, loadMs: t1 - t0, initMs: t2 - t1 }
})
const before = requests.length
server.close() // inference must not need the network
const browserRuns = await page.evaluate(async (files) => {
  const { h, engine, loadMs, initMs } = window.__fs
  const out = {}
  for (const [name, b64] of Object.entries(files)) {
    const bin = atob(b64)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const input = await h.imageBytesToChw(bytes)
    if (!input.ok) throw new Error(input.reason)
    const times = []
    let run
    for (let i = 0; i < 5; i++) {
      const t = performance.now()
      run = await engine.run(h.chwToModelInput(input.chw))
      times.push(performance.now() - t)
    }
    out[name] = { score: run.values[0], firstMs: times[0], medianMs: times.slice().sort((a, b) => a - b)[2] }
  }
  await engine.dispose()
  return { out, loadMs, initMs }
}, files)
const after = requests.length
await browser.close()
setTimeout(() => process.exit(0), 100).unref()

console.log(`\nChromium ${chromium.name()} | pack load+verify ${browserRuns.loadMs.toFixed(1)} ms | session init ${browserRuns.initMs.toFixed(1)} ms | requests during inference: ${after - before}`)
console.log('fixture | native score | browser score | abs diff | first ms | median ms')
let maxDiff = 0
for (const f of fixtures) {
  const b = browserRuns.out[f.file]
  const d = Math.abs(b.score - native[f.file])
  maxDiff = Math.max(maxDiff, d)
  console.log(`${f.file} | ${native[f.file].toFixed(7)} | ${b.score.toFixed(7)} | ${d.toExponential(2)} | ${b.firstMs.toFixed(1)} | ${b.medianMs.toFixed(1)}`)
}
console.log(`max abs score diff: ${maxDiff.toExponential(3)}`)
console.log(`pack files: ${readdirSync(PACK).join(', ')}`)
