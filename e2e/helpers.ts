import { test as base, expect, type Page } from '@playwright/test'

export const PWA_ORIGIN = 'http://localhost:4173'

/** The only places the app may load from: the local preview server, or the file itself. */
export function isAllowedRequest(url: URL): boolean {
  return url.origin === PWA_ORIGIN || ['file:', 'data:', 'blob:', 'about:'].includes(url.protocol)
}

/**
 * Every test gets this automatically: it watches every request in the browser
 * context (all pages and the service worker) and fails the test if any goes
 * to another site. The app must never load anything from the internet.
 */
export const test = base.extend<{ foreignRequests: string[] }>({
  foreignRequests: [
    async ({ context }, use) => {
      const foreign: string[] = []
      context.on('request', (req) => {
        if (!isAllowedRequest(new URL(req.url()))) foreign.push(req.url())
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
