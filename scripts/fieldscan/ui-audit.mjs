// HISTORICAL (v1, 23 Dec 2026). The app no longer imports or runs v1 (owner
// decisions, 25 Dec 2026); this script targets the removed v1 flow and is kept
// only as the record behind docs/fieldscan-model-v1.md. For the shipped rust
// checker use scripts/fieldscan/checker-parity.mjs.
// Field Scan final integration audit (developer tool, not shipped).
//
// Drives the BUILT app (dist/ and dist-single/) in Chromium with the real
// private demo pack, installed through the real "Your data" panel, and real
// image files chosen through the real Field Scan photo input. Nothing is
// mocked. It checks, per input:
//   - the line the interface shows equals the decision the locked 0.98 policy
//     gives for the native onnxruntime-node score on the Pillow reference;
//   - the browser score computed by the app's own modules (the same verified
//     pack read back from the app's IndexedDB) matches the native score;
// and records latencies, every network request, what is stored afterwards
// (IndexedDB, Cache Storage, local/session storage), offline reuse, a damaged
// pack, removal, and the file:// build (demo and manual workflow).
//
//   npm run build
//   python3 -I scripts/fieldscan/make_audit_images.py /path/outside/repo/img
//   node scripts/fieldscan/ui-audit.mjs --pack /path/to/demo-pack \
//     --ort /path/to/node_modules (with onnxruntime-node@1.22.0) \
//     --images /path/outside/repo/img --out /path/outside/repo/audit
//
// The weights stay outside the repository; results go to --out.

import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import { build } from 'vite'

const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`)
  if (i < 0 || !process.argv[i + 1]) throw new Error(`missing --${k}`)
  return resolve(process.argv[i + 1])
}
const PACK = arg('pack'), ORT = arg('ort'), IMAGES = arg('images'), OUT = arg('out')
const REPO = resolve(new URL('../..', import.meta.url).pathname)
for (const p of [OUT, IMAGES, PACK]) if (p.startsWith(REPO)) throw new Error(`${p} must be outside the repository`)
mkdirSync(OUT, { recursive: true })
const THRESHOLD = 0.98 // locked V1_DEMO_POLICY threshold (src/fieldscan/policy.ts)
const LINES = { 'possible-corrosion': 'Possible corrosion — look for surface changes.', abstain: 'I can’t tell reliably from this image. Use your own observation.' }
const log = []
const say = (s) => { console.log(s); log.push(s) }
const failures = []
const check = (ok, what) => { if (!ok) failures.push(what); say(`${ok ? 'PASS' : 'FAIL'} ${what}`) }

// ---------- inputs and native reference ----------
const FIX = join(REPO, 'e2e/fixtures/fieldscan')
const inputs = [
  ...JSON.parse(readFileSync(join(FIX, 'manifest.json'), 'utf8')).fixtures.map((f) => ({ name: f.file, path: join(FIX, f.file), ref: gunzipSync(readFileSync(join(FIX, `${f.file}.ref.bin.gz`))) })),
  ...readdirSync(IMAGES).filter((n) => /\.(png|jpe?g)$/.test(n)).sort().map((n) => ({ name: n, path: join(IMAGES, n), ref: readFileSync(join(IMAGES, `${n}.ref.bin`)) })),
]
const ortNode = createRequire(join(ORT, 'x.js'))('onnxruntime-node')
const nativeSession = await ortNode.InferenceSession.create(join(PACK, 'fieldscan_v1_weight_fp16.onnx'))
for (const i of inputs) {
  const out = await nativeSession.run({ image: new ortNode.Tensor('float32', Float32Array.from(i.ref, (v) => v / 255), [1, 3, 160, 160]) })
  i.native = out.corrosion_score.data[0]
  i.expected = i.native >= THRESHOLD ? 'possible-corrosion' : 'abstain'
}
await nativeSession.release()

// ---------- the app's own modules, bundled for a same-origin import ----------
const entry = join(OUT, 'audit-entry.ts')
writeFileSync(entry, [
  `export { loadStoredPack } from '${REPO}/src/fieldscan/packStore.ts'`,
  `export { startEngine } from '${REPO}/src/fieldscan/ortEngine.ts'`,
  `export { imageBytesToChw } from '${REPO}/src/fieldscan/pipeline.ts'`,
  `export { chwToModelInput } from '${REPO}/src/fieldscan/preprocess.ts'`,
  `export { FIELD_SCAN_V1_FP16 } from '${REPO}/src/fieldscan/contract.ts'`,
].join('\n'))
const bundle = await build({ configFile: false, logLevel: 'silent', publicDir: false, build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: () => 'h.mjs' } } })
const harness = (Array.isArray(bundle) ? bundle[0] : bundle).output.find((o) => o.type === 'chunk').code

// ---------- static server for dist/ (+ the audit harness, outside dist) ----------
const DIST = join(REPO, 'dist')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === '/__audit/harness.mjs') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(harness)
  const p = join(DIST, path === '/' ? 'index.html' : path)
  if (!p.startsWith(DIST) || !existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4319, '127.0.0.1', r))
const ORIGIN = 'http://127.0.0.1:4319'

const browser = await chromium.launch()
say(`Chromium ${browser.version()}`)
const packFiles = readdirSync(PACK).map((n) => join(PACK, n))

function watch(page, sink) {
  page.on('request', (r) => sink.push({ url: r.url(), method: r.method(), body: r.postDataBuffer()?.length ?? 0 }))
  page.on('pageerror', (e) => sink.push({ error: e.message }))
}

async function installPack(page) {
  await page.goto(`${page.__base}#/data`)
  await page.locator('.data-demo').waitFor()
  await page.getByLabel('Turn on the experimental AI demo on this device').check()
  await page.locator('.data-demo[data-demo-state="no-files"]').waitFor()
  const t = Date.now()
  await page.locator('.data-demo input[type=file]').setInputFiles(packFiles)
  await page.locator('.data-demo[data-demo-state="ready"]').waitFor({ timeout: 60_000 })
  return Date.now() - t
}

