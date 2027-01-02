// Field Scan: the rust checker preview switch, near the top of the page so
// learners find it without hunting (owner request, 2 Jan 2027). It is off by
// default, kept per device, and downloads nothing: once it is on, the
// Download button appears under a photo. Hidden once the checker is released
// for everyone, because then there is nothing to turn on.
import { useEffect, useId, useState } from 'react'
import { strings } from '../../content/strings'
import { checkerAccess, FIELD_SCAN_RUST_CHECKER, packBytes } from '../../fieldscan/contract'
import { readCheckerStatus, setCheckerPreview } from '../../fieldscan/packStore'
import { announcePreviewChange } from './previewSignal'

const t = strings.fieldScanChecker
const MB = (packBytes(FIELD_SCAN_RUST_CHECKER) / 1_000_000).toFixed(1)

export function RustCheckerSwitch() {
  const uid = useId()
  // null until the saved choice is read (or if it cannot be): the section
  // still shows at once, with the box disabled, so the page below it never
  // jumps down under a learner's tap when the read finishes.
  const [on, setOn] = useState<boolean | null>(null)
  const [announce, setAnnounce] = useState('')

  useEffect(() => {
    let live = true
    readCheckerStatus()
      .then((s) => live && setOn(s.previewOn))
      .catch(() => live && setOn(null))
    return () => {
      live = false
    }
  }, [])

  // Released for everyone needs no switch; that depends only on the release, not on the saved choice.
  if (checkerAccess(false) === 'public') return null

  async function toggle(next: boolean) {
    setOn(next)
    setAnnounce(next ? t.switchedOn : t.switchedOff)
    await setCheckerPreview(next).catch(() => undefined)
    announcePreviewChange()
  }

  return (
    <section className="fs-demo fs-checker-switch" aria-labelledby={`${uid}-title`} data-rust-checker-switch data-on={on ?? undefined}>
      <h3 id={`${uid}-title`} className="fs-demo-title">
        {t.title} <span className="fs-ai-tag">{t.previewTag}</span>
      </h3>
      <p className="fs-note">{t.offerIntro(MB)}</p>
      <label className="fs-checker-optin">
        <input type="checkbox" checked={on === true} disabled={on === null} onChange={(e) => void toggle(e.target.checked)} /> {t.fieldSwitch}
      </label>
      <p className="fs-note">{on ? t.switchOnNext : t.previewNote}</p>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
    </section>
  )
}
