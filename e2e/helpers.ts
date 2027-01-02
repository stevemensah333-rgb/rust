import { test as base, expect, type Page } from '@playwright/test'
import { plantPart } from './labRun.ts'

const NETWORK_PROTOCOLS = ['http:', 'https:', 'ws:', 'wss:']

/**
 * Whether a request is fine for an offline app. Only network requests count:
 * the file itself, in-memory URLs (data:, blob:) and the browser's own pages
 * (about:, edge://, chrome://) never leave the device. Over the network, only
 * the preview server is allowed, and only for the PWA projects (the ones with
 * a baseURL). The single file must never reach it: it won't exist on a USB stick.
 */
export function isAllowedRequest(url: URL, serverOrigin: string | null): boolean {
  if (!NETWORK_PROTOCOLS.includes(url.protocol)) return true
  return serverOrigin !== null && url.origin === serverOrigin
}

/**
 * Every test gets this automatically: it watches every request in the browser
 * context (all pages and the service worker) and fails the test if any goes
 * to another site. The app must never load anything from the internet.
 */
/** The town hub's remembered view (src/app/town/deviceSignals.ts). */
export const TOWN_VIEW_KEY = 'rust-coast:town-view'

export const test = base.extend<{ foreignRequests: string[]; seedTownView: void; noGraphics: void }>({
  // E2E_NO_GRAPHICS=1 blocks the games' drawing code, as on a device that
  // cannot draw: every game must still work, with every button, in that mode.
  // Headless Firefox in CI has no WebGL and runs this way on its own.
  noGraphics: [
    async ({ context }, use) => {
      if (process.env.E2E_NO_GRAPHICS === '1') await context.route(/\/assets\/engine-[^/]*\.js$/, (r) => r.abort())
      await use()
    },
    { auto: true },
  ],
  // The town draws 3D or the illustrated map depending on the device (A05).
  // Test browsers differ in WebGL, so every test starts on the map as if the
  // learner had chosen it, except tests tagged [render-default], which check
  // the device decision itself.
  seedTownView: [
    async ({ page }, use, testInfo) => {
      if (!testInfo.titlePath.some((part) => part.includes('[render-default]'))) {
        await page.addInitScript((key) => {
          try {
            if (localStorage.getItem(key) === null) localStorage.setItem(key, '2d')
          } catch {
            // The app must still render if browser storage is blocked.
          }
        }, TOWN_VIEW_KEY)
      }
      await use()
    },
    { auto: true },
  ],
  foreignRequests: [
    async ({ context, baseURL }, use) => {
      const serverOrigin = baseURL ? new URL(baseURL).origin : null
      const foreign: string[] = []
      context.on('request', (req) => {
        if (!isAllowedRequest(new URL(req.url()), serverOrigin)) foreign.push(req.url())
      })
      await use(foreign)
      expect(foreign, 'requests to other sites').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/**
 * The game picture has finished loading: drawn ("ready"), or this device
 * cannot draw it ("none", where every button still works). Tests wait for
 * this instead of "ready", so browsers without WebGL play the same game.
 */
export async function stageSettled(page: Page, timeout = 20_000) {
  await expect(page.locator('.voyage-stage').first()).toBeVisible({ timeout })
  await expect(page.locator('.voyage-stage[data-status="loading"]')).toHaveCount(0, { timeout })
}

export async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
}

/** Reads the explore profile's createdAt straight from IndexedDB (undefined if missing). */
export async function exploreCreatedAt(page: Page): Promise<number | undefined> {
  return page.evaluate(
    () =>
      new Promise<number | undefined>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const get = open.result.transaction('profiles').objectStore('profiles').get('explore')
          get.onsuccess = () => resolve(get.result?.createdAt)
          get.onerror = () => reject(get.error)
        }
      }),
  )
}

/** The bundled font faces that have actually loaded on the page, e.g. "Atkinson Hyperlegible 400". */
export async function loadedFonts(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`)
  })
}

/** Gives the explore learner one saved Quick Silver trial, and opens nothing. */
export async function startLabAttempt(page: Page) {
  await page.goto('#/tasks')
  await plantPart(page, 'quick-silver-started')
}

/**
 * Waits for the app's pending saves to land before a reload. The games save
 * just after each change, so a test that reloads at once can beat the save.
 * Lets the app's effects run, then waits on a read-write transaction over
 * every store: IndexedDB finishes earlier writes to those stores first.
 */
export async function flushSaves(page: Page) {
  await page.evaluate(async () => {
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
    await new Promise((ok) => setTimeout(ok, 50))
    const info = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast') && !d.name.includes('fieldscan'))
    if (!info?.name) return
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(info.name!)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    const stores = [...db.objectStoreNames]
    if (stores.length > 0)
      await new Promise<void>((ok) => {
        const tx = db.transaction(stores, 'readwrite')
        tx.oncomplete = () => ok()
        tx.onerror = () => ok()
        tx.onabort = () => ok()
      })
    db.close()
  })
}

/**
 * Waits for running CSS transitions and animations (such as a message fading
 * in) to finish, so an accessibility scan reads the settled page, not a
 * half-transparent frame.
 */
export async function settleAnimations(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))))
}
