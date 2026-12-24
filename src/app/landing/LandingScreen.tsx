// The public landing page (V3.1 A02, recomposed for V3.2 G08): the entrance
// to the expedition. One cinematic first fold — the harbour town on its
// coast, a short headline and the one primary action (Start, or Continue once
// there is real progress), which always enters the central expedition hub.
// Then, quietly: the six investigations, how an investigation works, Field
// Scan and the notebook, the jobs that use this science, teacher access and
// offline use. Direct experiment access, teacher entry and the local
// .rustcoast save/load stay on this page; save and load reuse the existing
// validated backup format and always ask before replacing anything. A bundled
// still of the 3D town shows at once; the live 3D town loads lazily behind it
// and never blocks the headline or the primary action. Every section reads
// existing content (experiments, field tasks, careers); nothing is invented.
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple'
import { WifiSlashIcon } from '@phosphor-icons/react/dist/csr/WifiSlash'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useSwReadiness } from './useSwReadiness'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { careerForExperiment } from '../../content/careers'
import { experiments } from '../../content/experiments'
import { curatedExampleFor } from '../../content/fieldExamples'
import { fieldTasks } from '../../content/tasks'
import { investigationFor } from '../../content/investigations'
import { strings } from '../../content/strings'
import {
  backupFileName,
  backupPreview,
  exportBackup,
  MAX_BACKUP_CHARS,
  parseBackup,
  previewDateLabel,
  previewNamesLabel,
  restoreBackup,
  type BackupFile,
} from '../../data/backup'
import { useReducedMotion } from '../../ui/useReducedMotion'
import type { StorageStatus } from '../useStorageState'
import { exploreHref, parseRestored, routeHref } from '../router'
import { investigationHref } from '../investigationRoute'
import { CoastDiorama } from './CoastDiorama'
import { backupCounts, continueHref } from './landingProgress'
import { Wordmark } from './Wordmark'
import './landing.css'

/**
 * True once the explore learner has evidence in any official investigation
 * or application task (the C16 projection). Loaded after first paint; until
 * then the page shows Start, never a false Continue.
 */
