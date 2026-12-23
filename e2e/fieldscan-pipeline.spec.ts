// Field Scan v1 preprocessing in a real browser: decode (with EXIF
// orientation), resize like Pillow BILINEAR, planar CHW. Compared with the
// Pillow reference made by scripts/fieldscan/make_fixtures.py from procedural
// images (no photographs). No model runs here; inference stays disabled.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'

const DIR = resolve('e2e/fixtures/fieldscan')
let harness = ''

test.beforeAll(async () => {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    publicDir: false,
    build: { write: false, minify: false, lib: { entry: resolve('src/fieldscan/pipeline.ts'), formats: ['iife'], name: 'RustCoastFieldScan', fileName: () => 'fieldscan.js' } },
  })
  const result = Array.isArray(out) ? out[0] : out
  const chunk = 'output' in result ? result.output.find((o) => o.type === 'chunk') : undefined
  if (!chunk || chunk.type !== 'chunk') throw new Error('harness build failed')
  harness = chunk.code
})

async function open(page: Page) {
  await page.setContent('<!doctype html><title>Field Scan preprocessing</title>')
  await page.addScriptTag({ content: harness })
}

type Out = { ok: true; width: number; height: number; chw: number[] } | { ok: false; reason: string }

async function run(page: Page, bytes: Uint8Array): Promise<Out> {
  return page.evaluate(async (b64) => {
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    // @ts-expect-error harness global
    const r = await window.RustCoastFieldScan.imageBytesToChw(bytes)
    return r.ok ? { ok: true, width: r.width, height: r.height, chw: Array.from(r.chw as Uint8Array) } : { ok: false, reason: r.reason }
  }, Buffer.from(bytes).toString('base64'))
}

function diff(a: number[], b: Uint8Array) {
  let max = 0
  let sum = 0
  for (let i = 0; i < b.length; i++) {
    const d = Math.abs((a[i] ?? -999) - (b[i] ?? 0))
    if (d > max) max = d
    sum += d
  }
  return { max, mean: sum / b.length }
}

const file = (n: string) => new Uint8Array(readFileSync(resolve(DIR, n)))
const ref = (n: string) => new Uint8Array(gunzipSync(readFileSync(resolve(DIR, `${n}.ref.bin.gz`))))

test('PNG: the browser model input matches Pillow exactly', async ({ page }) => {
  await open(page)
  const r = await run(page, file('scene-480x360.png'))
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect([r.width, r.height]).toEqual([480, 360])
  expect(r.chw.length).toBe(3 * 160 * 160)
  expect(diff(r.chw, ref('scene-480x360.png'))).toEqual({ max: 0, mean: 0 })
})

test('JPEG: decoders may differ a little; the input stays within a small bound', async ({ page }, info) => {
  await open(page)
  const r = await run(page, file('scene-480x360.jpg'))
  expect(r.ok).toBe(true)
  if (!r.ok) return
  const d = diff(r.chw, ref('scene-480x360.jpg'))
  info.annotations.push({ type: 'jpeg-diff', description: `max ${d.max}, mean ${d.mean.toFixed(4)} (0..255 scale)` })
  expect(d.max).toBeLessThanOrEqual(4)
  expect(d.mean).toBeLessThanOrEqual(0.5)
})

test('EXIF orientation is applied before resizing', async ({ page }, info) => {
  await open(page)
  const r = await run(page, file('scene-exif6.jpg'))
  expect(r.ok).toBe(true)
  if (!r.ok) return
  // Stored 360 x 480 sideways; upright it is 480 x 360 like the original scene.
  expect([r.width, r.height]).toEqual([480, 360])
  const upright = diff(r.chw, ref('scene-exif6.jpg'))
  info.annotations.push({ type: 'exif-diff', description: `max ${upright.max}, mean ${upright.mean.toFixed(4)}` })
  expect(upright.max).toBeLessThanOrEqual(4)
  expect(upright.mean).toBeLessThanOrEqual(0.5)
  // Turned upright, it is the same scene as the unrotated original.
  expect(diff(r.chw, ref('scene-480x360.jpg')).mean).toBeLessThan(1)
})

test('broken or unsupported images are refused, never guessed', async ({ page }) => {
  await open(page)
  const jpg = file('scene-480x360.jpg')
  const truncated = jpg.slice(0, 2000)
  const r1 = await run(page, truncated)
  // A cut-off JPEG may decode partly in some browsers; it must never throw.
  expect(typeof r1.ok).toBe('boolean')
  const png = file('scene-480x360.png').slice()
  png.fill(0, 40, 4000) // corrupt the compressed data
  expect(await run(page, png)).toEqual({ ok: false, reason: 'decode-failed' })
  expect(await run(page, new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toEqual({ ok: false, reason: 'unsupported-format' })
})
