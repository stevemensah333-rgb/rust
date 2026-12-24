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

// The landing hero stills (V3.2 G08): bundled WebP renders of the 3D coast,
// each at most 200 KB (scripts/render-hero.mjs writes them).
const heroes = readdirSync('dist/assets').filter((f) => /^hero-coast.*\.webp$/.test(f))
if (heroes.length === 0) failures.push('landing hero stills missing from dist/assets')
for (const f of heroes) check(`landing hero still ${f}`, statSync(join('dist/assets', f)).size, 200 * 1024 + 1)

// The optional Field Scan model pack (weights, runtime JS, WASM) must never be
// in the core outputs. The experimental demo (owner decision, 23 Dec 2026)
// ships only its small engine adapter, and only as a lazily loaded chunk: it
// must not be in the first-screen JS, and it must stay small enough that no
// runtime can be hiding in it. The runtime itself comes from the person's own
// locally imported, hash-verified pack.
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]))
}
const core = [...files('dist'), ...files('dist-single')]
const packFiles = core.filter((f) => /\.(onnx|wasm|ort)$/i.test(f) || /fieldscan-pack/.test(f))
console.log(`budget: optional Field Scan pack files in core outputs: ${packFiles.length} ${packFiles.length ? 'OVER' : 'ok'}`)
if (packFiles.length) failures.push(`Field Scan pack in core: ${packFiles.join(', ')}`)
const ENGINE = /InferenceSession/
const firstScreenEngine = [...jsFiles].filter((f) => ENGINE.test(readFileSync(join('dist', f.replace(/^\//, '')), 'utf8')))
console.log(`budget: Field Scan engine code in first-screen JS: ${firstScreenEngine.length} ${firstScreenEngine.length ? 'OVER' : 'ok'}`)
if (firstScreenEngine.length) failures.push(`Field Scan engine in first-screen JS: ${firstScreenEngine.join(', ')}`)
const ENGINE_CHUNK_LIMIT = 30 * 1024
const engineChunks = files('dist').filter((f) => f.endsWith('.js') && ENGINE.test(readFileSync(f, 'utf8')))
const bigEngine = engineChunks.filter((f) => statSync(f).size > ENGINE_CHUNK_LIMIT)
console.log(`budget: Field Scan demo engine chunk(s): ${engineChunks.map((f) => `${f} ${kb(statSync(f).size)}`).join(', ') || 'none'} (limit ${kb(ENGINE_CHUNK_LIMIT)} each) ${bigEngine.length ? 'OVER' : 'ok'}`)
if (bigEngine.length) failures.push(`Field Scan engine chunk too large (runtime bundled?): ${bigEngine.join(', ')}`)

if (failures.length) {
  console.error(`budget check failed: ${failures.join(', ')}`)
  process.exit(1)
}
