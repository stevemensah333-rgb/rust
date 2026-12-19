import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { db } from '../../data/db'
import { backupFileName, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../../data/backup'
import { readPersistence } from '../../data/persistence'
import { shouldSuggestInstall } from '../../data/storage'
import { saveTier } from '../../ui/render/quality'
import type { StorageStatus } from '../useStorageState'
import { PageLayout } from '../PageLayout'

const t = strings.backup

interface DataSummary {
  profiles: number
  progress: number
  classes: number
  results: number
}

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
  const [summary, setSummary] = useState<DataSummary | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [summaryRefresh, setSummaryRefresh] = useState(0)
  const usable = storage === 'ok'
  const [storageAtRisk, setStorageAtRisk] = useState(false)

  useEffect(() => {
    if (!usable) {
      setSummary(null)
      setSummaryLoading(false)
      return
    }
    let live = true
    setSummaryLoading(true)
    Promise.all([db.profiles.count(), db.progress.count(), db.classes.count(), db.results.count()])
      .then(([profiles, progress, classes, results]) => {
        if (live) {
          setSummary({ profiles, progress, classes, results })
          setSummaryLoading(false)
        }
      })
      .catch(() => {
        if (live) {
          setSummaryLoading(false)
        }
      })
    return () => {
      live = false
    }
  }, [usable, summaryRefresh])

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
    try {
      download(await exportBackup(), backupFileName(new Date()))
      setMessage(t.backupSaved)
    } catch {
      setMessage(t.backupFailed)
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    try {
      const result = parseBackup(await file.text())
      if (result.ok) {
        setMessage('')
        setPending(result.backup)
      } else {
        setPending(null)
        setMessage(result.error)
      }
    } catch {
      setPending(null)
      setMessage(t.restoreFailed)
    }
  }

  async function onConfirm() {
    if (!pending) return
    try {
      await restoreBackup(pending)
      // A v3 backup may carry the display-quality preference; apply it now
      // (it takes effect the next time a 3D-capable bench mounts).
      if (pending.settings?.renderTier) saveTier(pending.settings.renderTier)
      setMessage(t.restored)
      setSummaryRefresh((n) => n + 1)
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
    <PageLayout title={t.title} intro={t.intro} className="data-page">
      {suggestInstall() && <p className="coast-notice">{t.installTip}</p>}
      {storageAtRisk && <p className="coast-notice">{t.persistHint}</p>}
      {!usable && storage === 'unavailable' && <p className="coast-notice coast-notice--error">{t.unavailable}</p>}

      <section className="coast-card coast-card--spray" aria-labelledby="data-summary-title">
        <h2 id="data-summary-title">{t.summaryTitle}</h2>
        <p>{t.summaryIntro}</p>
        {usable && summary && !summaryLoading ? (
          <dl className="coast-stat-grid">
            <div className="coast-stat"><dt>{t.profiles}</dt><dd>{t.count(summary.profiles)}</dd></div>
            <div className="coast-stat"><dt>{t.progress}</dt><dd>{t.count(summary.progress)}</dd></div>
            <div className="coast-stat"><dt>{t.classes}</dt><dd>{t.count(summary.classes)}</dd></div>
            <div className="coast-stat"><dt>{t.results}</dt><dd>{t.count(summary.results)}</dd></div>
          </dl>
        ) : (
          <p className="coast-notice">{storage === 'pending' || summaryLoading ? t.summaryLoading : t.summaryUnavailable}</p>
        )}
      </section>

      <section className="coast-card" aria-labelledby="data-actions-title">
        <h2 id="data-actions-title">{t.actionsTitle}</h2>
        <p>{t.actionsIntro}</p>
        <div className="coast-actions">
          <button type="button" className="coast-btn" onClick={onBackUp} disabled={!usable}>
            {t.backUp}
          </button>
          <label className="coast-field coast-file-field">
            <span>{t.restore}</span>
            <input
              ref={fileRef}
              type="file"
              accept=".rustcoast,.json,application/json"
              onChange={onFile}
              disabled={!usable}
              aria-label={t.restore}
            />
          </label>
        </div>
        {pending && (
          <div className="coast-notice" role="group" aria-labelledby="restore-confirm-title">
            <p id="restore-confirm-title" ref={confirmRef} tabIndex={-1}>
              {t.confirm}
            </p>
            <div className="coast-actions">
              <button type="button" className="coast-btn" onClick={onConfirm}>{t.confirmYes}</button>
              <button type="button" className="coast-btn coast-btn--quiet" onClick={onCancel}>{t.cancel}</button>
            </div>
          </div>
        )}
        <p ref={statusRef} role="status" tabIndex={-1} className="coast-status">{message}</p>
      </section>
      <p className="coast-help">{t.version}: {__BUILD_ID__}</p>
    </PageLayout>
  )
}
