import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { strings } from '../content/strings'

/**
 * Asks the browser to check for a newer service worker right now.
 *
 * `register()` (used by useRegisterSW) only checks opportunistically —
 * Chrome throttles those checks to roughly once a day, so a class that
 * reloads after a new build can go a whole day without the prompt.
 * `registration.update()` forces the byte-check, which is cheap (one
 * conditional request for /sw.js) and fails harmlessly while offline.
 */
function checkForUpdate() {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .getRegistration()
    .then((registration) => registration?.update())
    .catch(() => {
      // Offline or unsupported: the next check (focus, reconnect) will retry.
    })
}

/**
 * Whether an older version of the app is running this page: only then can a newer one be waiting for it.
 * On a first visit nothing controls the page. Firefox can still report the service worker that is being
 * installed for that first visit as "waiting" (when the page reopens mid-install), and workbox passes that
 * on as an update; without this check the first visit would be told a new version is ready.
 */
const runByOlderVersion = () => 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null

/** Shows "A new version is ready" when a new service worker is waiting to replace the one running this page. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    checkForUpdate()
    window.addEventListener('focus', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
    return () => {
      window.removeEventListener('focus', checkForUpdate)
      window.removeEventListener('online', checkForUpdate)
    }
  }, [])

  if (!needRefresh || !runByOlderVersion()) return null
  return (
    <div role="status" className="update-prompt">
      <span className="update-prompt__text">{strings.update.ready}</span>
      <button type="button" className="update-prompt__btn" onClick={() => updateServiceWorker(true)}>
        {strings.update.reload}
      </button>
    </div>
  )
}