async function askFor(page, input) {
  await page.goto(`${page.__base}#/explore`)
  await page.goto(`${page.__base}#/field-scan?task=field%3Avisible-corrosion`)
  await page.getByLabel('I will add a photo too').check()
  await page.locator('.fs-photo input[type=file]').setInputFiles(input.path)
  const demo = page.locator('[data-demo-suggestion]')
  await demo.waitFor()
  await demo.getByLabel('Yes, it is metal').check()
  const t = Date.now()
  await demo.getByRole('button', { name: 'Ask for a suggestion' }).click()
  const result = demo.locator('.fs-demo-result')
  await result.waitFor({ timeout: 60_000 })
  return { ms: Date.now() - t, shown: await result.getAttribute('data-suggestion'), text: (await result.textContent()).trim(), visible: await demo.innerText() }
}

async function storageDump(page) {
  return page.evaluate(async () => {
    const out = { dbs: {}, caches: {}, local: Object.keys(localStorage), session: Object.keys(sessionStorage) }
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result) })
      out.dbs[name] = {}
      for (const s of db.objectStoreNames) {
        const rows = await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result) })
        out.dbs[name][s] = JSON.stringify(rows, (k, v) => (v instanceof ArrayBuffer ? `<ArrayBuffer ${v.byteLength}>` : ArrayBuffer.isView(v) ? `<View ${v.byteLength}>` : v instanceof Blob ? `<Blob ${v.size}>` : v))
      }
      db.close()
    }
    for (const k of await caches.keys()) out.caches[k] = (await (await caches.open(k)).keys()).map((r) => r.url)
    return out
  })
}

const results = []

