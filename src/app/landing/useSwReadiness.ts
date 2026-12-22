// Truthful offline-readiness for the landing page, derived from the service
// worker registration lifecycle — never from the page being online:
//
// - `ready`     an activated worker exists. Workbox precaches everything
//               during install, so activation means the full offline copy
//               (routes, fonts, icons, chunks) is already in Cache Storage.
//               (Keying this off `navigator.serviceWorker.controller`
//               instead would claim "not ready" on the entire first visit:
//               the first page is uncontrolled until the next navigation.)
// - `preparing` a first install is in flight — say so, without inventing a
//               percentage the API cannot give us.
// - `failed`    an install went `redundant` with nothing activated (the
//               download was interrupted). Offer a retry that unregisters
//               and reloads: IndexedDB progress is untouched by either step.
// - `standalone` the portable single file opened from disk (`file://`):
//               there is no service worker to wait for — the file itself is
//               the complete offline copy. Say so (and point at progress
//               backups), instead of promising a future "ready" that no
//               install will ever produce here.
// - `needed`    online first visit still to come (or no SW support).
import { useEffect, useState } from 'react'

export type SwReadiness = 'needed' | 'preparing' | 'ready' | 'failed' | 'standalone'

export interface SwSnapshot {
  standalone: boolean
  supported: boolean
  installing: boolean
  active: boolean
  installFailed: boolean
}

export function swReadinessFrom(s: SwSnapshot): SwReadiness {
  if (s.standalone) return 'standalone'
  if (!s.supported) return 'needed'
  if (s.active) return 'ready'
  if (s.installing) return 'preparing'
  if (s.installFailed) return 'failed'
  return 'needed'
}

export function useSwReadiness(): { state: SwReadiness; retry: () => void } {
  const [state, setState] = useState<SwReadiness>(() =>
    window.location.protocol === 'file:'
      ? 'standalone'
      : 'serviceWorker' in navigator && navigator.serviceWorker.controller
        ? 'ready'
        : 'needed',
  )

  useEffect(() => {
    // From file:// there is nothing to register or poll (the browser
    // rejects registration there); the standalone state already says why.
    if (window.location.protocol === 'file:') return
    if (!('serviceWorker' in navigator)) return
    let disposed = false
    let installFailed = false
    let emptyPolls = 0
    let sawRegistration = false
    const tracked = new Set<ServiceWorker>()

    let regTracked = false
    const onUpdateFound = () => void update()
    const onController = () => void update()
    // Take hold of the registration object as early as possible. Polling
    // `getRegistration()` alone has a blind spot: a first install that
    // fails fast leaves Chromium deleting the registration, and the
    // watcher can miss its whole existence. Holding the object lets us
    // attach `updatefound`/`statechange` listeners and inspect a worker
    // that is already redundant. `register()` for the same script and
    // scope returns the existing registration — it does not create a
    // second worker (the update prompt registers the same way).
    const adopt = (reg: ServiceWorkerRegistration) => {
      sawRegistration = true
      if (!regTracked) {
        regTracked = true
        reg.addEventListener('updatefound', onUpdateFound)
      }
      if (reg.installing) track(reg.installing)
      if (reg.waiting) track(reg.waiting)
      void update()
    }
    const update = async () => {
      const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined)
      if (disposed) return
      if (reg && !regTracked) adopt(reg)
      // A registration with no installing, waiting or active worker means
      // its install went redundant (interrupted download) — including the
      // race where it failed before any poll or listener saw it running.
      // Two consecutive empty polls cover the brief moment at registration
      // creation; a new attempt (installing/active again) clears the flag.
      // A still-active older copy keeps `ready` via swReadinessFrom below.
      if (reg) {
        sawRegistration = true
        if (!reg.installing && !reg.waiting && !reg.active) {
          emptyPolls += 1
          if (emptyPolls >= 2) installFailed = true
        } else {
          emptyPolls = 0
          if (reg.installing || reg.active) installFailed = false
        }
      } else if (sawRegistration) {
        // The registration vanished entirely: Chromium removes a
        // registration whose only worker went redundant, so a failed
        // first install erases itself — that disappearance, having never
        // activated, is the failure signal.
        installFailed = true
      }
      setState(
        swReadinessFrom({
          standalone: false,
          supported: true,
          installing: !!reg?.installing,
          active: !!reg?.active,
          installFailed,
        }),
      )
    }
    const onWorkerState = (w: ServiceWorker) => {
      if (w.state === 'redundant') installFailed = true
      void update()
    }
    const track = (w: ServiceWorker) => {
      if (tracked.has(w)) return
      tracked.add(w)
      // The transition may already have happened before we attached.
      if (w.state === 'redundant') installFailed = true
      w.addEventListener('statechange', () => onWorkerState(w))
    }
    navigator.serviceWorker
      .register('sw.js')
      .then((reg) => {
        if (!disposed) adopt(reg)
      })
      .catch(() => {
        if (!disposed) void update()
      })
    void update()
    navigator.serviceWorker.addEventListener('controllerchange', onController)
    // Belt and braces: the lifecycle events above are the signal, but a slow
    // first install on a throttled connection must never get stuck on a
    // stale label if an event is missed.
    const poll = setInterval(() => void update(), 1000)
    return () => {
      disposed = true
      clearInterval(poll)
      navigator.serviceWorker.removeEventListener('controllerchange', onController)
    }
  }, [])

  const retry = () => {
    void (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        await reg?.unregister()
      } catch {
        /* nothing to unregister; reloading still retries the install */
      }
      window.location.reload()
    })()
  }

  return { state, retry }
}
