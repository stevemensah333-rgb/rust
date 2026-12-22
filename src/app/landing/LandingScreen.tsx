// The public landing page (V2 proposal §5.3): the primary website interface,
// reachable from every screen by the wordmark. It renders meaningful text and
// navigation immediately, shows the 2D miniature first, and lazy-loads the 3D
// diorama behind it. Progress actions reuse the existing validated .rustcoast
// backup format — nothing here invents a new one, and loading always asks
// before it replaces anything on this device.
//
// CANDIDATE B ("Field Guide"): an alternative art direction for the same
// page — an editorial scientific-expedition field guide. Folio masthead,
// roman-numeral chapters, ruled notebook paper, and the miniature presented
// as a framed plate. All behaviour, strings and contracts are identical to
// the merged candidate; only the markup presentation and stylesheet differ.
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AnchorIcon } from '@phosphor-icons/react/dist/csr/Anchor'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { BatteryChargingIcon } from '@phosphor-icons/react/dist/csr/BatteryCharging'
import { ChatCircleTextIcon } from '@phosphor-icons/react/dist/csr/ChatCircleText'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { CoinsIcon } from '@phosphor-icons/react/dist/csr/Coins'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { DropIcon } from '@phosphor-icons/react/dist/csr/Drop'
import { FileArrowUpIcon } from '@phosphor-icons/react/dist/csr/FileArrowUp'
import { FlaskIcon } from '@phosphor-icons/react/dist/csr/Flask'
import { GraduationCapIcon } from '@phosphor-icons/react/dist/csr/GraduationCap'
import { LightbulbIcon } from '@phosphor-icons/react/dist/csr/Lightbulb'
import { NotebookIcon } from '@phosphor-icons/react/dist/csr/Notebook'
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck'
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle'
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple'
import { WifiSlashIcon } from '@phosphor-icons/react/dist/csr/WifiSlash'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useSwReadiness } from './useSwReadiness'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { experiments } from '../../content/experiments'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import { town } from '../../content/town'
import type { TownStructureId } from '../../content/types'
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
import { useReducedMotion } from '../../ui/sky/SkyLayer'
import type { StorageStatus } from '../useStorageState'
import { experimentHref, exploreHref, parseRestored, routeHref } from '../router'
import { useTownProgress } from '../town/useTownProgress'
import { CoastDiorama } from './CoastDiorama'
import { backupCounts, continueHref, hasSavedProgress } from './landingProgress'
import { Wordmark } from './Wordmark'
import './landing.css'

