// Fails the build if a budget from AGENTS.md is broken:
//   core app under 5 MB (dist/ without the optional rust checker package);
//   portable file under 5 MB; first-screen JS under 500 KB gzipped;
//   optional rust checker package at most 15,000,000 bytes, kept separate.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

const MB5 = 5 * 1024 * 1024
const KB500 = 500 * 1024
const kb = (n) => `${(n / 1024).toFixed(1)} KB`

const FIELDSCAN_DIR = join('dist', 'fieldscan')

function dirSize(dir, skip = null) {
  let total = 0
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (p === skip) continue
    const s = statSync(p)
    total += s.isDirectory() ? dirSize(p, skip) : s.size
  }
  return total
}

const failures = []
const check = (label, value, limit) => {
  const ok = value < limit
  console.log(`budget: ${label}: ${kb(value)} / ${kb(limit)} ${ok ? 'ok' : 'OVER'}`)
  if (!ok) failures.push(label)
}

check('dist/ core total (without the optional dist/fieldscan/ package)', dirSize('dist', FIELDSCAN_DIR), MB5)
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

// The optional Field Scan rust checker (owner decisions, 25 Dec 2026) is
// served from dist/fieldscan/<version>/ and downloaded only when a learner
// taps Download. It is measured on its own against the 15,000,000-byte
// limit, must match the allowlisted contract byte for byte, and must never be
// in the core: not elsewhere in dist/, not in the service-worker precache,
// not in the first-screen JS and not in the portable single file.
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]))
}
const contractSrc = readFileSync('src/fieldscan/contract.ts', 'utf8')
const checker = contractSrc.slice(contractSrc.indexOf('export const FIELD_SCAN_RUST_CHECKER'), contractSrc.indexOf('export const ALLOWLISTED_MODELS'))
const version = checker.match(/version: '([^']+)'/)[1]
const assets = [...checker.matchAll(/\{ path: '([^']+)', sha256: '([0-9a-f]{64})', bytes: ([\d_]+) \}/g)].map((m) => ({ path: m[1], sha256: m[2], bytes: Number(m[3].replaceAll('_', '')) }))
const PACK_LIMIT = Number(contractSrc.match(/OPTIONAL_PACK_TARGET_BYTES = ([\d_]+)/)[1].replaceAll('_', ''))
const packDir = join(FIELDSCAN_DIR, version)
const packOnDisk = existsSync(packDir) ? files(packDir).map((f) => relative(packDir, f).split(sep).join('/')).sort() : []
const want = assets.map((a) => a.path).sort()
if (JSON.stringify(packOnDisk) !== JSON.stringify(want)) failures.push(`rust checker package files differ from the contract: ${packOnDisk.join(', ') || 'none'}`)
let packTotal = 0
for (const a of assets) {
  const p = join(packDir, a.path)
  if (!existsSync(p)) continue
  const b = readFileSync(p)
  packTotal += b.length
  if (b.length !== a.bytes || createHash('sha256').update(b).digest('hex') !== a.sha256) failures.push(`rust checker file ${a.path} does not match the contract`)
}
const packOk = packTotal <= PACK_LIMIT
console.log(`budget: optional rust checker package (${packDir}, ${assets.length} files verified): ${packTotal} / ${PACK_LIMIT} bytes ${packOk ? 'ok' : 'OVER'}`)
if (!packOk) failures.push('rust checker package over 15,000,000 bytes')
const strays = files('dist').filter((f) => !f.startsWith(FIELDSCAN_DIR + sep) && (/\.(onnx|wasm|ort)$/i.test(f) || /fieldscan-pack|ort-wasm/.test(f)))
const otherFolders = existsSync(FIELDSCAN_DIR) ? readdirSync(FIELDSCAN_DIR).filter((d) => d !== version) : []
console.log(`budget: rust checker files outside ${packDir}: ${strays.length + otherFolders.length} ${strays.length + otherFolders.length ? 'OVER' : 'ok'}`)
if (strays.length || otherFolders.length) failures.push(`rust checker files in the core: ${[...strays, ...otherFolders].join(', ')}`)
const single = readdirSync('dist-single')
const singleOk = single.length === 1 && single[0] === 'rust-coast.html'
console.log(`budget: portable single file holds only rust-coast.html: ${singleOk ? 'ok' : `OVER (${single.join(', ')})`}`)
if (!singleOk) failures.push('dist-single/ must contain only rust-coast.html')
const sw = existsSync('dist/sw.js') ? readFileSync('dist/sw.js', 'utf8') : ''
const precache = [...files('dist').filter((f) => /^(sw|workbox-[^/]+)\.js$/.test(relative('dist', f)))].map((f) => readFileSync(f, 'utf8')).join('\n')
const inPrecache = /fieldscan\/|\.onnx|ort-wasm|model_manifest/.test(precache)
console.log(`budget: rust checker in the service-worker precache: ${inPrecache ? 'OVER' : 'ok'}${sw ? '' : ' (no dist/sw.js found)'}`)
if (!sw) failures.push('dist/sw.js missing')
if (inPrecache) failures.push('rust checker referenced by the service worker')
// The engine (runtime adapter and worker) only arrives by a dynamic import after "Check this photo".
const ENGINE = /InferenceSession|new Worker\(/
const firstScreenEngine = [...jsFiles].filter((f) => ENGINE.test(readFileSync(join('dist', f.replace(/^\//, '')), 'utf8')))
console.log(`budget: Field Scan engine code in first-screen JS: ${firstScreenEngine.length} ${firstScreenEngine.length ? 'OVER' : 'ok'}`)
if (firstScreenEngine.length) failures.push(`Field Scan engine in first-screen JS: ${firstScreenEngine.join(', ')}`)
const ENGINE_CHUNK_LIMIT = 60 * 1024
const engineChunks = files('dist').filter((f) => !f.startsWith(FIELDSCAN_DIR + sep) && f.endsWith('.js') && ENGINE.test(readFileSync(f, 'utf8')))
const bigEngine = engineChunks.filter((f) => statSync(f).size > ENGINE_CHUNK_LIMIT)
console.log(`budget: rust checker engine chunk(s): ${engineChunks.map((f) => `${f} ${kb(statSync(f).size)}`).join(', ') || 'none'} (limit ${kb(ENGINE_CHUNK_LIMIT)} each, so no runtime is bundled) ${bigEngine.length ? 'OVER' : 'ok'}`)
if (bigEngine.length) failures.push(`rust checker engine chunk too large (runtime bundled?): ${bigEngine.join(', ')}`)

if (failures.length) {
  console.error(`budget check failed: ${failures.join(', ')}`)
  process.exit(1)
}
