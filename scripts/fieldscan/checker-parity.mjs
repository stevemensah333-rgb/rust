// Field Scan rust checker: browser vs Python parity on image files.
//
// Developer tool only; nothing here ships. It runs each image through the
// app's own browser path (the same functions the checker's Web Worker runs:
// decode with EXIF orientation, Pillow-bilinear resize, planar CHW / 255,
// then ONNX Runtime Web 1.22.0, 1 thread, WASM) with the committed package
// downloaded and hash-checked by the app's own downloader, in headless
// Chromium. It compares the raw scores and the 0.55 decisions with the Python
// reference (scripts/fieldscan/parity_reference.py: Pillow + onnxruntime CPU).
//
//   python3 -m venv /path/outside/repo/fs-venv
//   /path/outside/repo/fs-venv/bin/pip install onnxruntime numpy pillow
//   node scripts/fieldscan/checker-parity.mjs --python /path/outside/repo/fs-venv/bin/python \
//     --out /path/outside/repo/parity [image files...]
//
// Without image files it uses the committed procedural fixtures
// (e2e/fixtures/fieldscan). Raw scores appear only in this developer report;
// the app never shows or stores them.

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, extname, join, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'vite'

const argv = process.argv.slice(2)
const take = (k) => {
  const i = argv.indexOf(`--${k}`)
  if (i < 0 || !argv[i + 1]) throw new Error(`missing --${k}`)
  const v = argv[i + 1]
  argv.splice(i, 2)
  return resolve(v)
}
const PYTHON = take('python')
const OUT = take('out')
const REPO = resolve(new URL('../..', import.meta.url).pathname)
if (OUT === REPO || OUT.startsWith(`${REPO}/`)) throw new Error('--out must be outside the repository')
const FIXTURES = ['scene-480x360.png', 'scene-480x360.jpg', 'scene-exif6.jpg'].map((f) => join(REPO, 'e2e/fixtures/fieldscan', f))
const IMAGES = (argv.length ? argv : FIXTURES).map((p) => resolve(p))
if (new Set(IMAGES.map((p) => basename(p))).size !== IMAGES.length) throw new Error('image file names must be unique')

const contractSrc = readFileSync(join(REPO, 'src/fieldscan/contract.ts'), 'utf8')
const checker = contractSrc.slice(contractSrc.indexOf('export const FIELD_SCAN_RUST_CHECKER'), contractSrc.indexOf('export const ALLOWLISTED_MODELS'))
const VERSION = checker.match(/version: '([^']+)'/)[1]
const THRESHOLD = Number(checker.match(/decision: \{ threshold: ([\d.]+)/)[1])
const MODEL = join(REPO, 'public/fieldscan', VERSION, 'model.onnx')
mkdirSync(join(OUT, 'site'), { recursive: true })

// 1. Python reference.
const py = JSON.parse(execFileSync(PYTHON, ['-I', join(REPO, 'scripts/fieldscan/parity_reference.py'), '--model', MODEL, ...IMAGES], { maxBuffer: 256 * 1024 * 1024 }).toString())

// 2. Browser: the app's own modules, bundled for a plain page.
const entry = join(OUT, 'harness-entry.ts')
writeFileSync(
  entry,
  [
    `export { downloadPack } from '${REPO}/src/fieldscan/packLoader.ts'`,
    `export { startEngine } from '${REPO}/src/fieldscan/ortEngine.ts'`,
    `export { imageBytesToChw } from '${REPO}/src/fieldscan/pipeline.ts'`,
    `export { chwToModelInput } from '${REPO}/src/fieldscan/preprocess.ts'`,
    `export { decideOutcome } from '${REPO}/src/fieldscan/policy.ts'`,
    `export { FIELD_SCAN_RUST_CHECKER, runtimeAssets } from '${REPO}/src/fieldscan/contract.ts'`,
  ].join('\n'),
)
const bundle = await build({ configFile: false, logLevel: 'silent', publicDir: false, build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: () => 'h.mjs' } } })
const chunk = (Array.isArray(bundle) ? bundle[0] : bundle).output.find((o) => o.type === 'chunk')
writeFileSync(join(OUT, 'site', 'harness.mjs'), chunk.code)
writeFileSync(join(OUT, 'site', 'index.html'), '<!doctype html><title>parity</title>')

