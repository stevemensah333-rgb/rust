import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { backupFileName, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { readPersistence } from '../../data/persistence'
import { shouldSuggestInstall } from '../../data/storage'
import type { StorageStatus } from '../useStorageState'

const t = strings.backup

function suggestInstall(): boolean {
  return shouldSuggestInstall({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: window.matchMedia('(display-mode: standalone)').matches,
  })
}

function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DataScreen({ storage }: { storage: StorageStatus }) {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<BackupFile | null>(null)
  const usable = storage === 'ok'
  const [storageAtRisk, setStorageAtRisk] = useState(false)

  // If the browser wouldn't promise to keep our data, suggest backups, calmly.
  useEffect(() => {
    if (!usable) return
    let live = true
    readPersistence()
      .then((p) => live && setStorageAtRisk(p?.status === 'denied' || p?.status === 'unsupported'))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [usable])
  const confirmRef = useRef<HTMLParagraphElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // Where focus goes once the question closes (its buttons disappear with it).
  const focusAfterClose = useRef<'status' | 'file' | null>(null)

  // Keyboard and screen-reader users land on the question when it opens,
  // and on the result (or back on the file picker) when it closes.
  useEffect(() => {
    if (pending) {
      confirmRef.current?.focus()
      return
    }
    const target = focusAfterClose.current
    focusAfterClose.current = null
    if (target === 'status') statusRef.current?.focus()
    if (target === 'file') fileRef.current?.focus()
  }, [pending])

  async function onBackUp() {
    download(await exportBackup(), backupFileName(new Date()))
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    const result = parseBackup(await file.text())
    if (result.ok) {
      setMessage('')
      setPending(result.backup)
    } else {
      setPending(null)
      setMessage(result.error)
    }
  }

  async function onConfirm() {
    if (!pending) return
    try {
      await restoreBackup(pending)
      setMessage(t.restored)
    } catch {
      setMessage(t.restoreFailed)
    }
    focusAfterClose.current = 'status'
    setPending(null)
  }

  function onCancel() {
    focusAfterClose.current = 'file'
    setPending(null)
  }

  return (
    <main>
      <h1 tabIndex={-1}>{t.title}</h1>
      <p>{t.intro}</p>
      {suggestInstall() && <p>{t.installTip}</p>}
      {storageAtRisk && <p>{t.persistHint}</p>}
      {usable ? null : storage === 'unavailable' ? <p>{t.unavailable}</p> : null}
      <p>
        <button type="button" onClick={onBackUp} disabled={!usable}>
          {t.backUp}
        </button>
      </p>
      <p>
        <label>
          {t.restore}{' '}
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={onFile}
            disabled={!usable}
          />
        </label>
      </p>
      {pending && (
        <div>
          <p ref={confirmRef} tabIndex={-1}>
            {t.confirm}
          </p>
          <button type="button" onClick={onConfirm}>
            {t.confirmYes}
          </button>{' '}
          <button type="button" onClick={onCancel}>
            {t.cancel}
          </button>
        </div>
      )}
      <p ref={statusRef} role="status" tabIndex={-1}>
        {message}
      </p>
      <p>
        {t.version}: {__BUILD_ID__}
      </p>
    </main>
  )
}
