// Fails the build if a budget from CLAUDE.md is broken:
//   whole app under 5 MB; first-screen JS under 500 KB gzipped.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const MB5 = 5 * 1024 * 1024
const KB500 = 500 * 1024
const kb = (n) => `${(n / 1024).toFixed(1)} KB`

function dirSize(dir) {
  let total = 0
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const s = statSync(p)
    total += s.isDirectory() ? dirSize(p) : s.size
  }
  return total
}

const failures = []
const check = (label, value, limit) => {
  const ok = value < limit
  console.log(`budget: ${label}: ${kb(value)} / ${kb(limit)} ${ok ? 'ok' : 'OVER'}`)
  if (!ok) failures.push(label)
}

check('dist/ total', dirSize('dist'), MB5)
check('dist-single/rust-coast.html', statSync('dist-single/rust-coast.html').size, MB5)

const html = readFileSync('dist/index.html', 'utf8')
const jsFiles = new Set()
for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g)) jsFiles.add(m[1])
for (const m of html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+\.js)"/g)) jsFiles.add(m[1])
if (jsFiles.size === 0) failures.push('no entry JS found in dist/index.html')
let gz = 0
for (const f of jsFiles) gz += gzipSync(readFileSync(join('dist', f.replace(/^\//, '')))).length
check('first-screen JS (gzipped)', gz, KB500)

// The optional Field Scan model pack (weights, runtime, WASM) must never be in
// the core outputs, and the gated model code must not be bundled into them.
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]))
}
const core = [...files('dist'), ...files('dist-single')]
const packFiles = core.filter((f) => /\.(onnx|wasm|ort)$/i.test(f) || /fieldscan-pack/.test(f))
console.log(`budget: optional Field Scan pack files in core outputs: ${packFiles.length} ${packFiles.length ? 'OVER' : 'ok'}`)
if (packFiles.length) failures.push(`Field Scan pack in core: ${packFiles.join(', ')}`)
const bundled = core.filter((f) => /\.(js|html)$/.test(f) && /corrosion_score|InferenceSession/.test(readFileSync(f, 'utf8')))
console.log(`budget: gated Field Scan model code in core bundles: ${bundled.length} ${bundled.length ? 'OVER' : 'ok'}`)
if (bundled.length) failures.push(`Field Scan model code bundled: ${bundled.join(', ')}`)

if (failures.length) {
  console.error(`budget check failed: ${failures.join(', ')}`)
  process.exit(1)
}
