import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { backupFileName, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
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
  const confirmRef = useRef<HTMLParagraphElement>(null)

  // Move focus to the question so keyboard and screen-reader users know a choice is waiting.
  useEffect(() => {
    if (pending) confirmRef.current?.focus()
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
    setPending(null)
  }

  return (
    <main>
      <h1 tabIndex={-1}>{t.title}</h1>
      <p>{t.intro}</p>
      {suggestInstall() && <p>{t.installTip}</p>}
      {usable ? null : storage === 'unavailable' ? <p>{t.unavailable}</p> : null}
      <p>
        <button type="button" onClick={onBackUp} disabled={!usable}>
          {t.backUp}
        </button>
      </p>
      <p>
        <label>
          {t.restore}{' '}
          <input type="file" accept=".json,application/json" onChange={onFile} disabled={!usable} />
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
          <button type="button" onClick={() => setPending(null)}>
            {t.cancel}
          </button>
        </div>
      )}
      <p role="status">{message}</p>
      <p>
        {t.version}: {__BUILD_ID__}
      </p>
    </main>
  )
}
