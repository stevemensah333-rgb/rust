// Renames the single-file build to rust-coast.html and checks it really is
// self-contained: one file, no external scripts, styles or URLs.
import { readdirSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist-single'
renameSync(join(dir, 'index.html'), join(dir, 'rust-coast.html'))

const fail = (msg) => {
  console.error(`finish-single: ${msg}`)
  process.exit(1)
}

const files = readdirSync(dir)
if (files.length !== 1) fail(`expected only rust-coast.html in ${dir}/, found: ${files.join(', ')}`)

const html = readFileSync(join(dir, 'rust-coast.html'), 'utf8')
if (/<script[^>]*\ssrc=/i.test(html)) fail('found an external <script src>')
if (/<link[^>]*rel=["']?stylesheet[^>]*href=/i.test(html)) fail('found an external stylesheet link')
if (/\s(?:src|href)=["']?https?:\/\//i.test(html)) fail('found an http(s) URL in a src or href')

console.log(`finish-single: ${dir}/rust-coast.html is self-contained`)
