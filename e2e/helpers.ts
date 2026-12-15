import type { Page } from '@playwright/test'

export const PWA_ORIGIN = 'http://localhost:4173'

/** Records every request whose URL `allowed` rejects. The returned array fills as the page runs. */
export function trackForeignRequests(page: Page, allowed: (url: URL) => boolean): string[] {
  const foreign: string[] = []
  page.on('request', (req) => {
    if (!allowed(new URL(req.url()))) foreign.push(req.url())
  })
  return foreign
}

export const sameOrigin = (url: URL) => url.origin === PWA_ORIGIN
export const localOnly = (url: URL) => ['file:', 'data:', 'blob:', 'about:'].includes(url.protocol)

export async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
}
