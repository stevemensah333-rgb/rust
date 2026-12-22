// Focus management for inline confirmation panels (restore / clear-data /
// load / import reviews): moving focus into the panel on open is handled by
// each screen; this keeps Tab cycling inside the panel while it is open and
// lets Escape cancel. Attach to the panel container's onKeyDown:
//
//   onKeyDown={(e) => confirmKeyDown(e, onCancel)}
import type { KeyboardEvent } from 'react'

export function confirmKeyDown(event: KeyboardEvent<HTMLElement>, onCancel: () => void): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    onCancel()
    return
  }
  if (event.key !== 'Tab') return
  const focusables = [...event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )]
  if (focusables.length === 0) return
  const first = focusables[0]!
  const last = focusables[focusables.length - 1]!
  const active = document.activeElement
  if (event.shiftKey) {
    if (active === first || !focusables.includes(active as HTMLElement)) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last) {
    event.preventDefault()
    first.focus()
  }
}
