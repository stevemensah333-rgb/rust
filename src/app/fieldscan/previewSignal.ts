// Tells every rust checker view on the page that the preview switch changed,
// so the checker under a photo appears or goes at once. In-page only: it
// carries no data and nothing leaves the device.
import { useEffect } from 'react'

const EVENT = 'rust-coast:checker-preview'

export function announcePreviewChange(): void {
  window.dispatchEvent(new Event(EVENT))
}

export function usePreviewChange(onChange: () => void): void {
  useEffect(() => {
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [onChange])
}