const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const file = path.startsWith('/fieldscan/') ? join(REPO, 'public', path) : join(OUT, 'site', path)
  if (!file.startsWith(join(REPO, 'public', 'fieldscan')) && !file.startsWith(join(OUT, 'site'))) return res.writeHead(403).end()
  try {
    const b = readFileSync(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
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
page.on('pageerror', (e) => console.log(`[page error] ${e.message}`))
page.setDefaultTimeout(120_000)
await page.goto(`${origin}/index.html`)
const timing = await page.evaluate(async () => {
  const h = await import('/harness.mjs')
  const t0 = performance.now()
  const got = await h.downloadPack({ pageHref: location.href })
  if (!got.ok) throw new Error(`download: ${got.reason}`)
  const [js, glue, wasm, model] = h.runtimeAssets(h.FIELD_SCAN_RUST_CHECKER).map((a) => got.files.get(a.path))
  const t1 = performance.now()
  const engine = await h.startEngine({ contract: h.FIELD_SCAN_RUST_CHECKER, js, glue, wasm, model })
  window.__fs = { h, engine }
  return { downloadMs: performance.now() - t0, initMs: performance.now() - t1 }
})
const before = requests.length
server.close() // inference must not need the network
const files = Object.fromEntries(IMAGES.map((p) => [basename(p), readFileSync(p).toString('base64')]))
const browserRuns = await page.evaluate(async (files) => {
  const { h, engine } = window.__fs
  const out = {}
  for (const [name, b64] of Object.entries(files)) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const input = await h.imageBytesToChw(bytes)
    if (!input.ok) {
      out[name] = { error: input.reason }
      continue
    }
    const t = performance.now()
    const run = await engine.run(h.chwToModelInput(input.chw))
    out[name] = { score: run.values[0], outcome: h.decideOutcome(run.values).kind, ms: performance.now() - t, chw: btoa(Array.from(input.chw, (v) => String.fromCharCode(v)).join('')), size: [input.width, input.height] }
  }
  await engine.dispose()
  return out
}, files)
const during = requests.length - before
await browser.close()
setTimeout(() => process.exit(0), 100).unref()

// 3. Compare.
const decide = (s) => (s >= THRESHOLD ? 'possible-corrosion' : 'no-obvious-corrosion')
const rows = []
for (const p of IMAGES) {
  const name = basename(p)
  const b = browserRuns[name]
  const r = py.results[name]
  if (!b || b.error || !r || r.error) {
    rows.push({ name, error: `browser ${b?.error ?? 'ok'}, python ${r?.error ?? 'ok'}` })
    continue
  }
  const bc = Buffer.from(b.chw, 'base64')
  const rc = Buffer.from(r.chw, 'base64')
  let maxIn = 0
  let sumIn = 0
  for (let i = 0; i < rc.length; i++) {
    const d = Math.abs(bc[i] - rc[i])
    maxIn = Math.max(maxIn, d)
    sumIn += d
  }
  rows.push({ name, size: b.size, python: r.score, browser: b.score, diff: Math.abs(b.score - r.score), pyDecision: decide(r.score), browserDecision: b.outcome, agree: decide(r.score) === b.outcome, inputMax: maxIn, inputMean: sumIn / rc.length, ms: b.ms })
}
const ok = rows.filter((r) => !r.error)
const report = {
  model: VERSION,
  threshold: THRESHOLD,
  browser: `Chromium ${chromium.name()} (headless)`,
  python: py.versions,
  downloadMs: timing.downloadMs,
  initMs: timing.initMs,
  requestsDuringInference: during,
  images: rows.length,
  compared: ok.length,
  decisionAgreement: `${ok.filter((r) => r.agree).length}/${ok.length}`,
  maxAbsScoreDiff: ok.reduce((m, r) => Math.max(m, r.diff), 0),
  rows,
}
writeFileSync(join(OUT, 'parity-report.json'), JSON.stringify(report, null, 2))
console.log(`model ${VERSION} | threshold ${THRESHOLD} | python ${JSON.stringify(py.versions)}`)
console.log(`download+verify ${timing.downloadMs.toFixed(0)} ms | session init ${timing.initMs.toFixed(0)} ms | requests during inference: ${during}`)
console.log('image | size | python score | browser score | abs diff | decisions agree | input max/mean diff (0-255) | ms')
for (const r of rows) {
  if (r.error) console.log(`${r.name} | ERROR ${r.error}`)
  else console.log(`${r.name} | ${r.size.join('x')} | ${r.python.toFixed(7)} | ${r.browser.toFixed(7)} | ${r.diff.toExponential(2)} | ${r.agree ? 'yes' : 'NO'} (${r.browserDecision}) | ${r.inputMax}/${r.inputMean.toFixed(4)} | ${r.ms.toFixed(1)}`)
}
console.log(`decision agreement ${report.decisionAgreement} | max abs score diff ${report.maxAbsScoreDiff.toExponential(3)} | report: ${join(OUT, 'parity-report.json')}`)