// ================= PWA (http, dist/) =================
{
  const context = await browser.newContext()
  const page = await context.newPage()
  page.__base = `${ORIGIN}/`
  const net = []
  watch(page, net)
  await page.goto(page.__base)
  await page.evaluate(() => navigator.serviceWorker.ready)
  const importMs = await installPack(page)
  say(`PWA: pack import + SHA-256 check through Your data: ${importMs} ms`)

  // Score parity: app modules, pack read back from the app's own IndexedDB.
  const files = Object.fromEntries(inputs.map((i) => [i.name, readFileSync(i.path).toString('base64')]))
  const parity = await page.evaluate(async (files) => {
    const h = await import('/__audit/harness.mjs')
    const t0 = performance.now()
    const stored = await h.loadStoredPack(undefined, h.FIELD_SCAN_V1_FP16)
    if (!stored.ok) throw new Error(stored.reason)
    const t1 = performance.now()
    const engine = await h.startEngine(stored.pack)
    const t2 = performance.now()
    const out = {}
    for (const [name, b64] of Object.entries(files)) {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const tp = performance.now()
      const input = await h.imageBytesToChw(bytes)
      const prepMs = performance.now() - tp
      if (!input.ok) throw new Error(`${name}: ${input.reason}`)
      const times = []
      let run
      for (let k = 0; k < 7; k++) { const t = performance.now(); run = await engine.run(h.chwToModelInput(input.chw)); times.push(performance.now() - t) }
      out[name] = { score: run.values[0], prepMs, firstMs: times[0], medianMs: times.slice().sort((a, b) => a - b)[3], w: input.width, h: input.height }
    }
    await engine.dispose()
    return { out, verifyMs: t1 - t0, initMs: t2 - t1 }
  }, files)
  say(`PWA: stored-pack re-verify ${parity.verifyMs.toFixed(0)} ms; ONNX Runtime Web session init ${parity.initMs.toFixed(0)} ms`)

  // Real interface, one input at a time.
  for (const i of inputs) {
    const before = net.length
    const ui = await askFor(page, i)
    const during = net.slice(before).filter((r) => r.url && !r.url.startsWith(ORIGIN) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'))
    const b = parity.out[i.name]
    const row = { build: 'pwa', name: i.name, native: i.native, browser: b.score, diff: Math.abs(b.score - i.native), expected: i.expected, shown: ui.shown, uiMs: ui.ms, prepMs: b.prepMs, firstMs: b.firstMs, medianMs: b.medianMs, offOrigin: during.length }
    results.push(row)
    check(ui.shown === i.expected && ui.text === LINES[i.expected], `PWA ${i.name}: shows "${ui.shown}" (native ${i.native.toFixed(6)} → ${i.expected})`)
    check(row.diff < 1e-4, `PWA ${i.name}: browser ${b.score.toFixed(7)} vs native ${i.native.toFixed(7)} (|Δ| ${row.diff.toExponential(2)})`)
    check(!/\d+\s*%|0\.\d{2,}|\bclean\b(?! or safe)|\bsafe\b(?!\.)/.test(ui.visible.replace('never says something is clean or safe', '')), `PWA ${i.name}: no score, percentage, clean or safe claim on screen`)
  }

  // Note saved after a suggestion: only the learner's words.
  await page.getByLabel('Describe it in your own words').fill('AUDIT: grey surface with orange patches.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await page.getByText(/It counts for “Spot visible corrosion”/).waitFor()

  // Offline: reload from the service worker and ask again.
  await context.setOffline(true)
  const off = await context.newPage()
  off.__base = page.__base
  const offNet = []
  watch(off, offNet)
  const offInput = inputs.find((i) => i.name === 'scene-exif6.jpg')
  const offUi = await askFor(off, offInput)
  check(offUi.shown === offInput.expected, `PWA offline reload: ${offInput.name} shows "${offUi.shown}" in ${offUi.ms} ms (first ask in a new page, includes re-verify and init)`)
  const offAgain = await askFor(off, inputs.find((i) => i.name === 'scene-480x360.png'))
  say(`PWA offline second ask (new photo, same page): ${offAgain.ms} ms`)
  check(!offNet.some((r) => r.error), 'PWA offline: no page errors')
  await off.close()
  await context.setOffline(false)

  // What was sent and what was stored.
  const offOrigin = net.filter((r) => r.url && !r.url.startsWith(ORIGIN) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'))
  check(offOrigin.length === 0, `PWA: no request left the origin (${net.filter((r) => r.url).length} requests total)`)
  check(!net.some((r) => r.url && r.body > 0), 'PWA: no request carried a body (no upload of any photo, score or file)')
  const dump = await storageDump(page)
  writeFileSync(join(OUT, 'storage-pwa.json'), JSON.stringify(dump, null, 2))
  const app = JSON.stringify(dump.dbs['rust-coast'] ?? {})
  check(!/possible-corrosion|abstain|corrosion_score|Possible corrosion|can’t tell|data:image|blob:/.test(app), 'PWA: rust-coast database holds no AI answer, score or image')
  check(app.includes('\\"photo\\":null') && app.includes('\\"classification\\":null'), 'PWA: saved field note keeps photo: null and classification: null')
  const demoFiles = dump.dbs['rust-coast-fieldscan-demo']?.files ?? ''
  const sizes = inputs.map((i) => readFileSync(i.path).length)
  check(!sizes.some((s) => demoFiles.includes(`<ArrayBuffer ${s}>`)) && (demoFiles.match(/"path"/g) ?? []).length === 4, 'PWA: demo database holds exactly the 4 allowlisted runtime and model files (manifest checked, not stored) and no photo')
  check(!/score|suggest|photo/i.test(dump.dbs['rust-coast-fieldscan-demo']?.meta ?? ''), 'PWA: demo meta holds only the opt-in and install record')
  check(!Object.values(dump.caches).flat().some((u) => /blob:|fieldscan_v1|\.onnx|ort-wasm|\.jpe?g$|\.png$/.test(u) && !/icon|apple-touch|pwa-/.test(u)), 'PWA: Cache Storage holds no pack file and no photo')
  say(`PWA: localStorage keys ${JSON.stringify(dump.local)}, sessionStorage keys ${JSON.stringify(dump.session)}`)

  // Damaged pack, then removal.
  await page.evaluate(() => new Promise((resolve) => {
    const q = indexedDB.open('rust-coast-fieldscan-demo')
    q.onsuccess = () => {
      const tx = q.result.transaction('files', 'readwrite'); const s = tx.objectStore('files')
      const g = s.get('fieldscan_v1_weight_fp16.onnx')
      g.onsuccess = () => { const b = new Uint8Array(g.result.data.slice(0)); b[4096] ^= 1; s.put({ ...g.result, data: b.buffer }) }
      tx.oncomplete = () => resolve()
    }
  }))
  const damaged = await askFor(page, inputs[0])
  check(damaged.shown === 'error' || /did not pass their check/.test(damaged.text), `PWA damaged model file (1 bit flipped): refused — "${damaged.text}"`)
  await page.goto(`${page.__base}#/data`)
  await page.getByRole('button', { name: 'Remove the demo files' }).click()
  await page.locator('.data-demo[data-demo-state="no-files"], .data-demo[data-demo-state="off"]').first().waitFor()
  const left = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('rust-coast-fieldscan-demo'); q.onsuccess = () => { const c = q.result.transaction('files').objectStore('files').count(); c.onsuccess = () => r(c.result) } }))
  check(left === 0, `PWA: removal leaves ${left} stored pack files`)
  await context.close()
}

