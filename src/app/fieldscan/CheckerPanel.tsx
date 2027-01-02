// Your data → This device: the rust checker's status, its remove action and
// its sources (owner decisions, 25 Dec 2026). The preview switch is in Field
// Scan (owner request, 2 Jan 2027), and the download happens there, after a
// photo. This panel never runs the model and never downloads anything.
import { useEffect, useId, useState } from 'react'
import { strings } from '../../content/strings'
import { checkerAccess } from '../../fieldscan/contract'
import { type CheckerStatus, readCheckerStatus, removeCheckerPack } from '../../fieldscan/packStore'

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
