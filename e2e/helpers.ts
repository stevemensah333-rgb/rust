import { test as base, expect, type Page } from '@playwright/test'

/**
 * The only places the app may load from: the file itself, plus the preview
 * server for the PWA projects (the ones with a baseURL). The single file must
 * never reach the server: it won't exist on a USB stick.
 */
export function isAllowedRequest(url: URL, serverOrigin: string | null): boolean {
  if (serverOrigin !== null && url.origin === serverOrigin) return true
  return ['file:', 'data:', 'blob:', 'about:'].includes(url.protocol)
}

/**
 * Every test gets this automatically: it watches every request in the browser
 * context (all pages and the service worker) and fails the test if any goes
 * to another site. The app must never load anything from the internet.
 */
export const test = base.extend<{ foreignRequests: string[] }>({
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
