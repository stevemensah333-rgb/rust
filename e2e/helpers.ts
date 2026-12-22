import { test as base, expect, type Page } from '@playwright/test'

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

export const test = base.extend<{ foreignRequests: string[]; seedTownView: void }>({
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

/**
 * Writes one progress record straight into IndexedDB. Dexie owns the schema, so the app
 * is loaded first (that creates the database); then the record goes into the `progress` store.
 */
export async function seedProgress(page: Page, record: Record<string, unknown>) {
  await page.goto('#/explore')
  await page.getByRole('heading', { level: 1, name: 'Explore the town' }).waitFor()
  await page.evaluate(
    (rec) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const idb = open.result
          const tx = idb.transaction('progress', 'readwrite')
          tx.objectStore('progress').put(rec)
          tx.oncomplete = () => {
            idb.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    record,
  )
}
