// Your data → This device: setup for the experimental Field Scan demo
// (owner decision, 23 Dec 2026). Opt-in first, then the person picks the
// pack files from this device. They are checked against the allowlisted
// fingerprints before anything is stored; nothing is downloaded. This panel
// never runs the model.
import { useEffect, useId, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { type DemoStatus, type ImportResult, importPackFiles, readDemoStatus, removeDemoPack, setDemoOptIn } from '../../fieldscan/packStore'

const t = strings.fieldScanModel

function importMessage(r: Exclude<ImportResult, { ok: true }>): string {
  const e = t.demoErrors
  switch (r.reason) {
    case 'unknown-file':
      return e['unknown-file'](r.name)
    case 'missing-files':
      return e['missing-files'](r.paths.join(', '))
    default:
      return e[r.reason]
  }
}

export function DemoPackPanel() {
  const uid = useId()
  const [status, setStatus] = useState<DemoStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let live = true
    readDemoStatus()
      .then((s) => live && setStatus(s))
      .catch(() => live && setStatus(null))
    return () => {
      live = false
    }
  }, [reload])

  async function toggle(on: boolean) {
    setMessage('')
    // Show the choice at once, then save it and read the real state back.
    setStatus((s) => (s ? { ...s, optedIn: on } : s))
    await setDemoOptIn(on).catch(() => undefined)
    setReload((n) => n + 1)
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files ? [...e.target.files] : []
    e.target.value = ''
    if (files.length === 0) return
    setBusy(true)
    setError(false)
    setMessage(t.demoChecking)
    const result = await importPackFiles(files)
    setBusy(false)
    if (result.ok) setMessage(t.demoAdded)
    else {
      setError(true)
      setMessage(importMessage(result))
    }
    setReload((n) => n + 1)
  }

  async function remove() {
    setError(false)
    await removeDemoPack().catch(() => undefined)
    setMessage(t.demoRemoved)
    setReload((n) => n + 1)
  }

  const state = !status ? 'unavailable' : !status.optedIn ? 'off' : status.install === 'stored' ? 'ready' : status.install === 'incomplete' ? 'incomplete' : 'no-files'
  const statusText =
    state === 'off' || state === 'unavailable' ? t.demoStatusOff : state === 'ready' ? t.demoStatusReady : state === 'incomplete' ? t.demoStatusIncomplete : t.demoStatusNoFiles

  return (
    <div className="data-demo" data-demo-state={state} aria-labelledby={`${uid}-title`} role="group">
      <h3 id={`${uid}-title`}>{t.demoSetupTitle}</h3>
      <p>{t.demoSetupBody}</p>
      <label className="data-demo-optin">
        <input type="checkbox" checked={status?.optedIn ?? false} disabled={!status || busy} onChange={(e) => void toggle(e.target.checked)} /> {t.demoOptIn}
      </label>
      <p className="coast-help" data-demo-status>
        {statusText}
      </p>
      {status?.optedIn && (
        <>
          <p className="coast-help" id={`${uid}-help`}>
            {t.demoAddHelp}
          </p>
          <div className="coast-actions">
            <label className={`coast-btn coast-btn--quiet${busy ? ' is-busy' : ''}`}>
              {t.demoAdd}
              <input type="file" multiple className="sr-only" aria-describedby={`${uid}-help`} disabled={busy} onChange={(e) => void pick(e)} />
            </label>
            {status.install !== 'none' && (
              <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={() => void remove()}>
                {t.demoRemove}
              </button>
            )}
          </div>
        </>
      )}
      <p role="status" className={error ? 'coast-status coast-status--error' : 'coast-status'}>
        {message}
      </p>
    </div>
  )
}
