// Field Scan photo input: the in-page camera, choosing a photo, checks on
// bad files, retake and removal, and the ways the camera can fail (refused,
// missing, unsupported). The camera is stubbed with a canvas stream so these
// run the same in every browser without real hardware; every track handed
// out is recorded so the test can prove the camera was switched off.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'

declare global {
  interface Window {
    __tracks: MediaStreamTrack[]
  }
}

async function stubCamera(page: Page, mode: 'works' | 'refused' | 'none' | 'unsupported') {
  await page.addInitScript((m) => {
    window.__tracks = []
    if (m === 'unsupported') {
      Object.defineProperty(Navigator.prototype, 'mediaDevices', { get: () => undefined, configurable: true })
      return
    }
    const md = navigator.mediaDevices
    if (!md) return
    md.getUserMedia = async () => {
      if (m === 'refused') throw new DOMException('Permission denied', 'NotAllowedError')
      if (m === 'none') throw new DOMException('Requested device not found', 'NotFoundError')
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 240
      const g = c.getContext('2d')!
      let n = 0
      setInterval(() => {
        g.fillStyle = n++ % 2 ? '#8a5a3b' : '#8b5b3c'
        g.fillRect(0, 0, 320, 240)
      }, 50)
      const stream = c.captureStream(10)
      window.__tracks.push(...stream.getTracks())
      return stream
    }
  }, mode)
}

const liveTracks = (page: Page) => page.evaluate(() => window.__tracks.filter((t) => t.readyState === 'live').length)

async function openPhotoPath(page: Page) {
  await page.goto('/#/field-scan')
  await page.getByLabel('I will add a photo too').check()
}

test('take a photo with the camera, see it, retake it, remove it; the camera is switched off each time', async ({ page }) => {
  await stubCamera(page, 'works')
  await openPhotoPath(page)
  await page.getByRole('button', { name: 'Take a photo' }).click()
  await expect(page.getByRole('group', { name: 'Camera view' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Take the photo' })).toBeFocused()
  await expect.poll(() => liveTracks(page)).toBe(1)
  await expect.poll(() => page.locator('.fs-camera-video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Take the photo' }).click()
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  expect(await liveTracks(page)).toBe(0)

  // Retake: the camera opens again; Escape closes it and stops it.
  await page.getByRole('button', { name: 'Retake with the camera' }).click()
  await expect.poll(() => liveTracks(page)).toBe(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'Camera view' })).toHaveCount(0)
  expect(await liveTracks(page)).toBe(0)
  await expect(page.getByRole('button', { name: 'Retake with the camera' })).toBeFocused()
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()

  // Leaving the page with the camera open switches it off too.
  await page.getByRole('button', { name: 'Retake with the camera' }).click()
  await expect.poll(() => liveTracks(page)).toBe(1)
  await page.getByRole('button', { name: 'Remove the photo' }).click()
  await expect(page.locator('.fs-photo-frame img')).toHaveCount(0)
  await page.getByRole('link', { name: 'Tasks' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  expect(await liveTracks(page)).toBe(0)
})

for (const [mode, message] of [
  ['refused', 'The camera was not allowed. You can choose a photo instead, or just describe what you see.'],
  ['none', 'No camera was found. You can choose a photo instead, or just describe what you see.'],
] as const) {
  test(`camera ${mode}: a plain message, and the note can still be saved without a photo`, async ({ page }) => {
    await stubCamera(page, mode)
    await openPhotoPath(page)
    await page.getByRole('button', { name: 'Take a photo' }).click()
    await expect(page.getByRole('alert')).toHaveText(message)
    await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible()
    await page.getByLabel('Describe it in your own words').fill('TEST: flaky orange patch on a gate.')
    await page.getByLabel('I can see rust or other corrosion').check()
    await page.getByRole('button', { name: 'Save to notebook' }).click()
    await expect(page.locator('.fs-note-row')).toHaveCount(1)
  })
}

test('a browser without camera access says so, and choosing a photo still works', async ({ page }) => {
  await stubCamera(page, 'unsupported')
  await openPhotoPath(page)
  await expect(page.getByText('This browser cannot open the camera here.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Take a photo' })).toHaveCount(0)
  await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.jpg')
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
})

test('a file that is not a photo is refused and never replaces the photo on screen', async ({ page }) => {
  await openPhotoPath(page)
  const input = page.locator('.fs-photo input[type=file]')
  await input.setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is not a picture') })
  await expect(page.getByRole('alert')).toHaveText('That file is not a photo this app can open. Use a JPEG, PNG or WebP photo.')
  await expect(page.locator('.fs-photo-frame img')).toHaveCount(0)
  await input.setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  await expect(page.locator('.fs-photo-pick')).toHaveText(/Choose another photo/)
  const src = await page.locator('.fs-photo-frame img').getAttribute('src')
  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('\x89PNG broken') })
  await expect(page.locator('[data-photo-problem]')).toBeVisible()
  await expect(page.locator('.fs-photo-frame img')).toHaveAttribute('src', src!)
})