// ================= Portable file:// build =================
{
  const SINGLE = `file://${join(REPO, 'dist-single/rust-coast.html')}`
  const context = await browser.newContext()
  const page = await context.newPage()
  page.__base = SINGLE
  const net = []
  watch(page, net)
  await page.goto(SINGLE)
  const importMs = await installPack(page)
  say(`file://: pack import + SHA-256 check: ${importMs} ms`)
  for (const i of inputs) {
    const ui = await askFor(page, i)
    results.push({ build: 'file', name: i.name, native: i.native, expected: i.expected, shown: ui.shown, uiMs: ui.ms })
    check(ui.shown === i.expected, `file:// ${i.name}: shows "${ui.shown}" (expected ${i.expected}) in ${ui.ms} ms`)
  }
  const remote = net.filter((r) => r.url && !/^(file|blob|data):/.test(r.url))
  check(remote.length === 0, `file://: ${remote.length} non-local requests (${net.filter((r) => r.url).length} total)`)
  check(!net.some((r) => r.error), 'file://: no page errors')
  await context.close()

  // Manual workflow with the demo off (a fresh profile).
  const manual = await browser.newContext()
  const m = await manual.newPage()
  await m.goto(`${SINGLE}#/field-scan?task=field%3Avisible-corrosion`)
  check((await m.locator('[data-demo-suggestion]').count()) === 0, 'file:// manual: no AI block when the demo is off')
  await m.getByLabel('Describe it in your own words').fill('AUDIT: brown flakes on a bike chain.')
  await m.getByLabel('I can see rust or other corrosion').check()
  await m.getByRole('button', { name: 'Save to notebook' }).click()
  await m.getByText(/It counts for “Spot visible corrosion”/).waitFor()
  await m.goto(`${SINGLE}#/student`)
  const shown = await m.getByTestId('notebook-field-notes').getByText('AUDIT: brown flakes on a bike chain.').waitFor({ timeout: 15_000 }).then(() => true, () => false)
  check(shown, 'file:// manual: the note is saved and shown in the Notebook')
  check(/0 of 6/.test(await m.locator('.shell-progress').first().innerText()), 'file:// manual: official progress still 0 of 6 after a field note')
  await manual.close()
}

await browser.close()
server.close()

// ---------- report ----------
const pwa = results.filter((r) => r.build === 'pwa')
const ui = results.map((r) => r.uiMs).sort((a, b) => a - b)
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]
say('\ninput | native | browser | |Δ| | expected | shown(PWA) | ask→answer ms (PWA) | decode+resize ms | run first/median ms')
for (const r of pwa) say(`${r.name} | ${r.native.toFixed(6)} | ${r.browser.toFixed(6)} | ${r.diff.toExponential(2)} | ${r.expected} | ${r.shown} | ${r.uiMs} | ${r.prepMs.toFixed(1)} | ${r.firstMs.toFixed(1)}/${r.medianMs.toFixed(1)}`)
say(`max |Δ| ${Math.max(...pwa.map((r) => r.diff)).toExponential(3)}; max native score ${Math.max(...pwa.map((r) => r.native)).toFixed(4)} (threshold ${THRESHOLD})`)
say(`ask→answer in the interface: median ${med(ui)} ms, max ${ui.at(-1)} ms over ${ui.length} asks`)
say(`\n${failures.length === 0 ? 'ALL CHECKS PASSED' : `${failures.length} FAILED:\n${failures.join('\n')}`}`)
writeFileSync(join(OUT, 'ui-audit.json'), JSON.stringify({ results, failures }, null, 2))
writeFileSync(join(OUT, 'ui-audit.log'), log.join('\n'))
process.exitCode = failures.length ? 1 : 0 // no process.exit(): onnxruntime-node aborts if torn down mid-exit
