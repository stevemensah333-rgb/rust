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

if (failures.length) {
  console.error(`budget check failed: ${failures.join(', ')}`)
  process.exit(1)
}