function useInvestigationStarted(refreshKey: number): boolean {
  const [started, setStarted] = useState(false)
  useEffect(() => {
    let live = true
    void import('../../data/tasks')
      .then((m) => m.loadTaskProjection('explore'))
      .then((p) => {
        if (live) setStarted(p.tasks.some((t) => t.category !== 'field' && t.status !== 'not-started'))
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [refreshKey])
  return started
}

function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function LandingScreen({ storage }: { storage: StorageStatus }) {
  const t = strings.landing
  const reducedMotion = useReducedMotion()
  const [refreshKey, setRefreshKey] = useState(0)
  // Real progress means evidence in an official investigation (C16 projection); opening a lab is not progress.
  const saved = useInvestigationStarted(refreshKey)
  const usable = storage === 'ok'

  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const { state: swState, retry: retrySw } = useSwReadiness()

  const fileRef = useRef<HTMLInputElement>(null)
  const loadButtonRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLHeadingElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const focusAfterClose = useRef<'status' | 'load' | null>(null)
  const headingRefs = useRef<Record<string, HTMLHeadingElement | null>>({})

  // The retired shipyard mission's payoff linked to `?restored=…`; old
  // links and bookmarks with it on the root still forward to the town.
  useEffect(() => {
    const restored = parseRestored(window.location.hash)
    if (restored !== null) window.location.hash = exploreHref(restored)
  }, [])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  // Keyboard and screen-reader users land on the confirmation when it opens,
  // and on the result (or back on the Load button) when it closes.
  useEffect(() => {
    if (pending) {
      confirmRef.current?.focus()
      return
    }
    const target = focusAfterClose.current
    focusAfterClose.current = null
    if (target === 'status') statusRef.current?.focus()
    else if (target === 'load') loadButtonRef.current?.focus()
  }, [pending])

  const scrollTo = (id: string) => {
    const heading = headingRefs.current[id]
    heading?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  const scrollToPanel = () => {
    panelRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
  }

  async function onSaveProgress() {
    if (!usable) {
      setMessage(strings.backup.unavailable)
      return
    }
    try {
      downloadText(await exportBackup(), backupFileName(new Date()))
      setMessage(t.saveDone)
    } catch {
      setMessage(strings.backup.backupFailed)
    }
  }

  function onLoadFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    // Refuse absurd files before reading them into memory; parseBackup
    // re-checks the parsed character count.
    if (file.size > MAX_BACKUP_CHARS) {
      setPending(null)
      setMessage(strings.backup.tooLarge)
      scrollToPanel()
      return
    }
    void (async () => {
      try {
        const result = parseBackup(await file.text())
        if (result.ok) {
          setMessage('')
          setPending(result.backup)
        } else {
          setPending(null)
          setMessage(result.error)
          scrollToPanel()
        }
      } catch {
        setPending(null)
        setMessage(strings.backup.restoreFailed)
        scrollToPanel()
      }
    })()
  }

  async function onConfirmLoad() {
    if (!pending) return
    try {
      await restoreBackup(pending)
      setMessage(t.loadDone)
      setRefreshKey((k) => k + 1)
    } catch {
      setMessage(strings.backup.restoreFailed)
    }
    focusAfterClose.current = 'status'
    setPending(null)
  }

  function onCancelLoad() {
    focusAfterClose.current = 'load'
    setPending(null)
  }

  // From `file://` the page itself is the portable app, so the download is a
  // copy of this very document. Hosted, the build places the same single
  // file beside the site as `rust-coast-portable.html` (see package.json).
  const fromFile = window.location.protocol === 'file:'
  function onPortableDownload(e: React.MouseEvent) {
    if (!fromFile) return
    e.preventDefault()
    const html = `<!doctype html>\n${document.documentElement.outerHTML}`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'rust-coast.html'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage(t.portableSaved)
  }

  const preview = pending ? backupPreview(pending) : null
  // The notebook excerpt is the first curated field example, always labelled as one.
  const fieldNoteTask = fieldTasks[0]
  const fieldNote = fieldNoteTask ? curatedExampleFor(fieldNoteTask.id) : undefined
  const counts = pending ? backupCounts(pending) : null

  return (
    <main className="landing">
      <button type="button" className="landing-skip" onClick={() => scrollTo('experiments')}>
        {t.skipToExperiments}
      </button>

      <header className="landing-header">
        <div className="landing-wrap landing-header-inner">
          <a className="landing-wordmark" href={routeHref('home')}>
            <Wordmark />
          </a>
          <nav className="landing-nav" aria-label={t.navAria}>
            <button type="button" onClick={() => scrollTo('experiments')}>
              {t.nav.experiments}
            </button>
            <a href={routeHref('teacher')}>{t.nav.teacher}</a>
            <a href={routeHref('data')}>{t.nav.data}</a>
          </nav>
        </div>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-scene">
          <CoastDiorama ready={storage !== 'pending'} />
        </div>
        <div className="landing-wrap landing-hero-inner">
          <div className="landing-hero-copy">
            <h1 id="landing-title" tabIndex={-1}>
              {t.headline.map((line) => (
                <span key={line} className="landing-h1-line">
                  {line}{' '}
                </span>
              ))}
            </h1>
            <p className="landing-standfirst">{t.standfirst}</p>

            <div className="landing-ctas">
              <a className="landing-btn landing-btn-primary" href={continueHref()}>
                {saved ? t.continueInvestigation : t.startInvestigating}
              </a>
              <button type="button" className="landing-btn landing-btn-secondary" onClick={() => scrollTo('experiments')}>
                {t.exploreExperiments}
              </button>
            </div>

            <div className="landing-files">
              <button
                ref={loadButtonRef}
                type="button"
                className="landing-text-btn"
                onClick={() => fileRef.current?.click()}
                disabled={!usable}
              >
                <UploadSimpleIcon aria-hidden="true" size={18} weight="bold" /> {t.loadProgress}
              </button>
              {saved && usable && (
                <button type="button" className="landing-text-btn" onClick={() => void onSaveProgress()}>
                  <DownloadSimpleIcon aria-hidden="true" size={18} weight="bold" /> {t.saveProgress}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".rustcoast,.json,application/json"
                onChange={onLoadFile}
                aria-label={t.loadProgress}
                tabIndex={-1}
                aria-hidden="true"
                className="landing-file-input"
              />
            </div>
            <p className="landing-load-hint">{t.loadProgressHint}</p>

            <div ref={panelRef} className="landing-transfer">
              {storage === 'unavailable' && <p className="landing-note">{strings.backup.unavailable}</p>}
              {pending && counts && (
                <div className="landing-confirm" role="group" aria-labelledby="landing-load-title" onKeyDown={(e) => confirmKeyDown(e, onCancelLoad)}>
                  <h2 id="landing-load-title" ref={confirmRef} tabIndex={-1}>
                    {t.loadPanelTitle}
                  </h2>
                  <p>{t.loadPreview(counts.progress, counts.profiles)}</p>
                  {preview && (
                    <>
                      <p>{previewNamesLabel(preview)}</p>
                      <p>{strings.backup.previewExported(previewDateLabel(preview.exportedAt))}</p>
                      <p>
                        {preview.labSessions === null
                          ? strings.backup.previewLabSessionsKept
                          : strings.backup.previewLabSessions(preview.labSessions)}
                      </p>
                      <p>{strings.backup.previewCompatible}</p>
                    </>
                  )}
                  <p>{t.loadReplaceWarning}</p>
                  <div className="landing-confirm-actions">
                    <button type="button" className="landing-btn landing-btn-primary landing-btn-small" onClick={() => void onConfirmLoad()}>
                      {t.loadConfirm}
                    </button>
                    <button type="button" className="landing-btn landing-btn-secondary landing-btn-small" onClick={onCancelLoad}>
                      {strings.backup.cancel}
                    </button>
                  </div>
                </div>
              )}
              <p ref={statusRef} role="status" tabIndex={-1} className="landing-status">
                {message}
              </p>
            </div>

            <ul className="landing-trust">
              {t.trust.map((line) => (
                <li key={line}>
                  <CheckIcon aria-hidden="true" size={16} weight="bold" /> {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="landing-section" id="experiments" aria-labelledby="experiments-heading">
        <div className="landing-wrap">
          <div className="landing-section-head">
            <h2
              id="experiments-heading"
              tabIndex={-1}
              ref={(el) => {
                headingRefs.current.experiments = el
              }}
            >
              {t.experimentsTitle}
            </h2>
            <p>{t.experimentsIntro}</p>
          </div>
          <ol className="exp-list">
            {experiments.map((exp) => {
              const context = investigationFor(exp.id)?.contextTitle
              return (
                <li key={exp.id} className="exp-row">
                  <span className="exp-number" aria-hidden="true">
                    {exp.number}
                  </span>
                  <div className="exp-main">
                    <h3>
                      Experiment {exp.number}: {exp.title}
                      {context && <span className="exp-context"> · {context}</span>}
                    </h3>
                    <p>{exp.question}</p>
                  </div>
                  <a className="exp-open" href={investigationHref(exp.id, 'explore', 'landing')}>
                    {strings.lab.openLab}
                  </a>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      <section className="landing-section landing-how" aria-labelledby="how-heading">
        <div className="landing-wrap">
          <div className="landing-section-head">
            <h2 id="how-heading">{t.howTitle}</h2>
            <p>{t.howIntro}</p>
          </div>
          <ol className="how-steps">
            {t.howSteps.map((step) => (
              <li key={step.title} className="how-step">
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="landing-section landing-field" id="field-scan" aria-labelledby="field-heading">
        <div className="landing-wrap">
          <div className="landing-section-head">
            <h2 id="field-heading">{t.fieldTitle}</h2>
            <p>{strings.fieldScan.intro}</p>
          </div>
          <div className="field-split">
            <div className="field-col">
              <h3>{t.fieldScanTitle}</h3>
              <ul className="field-tasks">
                {fieldTasks.map((task) => (
                  <li key={task.id}>{task.title}</li>
                ))}
              </ul>
              <p>{t.fieldCurated}</p>
              <p className="field-safety">{fieldTasks[0]?.safety}</p>
              <a className="landing-link" href={routeHref('field-scan')}>
                {t.fieldOpen}
              </a>
            </div>
            <div className="field-col">
              <h3>{t.notebookTitle}</h3>
              <p>{strings.hub.notebookIntro}</p>
              <p>{strings.hub.fieldIntro}</p>
              {fieldNote && fieldNoteTask && (
                <figure className="notebook-page" aria-label={t.notebookExampleAria}>
                  <p className="notebook-page-meta">
                    <span>{strings.fieldScan.curatedLabel}</span>
                    <span>{strings.fieldScan.noteFor(fieldNoteTask.title)}</span>
                  </p>
                  <blockquote>{fieldNote.caption}</blockquote>
                </figure>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section landing-careers" aria-labelledby="careers-heading">
        <div className="landing-wrap">
          <div className="landing-section-head">
            <h2 id="careers-heading">{t.careersTitle}</h2>
            <p>{t.careersIntro}</p>
          </div>
          <ul className="career-list">
            {experiments.flatMap((exp) => {
              const career = careerForExperiment(exp.id)
              if (!career) return []
              return [
                <li key={career.id} className="career-row">
                  <h3>{career.role}</h3>
                  <p>{career.dayToDay}</p>
                  <p className="career-after">{t.careerAfter(exp.number, exp.title)}</p>
                </li>,
              ]
            })}
          </ul>
        </div>
      </section>

      <div className="landing-band">
        <div className="landing-wrap landing-band-grid">
          <section className="landing-teacher" id="teachers" aria-labelledby="teachers-heading">
            <h2
              id="teachers-heading"
              tabIndex={-1}
              ref={(el) => {
                headingRefs.current.teachers = el
              }}
            >
              {t.teacherTitle}
            </h2>
            <p>{t.teacherBody}</p>
            <a className="landing-btn landing-btn-strong" href={routeHref('teacher')}>
              {t.teacherCta}
            </a>
          </section>

          <section className="landing-offline" id="offline" aria-labelledby="offline-heading">
            <h2
              id="offline-heading"
              tabIndex={-1}
              ref={(el) => {
                headingRefs.current.offline = el
              }}
            >
              {t.offlineTitle}
            </h2>
            <p>{t.offlineIntro}</p>
            <p className="landing-offline-status" role="status">
              {swState === 'standalone' ? (
                <>
                  <CheckIcon aria-hidden="true" size={18} weight="bold" /> {t.swStandalone}
                </>
              ) : swState === 'ready' ? (
                <>
                  {online ? <CheckIcon aria-hidden="true" size={18} weight="bold" /> : <WifiSlashIcon aria-hidden="true" size={18} weight="bold" />}{' '}
                  {online ? t.online : t.offlineNow} {t.swReady}
                </>
              ) : swState === 'preparing' ? (
                <>
                  <ClockIcon aria-hidden="true" size={18} weight="bold" /> {t.online} {t.swPreparing}
                </>
              ) : swState === 'failed' ? (
                <>
                  <WarningCircleIcon aria-hidden="true" size={18} weight="bold" /> {t.swFailed}{' '}
                  <button type="button" className="landing-sw-retry" onClick={retrySw}>
                    {t.swRetry}
                  </button>
                </>
              ) : (
                <>
                  {online ? <CheckIcon aria-hidden="true" size={18} weight="bold" /> : <WifiSlashIcon aria-hidden="true" size={18} weight="bold" />}{' '}
                  {online ? t.online : t.offlineNow} {t.swNotReady}
                </>
              )}
            </p>
            <div className="landing-offline-actions">
              <button
                type="button"
                className="landing-btn landing-btn-secondary"
                onClick={() => {
                  scrollToPanel()
                  void onSaveProgress()
                }}
                disabled={!usable}
              >
                <DownloadSimpleIcon aria-hidden="true" size={18} weight="bold" /> {t.saveProgress} (.rustcoast)
              </button>
              <button
                type="button"
                className="landing-btn landing-btn-secondary"
                onClick={() => {
                  scrollToPanel()
                  fileRef.current?.click()
                }}
                disabled={!usable}
              >
                <UploadSimpleIcon aria-hidden="true" size={18} weight="bold" /> {t.loadProgress}
              </button>
            </div>
            <p className="landing-portable">
              <a
                href={fromFile ? '#portable-app' : 'rust-coast-portable.html'}
                download={fromFile ? undefined : 'rust-coast.html'}
                onClick={onPortableDownload}
              >
                {t.downloadPortable}
              </a>
              <small>{t.portableNote}</small>
            </p>
          </section>
        </div>
      </div>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer-inner">
          <a className="landing-wordmark" href={routeHref('home')}>
            <Wordmark light />
          </a>
          <nav aria-label={t.footerNavAria} className="landing-footer-nav">
            <button type="button" onClick={() => scrollTo('experiments')}>{t.nav.experiments}</button>
            <a href={routeHref('teacher')}>{t.nav.teacher}</a>
            <a href={routeHref('data')}>{t.yourData}</a>
            <a href={routeHref('explore')}>{t.exploreTown}</a>
          </nav>
        </div>
        <div className="landing-wrap landing-footer-notes">
          <p>{t.safetyNote}</p>
          <p>{t.footerLine}</p>
          <p>{t.footerCredits}</p>
        </div>
      </footer>
    </main>
  )
}