test('rapid photo changes keep only the last one, and old photo URLs are released', async ({ page }) => {
  await openPhotoPath(page)
  const input = page.locator('.fs-photo input[type=file]')
  await input.setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
  const first = await page.locator('.fs-photo-frame img').getAttribute('src')
  await input.setInputFiles('e2e/fixtures/fieldscan/scene-480x360.jpg')
  await input.setInputFiles('e2e/fixtures/fieldscan/scene-exif6.jpg')
  await expect.poll(() => page.locator('.fs-photo-frame img').getAttribute('src')).not.toBe(first)
  await expect(page.locator('.fs-photo-frame img')).toHaveCount(1)
  // The first object URL was revoked: it no longer loads.
  const loads = await page.evaluate(
    (u) =>
      new Promise<boolean>((resolve) => {
        const img = new Image()
        img.onload = () => resolve(true)
        img.onerror = () => resolve(false)
        img.src = u!
      }),
    first,
  )
  expect(loads).toBe(false)
})

test('Experimental AI turned on without its files: a short note, and Field Scan works as usual', async ({ page }) => {
  await page.goto('/#/data')
  await page.getByLabel('Turn on the experimental AI demo on this device').check()
  await expect(page.locator('.data-demo')).toHaveAttribute('data-demo-state', 'no-files')
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const req = indexedDB.open('rust-coast-fieldscan-demo')
            req.onsuccess = () => {
              const db = req.result
              if (!db.objectStoreNames.contains('meta')) return resolve(false)
              const g = db.transaction('meta').objectStore('meta').get('optIn')
              g.onsuccess = () => resolve(g.result !== undefined)
            }
          }),
      ),
    )
    .toBe(true)
  await openPhotoPath(page)
  await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
  await expect(page.locator('[data-demo-missing]')).toContainText('its files are not on this device')
  await expect(page.locator('[data-demo-missing]').getByRole('link', { name: 'Your data' })).toHaveAttribute('href', '#/data')
  await expect(page.getByRole('button', { name: 'Ask for a suggestion' })).toHaveCount(0)
})

test('changing learner gives a fresh Field Scan: the photo does not carry over', async ({ page }) => {
  await openPhotoPath(page)
  await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  await page.evaluate(() => {
    window.location.hash = '#/field-scan?profile=student%3Aclass-x%3Aama'
  })
  await expect(page.locator('.fs-photo-frame img')).toHaveCount(0)
})

test('no axe violations on a phone with the camera open, a photo shown and a camera message', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await stubCamera(page, 'works')
  await openPhotoPath(page)
  const scan = async (label: string) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(r.violations.map((v) => `${label}: ${v.id}`)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.getByRole('button', { name: 'Take a photo' }).click()
  await expect(page.getByRole('group', { name: 'Camera view' })).toBeVisible()
  await scan('camera open')
  await page.getByRole('button', { name: 'Take the photo' }).click()
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  await scan('photo shown')
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') })
  await expect(page.locator('[data-photo-problem]')).toBeVisible()
  await scan('bad file message')
})
