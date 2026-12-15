import { useRegisterSW } from 'virtual:pwa-register/react'
import { strings } from '../content/strings'

/** Shows "A new version is ready" when a new service worker is waiting. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div role="status">
      {strings.update.ready}{' '}
      <button type="button" onClick={() => updateServiceWorker(true)}>
        {strings.update.reload}
      </button>
    </div>
  )
}
