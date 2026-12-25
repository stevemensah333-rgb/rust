// HISTORICAL (v1, 23 Dec 2026). The app no longer imports or runs v1 (owner
// decisions, 25 Dec 2026); this script targets the removed v1 flow and is kept
// only as the record behind docs/fieldscan-model-v1.md. For the shipped rust
// checker use scripts/fieldscan/checker-parity.mjs.
// Field Scan experimental demo: assemble the local pack folder a person
// imports in Your data → This device → Experimental AI demo.
//
// Developer/owner tool only. The weights and runtime are NOT in this
// repository and must not be committed or published (weight provenance is
// unresolved). Point the script at local copies:
//
//   node scripts/fieldscan/make-demo-pack.mjs \
//     --model /path/to/fieldscan_v1_weight_fp16.onnx \
//     --ort   /path/to/node_modules/onnxruntime-web/dist   (version 1.22.0)
//     --out   /path/outside/the/repo/rust_coast_fieldscan_v1_demo_pack
//
// Every file is checked against the allowlisted size and SHA-256 in
// src/fieldscan/contract.ts before it is copied; a mismatch stops the script.
// The folder gets the four pack files and a manifest.json.

import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`)
  if (i < 0 || !process.argv[i + 1]) throw new Error(`missing --${k}`)
  return resolve(process.argv[i + 1])
}
const MODEL = arg('model')
const ORT = arg('ort')
const OUT = arg('out')
const REPO = resolve(new URL('../..', import.meta.url).pathname)
if (OUT === REPO || OUT.startsWith(`${REPO}/`)) throw new Error('--out must be outside the repository')

// Read the allowlist from the contract source, so this script cannot drift from it.
const src = readFileSync(join(REPO, 'src/fieldscan/contract.ts'), 'utf8')
const asset = (path) => {
  const m = src.match(new RegExp(`path: '${path.replace(/\./g, '\\.')}', sha256: '([0-9a-f]{64})', bytes: ([0-9_]+)`))
  if (!m) throw new Error(`no allowlist entry for ${path}`)
  return { path, sha256: m[1], bytes: Number(m[2].replace(/_/g, '')) }
}
const model = asset('fieldscan_v1_weight_fp16.onnx')
const js = asset('ort.wasm.min.mjs')
const glue = asset('ort-wasm-simd-threaded.mjs')
const wasm = asset('ort-wasm-simd-threaded.wasm')

const sources = [
  [js, join(ORT, js.path)],
  [glue, join(ORT, glue.path)],
  [wasm, join(ORT, wasm.path)],
  [model, MODEL],
]
mkdirSync(OUT, { recursive: true })
for (const [a, from] of sources) {
  const bytes = readFileSync(from)
  const hex = createHash('sha256').update(bytes).digest('hex')
  if (bytes.length !== a.bytes || hex !== a.sha256) throw new Error(`${from} does not match the allowlisted ${a.path} (${bytes.length} bytes, ${hex})`)
  copyFileSync(from, join(OUT, a.path))
  console.log(`ok  ${a.path}  ${a.bytes} bytes  ${a.sha256}`)
}
const manifest = {
  manifestVersion: 1,
  modelId: src.match(/id: '(fieldscan-v1-fp16)'/)[1],
  modelVersion: src.match(/version: '(1\.0\.0-experimental)'/)[1],
  runtime: { package: 'onnxruntime-web', version: src.match(/package: 'onnxruntime-web',\s+version: '([^']+)'/)[1] },
  files: [js, glue, wasm, model],
}
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
const total = sources.reduce((n, [a]) => n + a.bytes, 0)
console.log(`pack: ${total} bytes (${(total / 1e6).toFixed(2)} MB) in ${OUT}`)
console.log('Do not commit or publish this folder.')
