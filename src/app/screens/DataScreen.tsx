import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { db } from '../../data/db'
import {
  backupFileName,
  backupPreview,
  clearAllData,
  exportBackup,
  MAX_BACKUP_CHARS,
  parseBackup,
  previewDateLabel,
  previewNamesLabel,
  restoreBackup,
  type BackupFile,
} from '../../data/backup'
import { readPersistence } from '../../data/persistence'
import { shouldSuggestInstall } from '../../data/storage'
import { loadTier, saveTier, type QualityTier } from '../../ui/render/quality'
import { QualitySettings } from '../../ui/render/QualitySettings'
import { DemoPackPanel } from '../fieldscan/DemoPackPanel'
import { removeDemoPack } from '../../fieldscan/packStore'
import { useSwReadiness } from '../landing/useSwReadiness'
import { confirmKeyDown } from '../../ui/confirmTrap'
import type { StorageStatus } from '../useStorageState'
import { PageLayout } from '../PageLayout'

const t = strings.backup

interface DataSummary {
  profiles: number
  progress: number
  classes: number
  results: number
  fieldNotes: number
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
  const [messageTone, setMessageTone] = useState<'ok' | 'error'>('ok')
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [pendingClear, setPendingClear] = useState(false)
  const [summary, setSummary] = useState<DataSummary | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [summaryRefresh, setSummaryRefresh] = useState(0)
  const usable = storage === 'ok'
  const [storageAtRisk, setStorageAtRisk] = useState(false)
  const [tier, setTier] = useState<QualityTier>(() => loadTier())
  const { state: swState, retry: retrySw } = useSwReadiness()
  const l = strings.landing