const EXP_ICONS = [FlaskIcon, DropIcon, BatteryChargingIcon, ShieldCheckIcon, SparkleIcon, CoinsIcon]
const HOW_ICONS = [LightbulbIcon, FlaskIcon, NotebookIcon, ChatCircleTextIcon, ShieldCheckIcon]
const FILE_JOB_ICONS = [NotebookIcon, FileArrowUpIcon, GraduationCapIcon, DownloadSimpleIcon]
const ROMAN = ['i', 'ii', 'iii', 'iv']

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
  const progress = useTownProgress(refreshKey)
  const saved = hasSavedProgress(progress)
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

  // A mission payoff sends learners to `#/explore?restored=…`; the same
  // hand-off on the root (old links, bookmarks) forwards to the town.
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
  const counts = pending ? backupCounts(pending) : null

  return (
    <main className="landing">
      <button type="button" className="landing-skip" onClick={() => scrollTo('experiments')}>
        {t.skipToExperiments}
      </button>

      <header className="landing-header">
        <div className="landing-folio">
          <div className="landing-wrap landing-folio-inner">
            <span>{t.folioLeft}</span>
            <span className="landing-folio-right">{t.folioRight}</span>
          </div>
        </div>
        <div className="landing-wrap landing-header-inner">
          <a className="landing-wordmark" href={routeHref('home')}>
            <Wordmark subline />
          </a>
          <nav className="landing-nav" aria-label={t.navAria}>
            <button type="button" onClick={() => scrollTo('experiments')}>
              <span className="landing-nav-num" aria-hidden="true">I.</span> {t.nav.experiments}
            </button>
            <a href={routeHref('teacher')}>
              <span className="landing-nav-num" aria-hidden="true">III.</span> {t.nav.teacher}
            </a>
            <button type="button" onClick={() => scrollTo('offline')}>
              <span className="landing-nav-num" aria-hidden="true">IV.</span> {t.nav.offline}
            </button>
          </nav>
          <div className="landing-header-actions">
            <a className="landing-header-quiet" href={routeHref('data')}>{t.yourData}</a>
            <a className="landing-btn landing-btn-small" href={routeHref('explore')}>
              {t.exploreTown} <ArrowRightIcon aria-hidden="true" size={18} weight="bold" />
            </a>
          </div>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-wrap landing-hero-grid">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">{t.eyebrow}</p>
            <h1 tabIndex={-1}>
              {t.headlineBefore}
              <span className="landing-rust-word">{t.headlineRust}</span>
            </h1>
            <p className="landing-standfirst">{t.standfirst}</p>

            <div className="landing-ctas">
              {saved && (
                <a className="landing-btn landing-btn-primary" href={continueHref(progress)}>
                  {t.continueInvestigation} <ArrowRightIcon aria-hidden="true" size={20} weight="bold" />
                </a>
              )}
              <a
                className={saved ? 'landing-btn landing-btn-secondary' : 'landing-btn landing-btn-primary'}
                href={routeHref('explore')}
              >
                {t.startInvestigating} <ArrowRightIcon aria-hidden="true" size={20} weight="bold" />
              </a>
              <button
                ref={loadButtonRef}
                type="button"
                className="landing-btn landing-btn-secondary landing-btn-file"
                onClick={() => fileRef.current?.click()}
                disabled={!usable}
              >
                <UploadSimpleIcon aria-hidden="true" size={20} weight="bold" /> {t.loadProgress}
              </button>
              {saved && usable && (
                <button type="button" className="landing-btn landing-btn-quiet" onClick={() => void onSaveProgress()}>
                  <DownloadSimpleIcon aria-hidden="true" size={20} weight="bold" /> {t.saveProgress}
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
                      {preview.lastProgressAt !== null && (
                        <p>{strings.backup.previewLastProgress(previewDateLabel(preview.lastProgressAt))}</p>
                      )}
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
              <li><CheckCircleIcon aria-hidden="true" size={18} weight="bold" /> {t.offlineReadyLine}</li>
            </ul>
          </div>

          <div className="landing-plate">
            <p className="landing-plate-head">
              <span className="landing-plate-kicker">{t.plateKicker}</span>
              <span>{t.plateTitle}</span>
            </p>
            <CoastDiorama />
            <p className="landing-plate-foot" aria-hidden="true">
              <span className="landing-scale" />
              <span className="landing-plate-foot-note">Fig. 1 — not to scale; the rust is real enough.</span>
            </p>
          </div>
        </div>
      </section>

      <section className="landing-section landing-experiments" id="experiments">
        <div className="landing-wrap">
          <p className="landing-kicker">Chapter I · Experiments</p>
          <h2
            id="experiments-heading"
            tabIndex={-1}
            ref={(el) => {
              headingRefs.current.experiments = el
            }}
          >
            {t.experimentsTitle}
          </h2>
          <p className="landing-section-intro">{t.experimentsIntro}</p>

          <ol className="exp-list">
            {experiments.map((exp, i) => {
              const Icon = EXP_ICONS[i]!
              return (
                <li key={exp.id} className="exp-row">
                  <span className="exp-number" aria-hidden="true">{String(exp.number).padStart(2, '0')}</span>
                  <span className="exp-icon" aria-hidden="true">
                    <Icon size={24} weight="bold" />
                  </span>
                  <div className="exp-main">
                    <h3>
                      Experiment {exp.number}: {exp.title}
                    </h3>
                    <p className="exp-question">{exp.question}</p>
                    <p className="exp-bench">{exp.benchSummary}</p>
                    <p className="exp-town">
                      <AnchorIcon aria-hidden="true" size={15} weight="bold" /> {exp.townLink}
                    </p>
                  </div>
                  <div className="exp-action">
                    {exp.status === 'bench-ready' || exp.status === 'lab-ready' ? (
                      <p className="exp-status exp-status-ready">
                        <CheckCircleIcon aria-hidden="true" size={16} weight="bold" /> {exp.statusLine}
                      </p>
                    ) : (
                      <p className="exp-status">
                        <ClockIcon aria-hidden="true" size={16} weight="bold" /> {exp.statusLine}
                      </p>
                    )}
                    {exp.benchHref && exp.benchAction && (
                      <a className="landing-btn landing-btn-primary landing-btn-small" href={exp.benchHref}>
                        {exp.benchAction} <ArrowRightIcon aria-hidden="true" size={16} weight="bold" />
                      </a>
                    )}
                    <a className="landing-btn landing-btn-small" href={experimentHref(exp.id)}>
                      {strings.lab.openLab} <ArrowRightIcon aria-hidden="true" size={16} weight="bold" />
                    </a>
                  </div>
                </li>
              )
            })}
          </ol>
          <p className="landing-section-note">{t.experimentsNote}</p>
        </div>
      </section>

      <section className="landing-section" id="how">
        <div className="landing-wrap">
          <p className="landing-kicker">Chapter II · The method</p>
          <h2
            id="how-heading"
            tabIndex={-1}
            ref={(el) => {
              headingRefs.current.how = el
            }}
          >
            {t.howTitle}
          </h2>
          <p className="landing-section-intro">{t.howIntro}</p>
          <ol className="how-steps">
            {t.howSteps.map((step, i) => {
              const Icon = HOW_ICONS[i]!
              return (
                <li key={step.title} className="how-step">
                  <span className="how-count" aria-hidden="true">{i + 1}</span>
                  <h3>
                    <span className="how-icon" aria-hidden="true">
                      <Icon size={20} weight="bold" />
                    </span>
                    {step.title}
                  </h3>
                  <p>{step.body}</p>
                </li>
              )
            })}
          </ol>

          <h3 className="landing-subheading">{t.placesTitle}</h3>
          <p className="landing-section-intro">{t.placesIntro}</p>
          <ul className="place-list">
            {town.structures.map((s) => {
              const hasMission = missions.some((m) => m.id === s.missionId)
              const status = hasMission
                ? t.visitInTown
                : s.availability === 'playable'
                  ? t.missionBeingBuilt
                  : t.opensLater
              return (
                <li key={s.id} className="place-item">
                  <a href={routeHref('explore')}>{strings.town.names[s.id as TownStructureId]}</a>
                  <p>{t.places[s.id as TownStructureId]}</p>
                  <p className="place-status">{status}</p>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="landing-section landing-teacher" id="teachers">
        <div className="landing-wrap">
          <div className="landing-teacher-panel">
            <p className="landing-kicker">Chapter III · The expedition leader</p>
            <div className="landing-teacher-grid">
              <div>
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
                <a className="landing-btn landing-btn-primary" href={routeHref('teacher')}>
                  <GraduationCapIcon aria-hidden="true" size={20} weight="bold" /> {t.teacherCta}
                </a>
              </div>
              <ul className="landing-teacher-points">
                {t.teacherPoints.map((point) => (
                  <li key={point}>
                    <CheckCircleIcon aria-hidden="true" size={20} weight="bold" /> <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section landing-offline" id="offline">
        <div className="landing-wrap">
          <p className="landing-kicker">Chapter IV · Offline · files</p>
          <h2
            id="offline-heading"
            tabIndex={-1}
            ref={(el) => {
              headingRefs.current.offline = el
            }}
          >
            {t.offlineTitle}
          </h2>
          <p className="landing-section-intro">{t.offlineIntro}</p>

          <p className="landing-offline-status" role="status">
            {swState === 'standalone' ? (
              <>
                <CheckCircleIcon aria-hidden="true" size={18} weight="bold" /> {t.swStandalone}
              </>
            ) : swState === 'ready' ? (
              online ? (
                <>
                  <CheckCircleIcon aria-hidden="true" size={18} weight="bold" /> {t.online}{' '}
                  {t.swReady}
                </>
              ) : (
                <>
                  <WifiSlashIcon aria-hidden="true" size={18} weight="bold" /> {t.offlineNow}{' '}
                  {t.swReady}
                </>
              )
            ) : swState === 'preparing' ? (
              <>
                <ClockIcon aria-hidden="true" size={18} weight="bold" /> {t.online}{' '}
                {t.swPreparing}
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
                {online ? (
                  <CheckCircleIcon aria-hidden="true" size={18} weight="bold" />
                ) : (
                  <WifiSlashIcon aria-hidden="true" size={18} weight="bold" />
                )}{' '}
                {online ? t.online : t.offlineNow} {t.swNotReady}
              </>
            )}
          </p>

          <ul className="file-jobs">
            {t.fileJobs.map((job, i) => {
              const Icon = FILE_JOB_ICONS[i]!
              return (
                <li key={job.title} className="file-job">
                  <span className="fj-num" aria-hidden="true">{ROMAN[i]}.</span>
                  <span className="file-job-icon" aria-hidden="true">
                    <Icon size={22} weight="bold" />
                  </span>
                  <div>
                    <h3>{job.title}</h3>
                    <p>{job.body}</p>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="landing-offline-actions">
            <button
              type="button"
              className="landing-btn landing-btn-primary"
              onClick={() => {
                scrollToPanel()
                void onSaveProgress()
              }}
              disabled={!usable}
            >
              <DownloadSimpleIcon aria-hidden="true" size={20} weight="bold" /> {t.saveProgress} (.rustcoast)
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
              <UploadSimpleIcon aria-hidden="true" size={20} weight="bold" /> {t.loadProgress}
            </button>
            <span className="landing-offline-portable">
              <a
                className="landing-btn landing-btn-secondary"
                href={fromFile ? '#portable-app' : 'rust-coast-portable.html'}
                download={fromFile ? undefined : 'rust-coast.html'}
                onClick={onPortableDownload}
              >
                <DownloadSimpleIcon aria-hidden="true" size={20} weight="bold" /> {t.downloadPortable}
              </a>
              <small>{t.portableNote}</small>
            </span>
          </div>
          <p className="landing-section-note">
            <a href={routeHref('data')}>{t.yourData}</a> · {t.footerLine}
          </p>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer-inner">
          <a className="landing-wordmark" href={routeHref('home')}>
            <Wordmark light subline />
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
          <p>{t.colophon}</p>
        </div>
      </footer>
    </main>
  )
}
