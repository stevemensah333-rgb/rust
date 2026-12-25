// Your data → This device: the rust checker preview switch, its status and
// its remove action (owner decisions, 25 Dec 2026). While the owner has not
// approved the checker, the switch is the only way to see it. The download
// itself happens in Field Scan, after a photo. This panel never runs the
// model and never downloads anything.
import { useEffect, useId, useState } from 'react'
import { strings } from '../../content/strings'
import { checkerAccess } from '../../fieldscan/contract'
import { type CheckerStatus, readCheckerStatus, removeCheckerPack, setCheckerPreview } from '../../fieldscan/packStore'

const t = strings.fieldScanChecker

export function CheckerPanel() {
  const uid = useId()
  const [status, setStatus] = useState<CheckerStatus | null>(null)
  const [message, setMessage] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let live = true
    readCheckerStatus()
      .then((s) => live && setStatus(s))
      .catch(() => live && setStatus(null))
    return () => {
      live = false
    }
  }, [reload])

  async function toggle(on: boolean) {
    setMessage('')
    // Show the choice at once, then save it and read the real state back.
    setStatus((s) => (s ? { ...s, previewOn: on } : s))
    await setCheckerPreview(on).catch(() => undefined)
    setReload((n) => n + 1)
  }

  async function remove() {
    await removeCheckerPack().catch(() => undefined)
    setMessage(t.removed)
    setReload((n) => n + 1)
  }

  const access = status ? checkerAccess(status.previewOn) : 'hidden'
  const state = !status ? 'unavailable' : access === 'hidden' ? 'off' : status.install === 'stored' ? 'ready' : status.install === 'damaged' ? 'damaged' : 'not-downloaded'
  const statusText = state === 'off' || state === 'unavailable' ? t.statusOff : state === 'ready' ? t.statusStored : state === 'damaged' ? t.statusDamaged : t.statusNone

  return (
    <div className="data-demo" data-checker-state={state} aria-labelledby={`${uid}-title`} role="group">
      <h3 id={`${uid}-title`}>{t.panelTitle}</h3>
      <p>{t.panelBody}</p>
      {access !== 'public' && (
        <>
          <label className="data-demo-optin">
            <input type="checkbox" checked={status?.previewOn ?? false} disabled={!status} onChange={(e) => void toggle(e.target.checked)} /> {t.previewSwitch}
          </label>
          <p className="coast-help">{t.previewNote}</p>
        </>
      )}
      <p className="coast-help" data-checker-status>
        {statusText}
      </p>
      {status && status.install !== 'none' && (
        <div className="coast-actions">
          <button type="button" className="coast-btn coast-btn--quiet" onClick={() => void remove()}>
            {t.remove}
          </button>
        </div>
      )}
      <details className="data-demo-about">
        <summary>{t.aboutTitle}</summary>
        {t.about.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </details>
      <p role="status" className="coast-status">
        {message}
      </p>
    </div>
  )
}
