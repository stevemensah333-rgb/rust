// Renders the landing page's hero still (V3.2 G08) from the real coast world.
// Developer tool only: run it by hand after the coast world or the landing's
// 3D framing changes, then commit the two WebP files it writes.
//
//   node scripts/render-hero.mjs
//
// It starts this project's Vite dev server in-process on a free local port,
// opens the real landing page in Playwright Chromium with the 3D view chosen
// and reduced motion on (one still frame, no bobbing or parallax), pins the
// scene's stage to the 3D camera's break-even aspect (1.2 / 0.74, see
// CoastScene3D.tsx) with transparent backgrounds, and screenshots only the
// canvas. Chromium's own encoder turns that into WebP with transparency.
// Every request that is not this local server is blocked, so it needs no
// network. It refuses to run on a software WebGL renderer, which would draw
// the light world without shadows.
//
// Output (both the same frame, so either lines up with the live 3D scene):
//   src/assets/landing/hero-coast.webp         1622 x 1000, at most 200 KB
//   src/assets/landing/hero-coast-mobile.webp  1080 x 666, at most 90 KB
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'src/assets/landing')
const STAGE = { width: 811, height: 500 } // CSS px; aspect 1.622 >= 1.2 / 0.74
const OUTPUTS = [
  { file: 'hero-coast.webp', width: 1622, height: 1000, maxBytes: 200 * 1024 },
  { file: 'hero-coast-mobile.webp', width: 1080, height: 666, maxBytes: 90 * 1024 },
]

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })

// The landing imports the WebP files, so a first run needs stand-ins to boot.
mkdirSync(outDir, { recursive: true })
for (const { file } of OUTPUTS) {
  const path = join(outDir, file)
  if (existsSync(path)) continue
  const blank = await browser.newPage()
  const url = await blank.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    return c.toDataURL('image/webp')
  })
  writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'))
  await blank.close()
}

const server = await createServer({ root, logLevel: 'error', server: { port: 0, strictPort: false, host: '127.0.0.1' } })
await server.listen()
const address = server.httpServer?.address()
const origin = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 5173}`

try {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 800 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  const blocked = []
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    blocked.push(url)
    return route.abort()
  })
  await context.addInitScript(() => localStorage.setItem('rust-coast:landing-view', '3d'))
  const page = await context.newPage()
  await page.goto(`${origin}/`)

  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    if (!gl) return 'none'
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  })
  if (/none|swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)) {
    throw new Error(`refusing to render on a software or missing WebGL renderer (${renderer}): the still would lack shadows`)
  }

  await page.addStyleTag({
    content: `
      html, body, #root, .landing, .landing-hero, .diorama-stage { background: transparent !important; }
      .landing > :not(.landing-hero), .landing-hero > :not(.landing-scene), .diorama-toggle, .coast-poster { display: none !important; }
      .landing-scene {
        position: fixed !important; inset: auto !important; left: 0 !important; top: 0 !important;
        width: ${STAGE.width}px !important; height: ${STAGE.height}px !important;
        -webkit-mask-image: none !important; mask-image: none !important; transform: none !important;
      }
      /* Undo the landing's own composition of the scene box (bleed, aspect pin),
         so the canvas fills exactly the pinned stage above. */
      .landing-scene .diorama-scene {
        inset: 0 !important; width: auto !important; height: auto !important;
        aspect-ratio: auto !important; transform: none !important;
      }
    `,
  })
  const scene = page.locator('.coast-3d[data-ready="true"]')
  await scene.waitFor({ state: 'attached', timeout: 30_000 })
  await page.waitForTimeout(800) // let the resize to the pinned stage settle and redraw
  const png = await page.locator('.landing-scene').screenshot({ omitBackground: true })

  const encoded = []
  for (const out of OUTPUTS) {
    const { dataUrl, quality } = await page.evaluate(
      async ({ src, width, height, maxBytes }) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const c = document.createElement('canvas')
        c.width = width
        c.height = height
        const ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, width, height)
        let q = 0.9
        let url = c.toDataURL('image/webp', q)
        while (url.length * 0.75 > maxBytes && q > 0.3) {
          q = Math.round((q - 0.05) * 100) / 100
          url = c.toDataURL('image/webp', q)
        }
        return { dataUrl: url, quality: q }
      },
      { src: `data:image/png;base64,${png.toString('base64')}`, ...out },
    )
    if (!dataUrl.startsWith('data:image/webp')) throw new Error('this Chromium cannot encode WebP')
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64')
    if (bytes.length > out.maxBytes) throw new Error(`${out.file} is ${bytes.length} bytes, over ${out.maxBytes}`)
    encoded.push({ out, bytes, quality })
  }
  // Every check passes before anything is written: a page that tried to reach
  // the network leaves the committed stills untouched.
  console.log(`render-hero: renderer ${renderer}; blocked non-local requests: ${blocked.length}`)
  if (blocked.length) throw new Error(`the page tried to reach: ${blocked.join(', ')}`)
  for (const { out, bytes, quality } of encoded) {
    writeFileSync(join(outDir, out.file), bytes)
    console.log(`render-hero: ${out.file} ${out.width}x${out.height} ${(bytes.length / 1024).toFixed(1)} KB (WebP quality ${quality})`)
  }
} finally {
  await browser.close()
  await server.close()
}
