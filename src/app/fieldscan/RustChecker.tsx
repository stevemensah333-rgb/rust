// Field Scan: the optional rust checker, under a chosen photo (owner
// decisions, 25 Dec 2026; docs/fieldscan-release.md).
//
// Until it is released for everyone, it shows only a switch under the photo
// (also in Your data); the checker itself appears once the person on this
// device turns the preview on. Nothing downloads until the learner
// taps Download; nothing runs until they tap "Check this photo". The answer
// is one of three short lines with no number, is never saved, never becomes
// part of the note and never changes a task or the six investigations. A new
// photo, task or learner drops any answer or running check.
import { useEffect, useId, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import { checkerAccess, FIELD_SCAN_RUST_CHECKER, packBytes } from '../../fieldscan/contract'
import { canDownloadHere } from '../../fieldscan/packLoader'
import { type CheckerStatus, type InstallProblem, installChecker, readCheckerStatus, removeCheckerPack, setCheckerPreview } from '../../fieldscan/packStore'
import type { CheckOutcome } from '../../fieldscan/policy'
import { contextKey, createScanJobs } from '../../fieldscan/session'
import type { CheckerStart } from '../../fieldscan/checkerClient'
import { AmaPanel } from '../../ui/ama/AmaPanel'
import { amaForFieldSuggestion } from '../ama/amaRules'

const t = strings.fieldScanChecker
const TOTAL = packBytes(FIELD_SCAN_RUST_CHECKER)
const mb = (n: number) => (n / 1_000_000).toFixed(1)

type Phase =
  | { kind: 'idle' }
  | { kind: 'downloading'; received: number }
  | { kind: 'failed'; message: string }
  | { kind: 'checking' }
  | { kind: 'result'; outcome: CheckOutcome }
  | { kind: 'error'; message: string }

function installMessage(reason: InstallProblem): string {
  if (reason === 'cancelled') return t.cancelled
  if (reason === 'offline-file' || reason === 'not-same-origin') return t.fileUnavailable
  return t.errors[reason]
}

export function RustChecker({
  photo,
  photoId,
  scope,
  taskId,
  describeId,
}: {
  photo: File
  photoId: string
  scope: string
  taskId: string | null
  /** The learner's own description box: "Describe what you see" moves focus there. */
  describeId: string
}) {
  const uid = useId()
  const [status, setStatus] = useState<CheckerStatus | null>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [announce, setAnnounce] = useState('')
  const [amaLevel, setAmaLevel] = useState(0)
  const amaButtonRef = useRef<HTMLButtonElement>(null)
  const focusRef = useRef<HTMLButtonElement>(null)
  const [wantFocus, setWantFocus] = useState(0)
  const [jobs] = useState(createScanJobs)
  const downloadCtrl = useRef<AbortController | null>(null)
  const engineRef = useRef<Promise<CheckerStart> | null>(null)
  const key = contextKey(scope, taskId, photoId)
  const keyRef = useRef(key)
  const live = useRef(true)

  useEffect(() => {
    live.current = true
    readCheckerStatus()
      .then((s) => live.current && setStatus(s))
      .catch(() => live.current && setStatus(null))
    return () => {
      live.current = false
    }
  }, [])

  // A new photo, task or learner makes any answer stale.
  useEffect(() => {
    keyRef.current = key
    jobs.contextChanged(key)
    setPhase((p) => (p.kind === 'result' || p.kind === 'checking' || p.kind === 'error' ? { kind: 'idle' } : p))
    setAmaLevel(0)
  }, [key, jobs])

  // Leaving Field Scan (or removing the photo) stops a download and frees the checker.
  useEffect(
    () => () => {
      downloadCtrl.current?.abort()
      jobs.cancel()
      void engineRef.current?.then((r) => (r.ok ? r.session.dispose() : undefined)).catch(() => undefined)
      engineRef.current = null
    },
    [jobs],
  )

  // Keep keyboard focus on the control that replaced the one just pressed.
  useEffect(() => {
    if (wantFocus > 0) focusRef.current?.focus()
  }, [wantFocus])

  if (!status) return null
  const access = checkerAccess(status.previewOn)

  const refresh = () =>
    readCheckerStatus()
      .then((s) => live.current && setStatus(s))
      .catch(() => undefined)

  // The preview switch lives here, under the photo, so learners find it where
  // they need it. It is off by default, is kept per device and downloads
  // nothing: the Download button below still does that.
  async function setPreview(on: boolean) {
    if (!on) {
      downloadCtrl.current?.abort()
      downloadCtrl.current = null
      jobs.cancel()
      setPhase({ kind: 'idle' })
    }
    setStatus((s) => (s ? { ...s, previewOn: on } : s))
    setAnnounce(on ? t.switchedOn : t.switchedOff)
    await setCheckerPreview(on).catch(() => undefined)
    await refresh()
  }

  const previewSwitch =
    access === 'public' ? null : (
      <label className="fs-checker-optin">
        <input type="checkbox" checked={status.previewOn} onChange={(e) => void setPreview(e.target.checked)} /> {t.fieldSwitch}
      </label>
    )

  if (access === 'hidden')
    return (
      <section className="fs-demo fs-checker" aria-labelledby={`${uid}-title`} data-rust-checker-offer>
        <h3 id={`${uid}-title`} className="fs-demo-title">
          {t.title} <span className="fs-ai-tag">{t.previewTag}</span>
        </h3>
        <p className="fs-note">{t.offerIntro(mb(TOTAL))}</p>
        {previewSwitch}
        <p className="fs-note">{t.previewNote}</p>
        <p className="sr-only" role="status" aria-live="polite">
          {announce}
        </p>
      </section>
    )

  async function download() {
    downloadCtrl.current?.abort()
    const ctrl = new AbortController()
    downloadCtrl.current = ctrl
    let step = 0
    setAnnounce(t.announceStart)
    setPhase({ kind: 'downloading', received: 0 })
    setWantFocus((n) => n + 1)
    const result = await installChecker({
      pageHref: window.location.href,
      signal: ctrl.signal,
      onProgress: (received, total) => {
        if (!live.current || ctrl.signal.aborted) return
        setPhase({ kind: 'downloading', received })
        const quarter = Math.floor((received / total) * 4)
        if (quarter > step && quarter < 4) {
          step = quarter
          setAnnounce(t.announceStep(quarter * 25))
        }
      },
    })
    if (!live.current || downloadCtrl.current !== ctrl) return
    downloadCtrl.current = null
    engineRef.current = null
    if (result.ok) {
      setAnnounce(`${t.installed}. ${t.installedNote}`)
      setPhase({ kind: 'idle' })
    } else {
      const message = installMessage(result.reason)
      setAnnounce(message)
      setPhase({ kind: 'failed', message })
    }
    await refresh()
    setWantFocus((n) => n + 1)
  }

  function cancel() {
    downloadCtrl.current?.abort()
  }

  async function remove() {
    downloadCtrl.current?.abort()
    jobs.cancel()
    void engineRef.current?.then((r) => (r.ok ? r.session.dispose() : undefined)).catch(() => undefined)
    engineRef.current = null
    await removeCheckerPack().catch(() => undefined)
    setAnnounce(t.removed)
    setPhase({ kind: 'idle' })
    await refresh()
    setWantFocus((n) => n + 1)
  }

  async function check() {
    const job = jobs.start(keyRef.current)
    setAmaLevel(0)
    setPhase({ kind: 'checking' })
    try {
      const mod = await import('../../fieldscan/checkerClient')
      engineRef.current ??= mod.startChecker()
      const started = await engineRef.current
      if (!started.ok) {
        engineRef.current = null
        const message = started.reason === 'damaged' || started.reason === 'not-installed' ? t.damaged : t.startFailed
        if (jobs.accept(job, keyRef.current)) setPhase({ kind: 'error', message })
        await refresh()
        return
      }
      const outcome = await started.session.check(photo)
      if (jobs.accept(job, keyRef.current)) setPhase({ kind: 'result', outcome })
    } catch {
      if (jobs.accept(job, keyRef.current)) setPhase({ kind: 'error', message: t.startFailed })
    }
  }

  const installed = status.install === 'stored'
  const downloading = phase.kind === 'downloading'
  const outcome = phase.kind === 'result' ? phase.outcome : null

  return (
    <section className="fs-demo fs-checker" aria-labelledby={`${uid}-title`} data-rust-checker data-checker-install={status.install}>
      <h3 id={`${uid}-title`} className="fs-demo-title">
        {t.title} {access === 'preview' && <span className="fs-ai-tag">{t.previewTag}</span>}
      </h3>
      <p className="fs-note">{t.intro}</p>
      {previewSwitch}

      {!canDownloadHere(window.location.href) ? (
        <p className="fs-note" data-checker-file-unavailable>
          {t.fileUnavailable}
        </p>
      ) : (
        <>
          {!installed && !downloading && (
            <>
              {status.install === 'damaged' && phase.kind !== 'error' && <p className="fs-note">{t.damaged}</p>}
              <p className="fs-photo-actions">
                <button type="button" ref={focusRef} className="rc-btn rc-btn--sm" onClick={() => void download()}>
                  {phase.kind === 'failed' ? t.retry : status.install === 'damaged' ? t.downloadAgain : t.download(mb(TOTAL))}
                </button>
              </p>
              {phase.kind !== 'failed' && <p className="fs-note">{t.downloadNote}</p>}
              {phase.kind === 'failed' && (
                <p className="coast-notice coast-notice--error" data-checker-problem>
                  {phase.message}
                </p>
              )}
            </>
          )}

          {downloading && (
            <div className="fs-checker-progress" data-checker-downloading>
              <label htmlFor={`${uid}-progress`}>{t.downloading(mb(phase.received), mb(TOTAL))}</label>
              <progress id={`${uid}-progress`} max={TOTAL} value={phase.received} />
              <p className="fs-photo-actions">
                <button type="button" ref={focusRef} className="rc-btn rc-btn--sm" onClick={cancel}>
                  {t.cancel}
                </button>
              </p>
            </div>
          )}

          {installed && (
            <>
              <p className="fs-note" data-checker-installed>
                <strong>{t.installed}.</strong> {t.installedNote}
              </p>
              <p className="fs-photo-actions">
                <button type="button" ref={focusRef} className="rc-btn rc-btn--sm rc-btn--primary" disabled={phase.kind === 'checking'} onClick={() => void check()}>
                  {t.check}
                </button>
                <button type="button" className="rc-btn rc-btn--sm" onClick={() => void remove()}>
                  {t.remove}
                </button>
              </p>
            </>
          )}
        </>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      <div role="status" aria-live="polite" className="fs-demo-answer">
        {phase.kind === 'checking' && <p>{t.checking}</p>}
        {phase.kind === 'error' && (
          <p className="fs-demo-result" data-checker-outcome="error">
            {phase.message}
          </p>
        )}
        {outcome && (
          <>
            <p className="fs-demo-result" data-checker-outcome={outcome.kind}>
              <strong>{outcome.kind === 'possible-corrosion' ? t.outcomes.possible : outcome.kind === 'no-obvious-corrosion' ? t.outcomes.none : t.outcomes.unsuitable}</strong>
            </p>
            {outcome.kind !== 'unsuitable' && <p className="fs-note">{outcome.kind === 'possible-corrosion' ? t.outcomes.possibleNext : t.outcomes.noneNext}</p>}
          </>
        )}
      </div>
      {outcome && outcome.kind !== 'unsuitable' && (
        <>
          <p className="fs-photo-actions">
            <button type="button" className="rc-btn rc-btn--sm" onClick={() => document.getElementById(describeId)?.focus()}>
              {t.describe}
            </button>
            <button
              type="button"
              ref={amaButtonRef}
              className="rc-btn rc-btn--sm"
              aria-expanded={amaLevel > 0}
              onClick={() => setAmaLevel((n) => (n > 0 ? 0 : 1))}
            >
              {strings.ama.askAboutSuggestion}
            </button>
          </p>
          {amaLevel > 0 && (
            <AmaPanel
              line={amaForFieldSuggestion(amaLevel)}
              onMore={() => setAmaLevel((n) => n + 1)}
              onClose={() => setAmaLevel(0)}
              returnFocusRef={amaButtonRef}
            />
          )}
        </>
      )}
    </section>
  )
}