  useEffect(() => {
    if (!usable) {
      setSummary(null)
      setSummaryLoading(false)
      return
    }
    let live = true
    setSummaryLoading(true)
    Promise.all([
      db.profiles.count(),
      db.classes.count(),
      db.results.count(),
      db.meta.where('key').startsWith('experimentSession:').count(),
      db.meta.where('key').startsWith('fieldObservation:').count(),
    ])
      .then(([profiles, classes, results, labSessions, fieldNotes]) => {
        if (live) {
          setSummary({ profiles, progress: labSessions, classes, results, fieldNotes })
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
  const clearRef = useRef<HTMLParagraphElement>(null)
  const clearButtonRef = useRef<HTMLButtonElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // Where focus goes once the question closes (its buttons disappear with it).
  const focusAfterClose = useRef<'status' | 'file' | 'clear' | null>(null)

  // Keyboard and screen-reader users land on the question when it opens,
  // and on the result (or back on the file picker) when it closes.
  useEffect(() => {
    if (pending) {
      confirmRef.current?.focus()
      return
    }
    if (pendingClear) {
      clearRef.current?.focus()
      return
    }
    const target = focusAfterClose.current
    focusAfterClose.current = null
    if (target === 'status') statusRef.current?.focus()
    if (target === 'file') fileRef.current?.focus()
    if (target === 'clear') clearButtonRef.current?.focus()
  }, [pending, pendingClear])

  async function onBackUp() {
    try {
      download(await exportBackup(), backupFileName(new Date()))
      { setMessage(t.backupSaved); setMessageTone('ok') }
    } catch {
      { setMessage(t.backupFailed); setMessageTone('error') }
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    // Refuse absurd files before reading them into memory; parseBackup
    // re-checks the parsed character count.
    if (file.size > MAX_BACKUP_CHARS) {
      { setMessage(t.tooLarge); setMessageTone('error') }
      return
    }
    try {
      const result = parseBackup(await file.text())
      if (result.ok) {
        { setMessage(''); setMessageTone('ok') }
        setPending(result.backup)
      } else {
        setPending(null)
        { setMessage(result.error); setMessageTone('error') }
      }
    } catch {
      setPending(null)
      { setMessage(t.restoreFailed); setMessageTone('error') }
    }
  }

  async function onConfirm() {
    if (!pending) return
    try {
      await restoreBackup(pending)
      // A v3 backup may carry the display-quality preference; apply it now
      // (it takes effect the next time a 3D-capable bench mounts).
      if (pending.settings?.renderTier) {
        saveTier(pending.settings.renderTier)
        setTier(pending.settings.renderTier)
      }
      { setMessage(t.restored); setMessageTone('ok') }
      setSummaryRefresh((n) => n + 1)
    } catch {
      { setMessage(t.restoreFailed); setMessageTone('error') }
    }
    focusAfterClose.current = 'status'
    setPending(null)
  }

  function onCancel() {
    focusAfterClose.current = 'file'
    setPending(null)
  }

  function onClearRequest() {
    setPending(null)
    setPendingClear(true)
  }

  async function onConfirmClear() {
    try {
      await clearAllData()
      // The experimental demo files and the opt-in go too (own database).
      await removeDemoPack(undefined, true).catch(() => undefined)
      { setMessage(t.cleared); setMessageTone('ok') }
      setSummaryRefresh((n) => n + 1)
    } catch {
      { setMessage(t.clearFailed); setMessageTone('error') }
    }
    focusAfterClose.current = 'status'
    setPendingClear(false)
  }

  function onCancelClear() {
    focusAfterClose.current = 'clear'
    setPendingClear(false)
  }

  const preview = pending ? backupPreview(pending) : null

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
            <div className="coast-stat"><dt>{t.fieldNotes}</dt><dd>{t.count(summary.fieldNotes)}</dd></div>
            <div className="coast-stat"><dt>{t.classes}</dt><dd>{t.count(summary.classes)}</dd></div>
            <div className="coast-stat"><dt>{t.results}</dt><dd>{t.count(summary.results)}</dd></div>
          </dl>
        ) : (
          <p className="coast-notice">{storage === 'pending' || summaryLoading ? t.summaryLoading : t.summaryUnavailable}</p>
        )}
        {usable && summary && (
          <p className="coast-help">
            {t.autosaveReady}
          </p>
        )}
      </section>

      <section className="coast-card" aria-labelledby="data-actions-title">
        <h2 id="data-actions-title">{t.actionsTitle}</h2>
        <p>{t.actionsIntro}</p>
        <div className="coast-actions">
          <button type="button" className="coast-btn coast-btn--primary" onClick={onBackUp} disabled={!usable}>
            {t.backUp}
          </button>
          <label className="coast-field coast-file-field">
            <span className="coast-btn coast-btn--quiet coast-file-btn">{t.restore}</span>
            <input
              className="coast-file-input"
              ref={fileRef}
              type="file"
              accept=".rustcoast,.json,application/json"
              onChange={onFile}
              disabled={!usable}
              aria-label={t.restore}
            />
          </label>
          <button
            ref={clearButtonRef}
            type="button"
            className="coast-btn coast-btn--quiet"
            onClick={onClearRequest}
            disabled={!usable}
          >
            {t.clearData}
          </button>
        </div>
        {pending && (
          <div className="coast-notice" role="group" aria-labelledby="restore-confirm-title" onKeyDown={(e) => confirmKeyDown(e, onCancel)}>
            <p id="restore-confirm-title" ref={confirmRef} tabIndex={-1}>
              {t.confirm}
            </p>
            {preview && (
              <div className="backup-preview">
                <p>{previewNamesLabel(preview)}</p>
                <p>{t.previewExported(previewDateLabel(preview.exportedAt))}</p>
                <p>{preview.labSessions === null ? t.previewLabSessionsKept : t.previewLabSessions(preview.labSessions)}</p>
                <p>{preview.fieldNotes === null ? t.previewFieldNotesKept : t.previewFieldNotes(preview.fieldNotes)}</p>
                <p>{t.previewCompatible}</p>
              </div>
            )}
            <div className="coast-actions">
              <button type="button" className="coast-btn" onClick={onConfirm}>{t.confirmYes}</button>
              <button type="button" className="coast-btn coast-btn--quiet" onClick={onCancel}>{t.cancel}</button>
            </div>
          </div>
        )}
        {pendingClear && (
          <div className="coast-notice" role="group" aria-labelledby="clear-confirm-title" onKeyDown={(e) => confirmKeyDown(e, onCancelClear)}>
            <p id="clear-confirm-title" ref={clearRef} tabIndex={-1}>
              {t.clearConfirm}
            </p>
            <div className="coast-actions">
              <button type="button" className="coast-btn" onClick={() => void onConfirmClear()}>{t.clearYes}</button>
              <button type="button" className="coast-btn coast-btn--quiet" onClick={onCancelClear}>{t.cancel}</button>
            </div>
          </div>
        )}
        <p ref={statusRef} role="status" tabIndex={-1} className={messageTone === 'error' && message ? 'coast-status coast-status--error' : 'coast-status'}>{message}</p>
      </section>
      <section className="coast-card coast-card--sand" aria-labelledby="data-files-title">
        <h2 id="data-files-title">{t.filesTitle}</h2>
        <p>{t.filesIntro}</p>
        <dl className="data-files">
          <dt>{t.fileBackupName}</dt><dd>{t.fileBackupJob}</dd>
          <dt>{t.fileClassPackName}</dt><dd>{t.fileClassPackJob}</dd>
          <dt>{t.fileResultsName}</dt><dd>{t.fileResultsJob}</dd>
          <dt>{t.filePortableName}</dt><dd>{t.filePortableJob}</dd>
        </dl>
      </section>

      <section className="coast-card" aria-labelledby="data-device-title">
        <h2 id="data-device-title">{t.deviceTitle}</h2>
        <dl className="data-files">
          <dt>{t.offlineLabel}</dt>
          <dd data-offline-state={swState}>
            {swState === 'standalone' ? l.swStandalone : swState === 'ready' ? l.swReady : swState === 'preparing' ? l.swPreparing : swState === 'failed' ? (
              <>{l.swFailed} <button type="button" className="coast-btn coast-btn--quiet" onClick={retrySw}>{l.swRetry}</button></>
            ) : l.swNotReady}
          </dd>
          <dt>{t.modelLabel}</dt>
          <dd data-model-state="unavailable">{t.modelStatus}</dd>
        </dl>
        <DemoPackPanel key={summaryRefresh} />
        <div className="data-quality">
          <QualitySettings tier={tier} onChange={(next) => { setTier(next); saveTier(next) }} highPermitted={tier === 'high'} />
          <p className="coast-help">{t.qualityHelp}</p>
        </div>
      </section>
      <p className="coast-help">{t.version}: {previewDateLabel(__BUILD_ID__) || __BUILD_ID__}</p>
    </PageLayout>
  )
}
