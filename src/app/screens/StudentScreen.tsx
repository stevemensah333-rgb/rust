import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { strings } from '../../content/strings'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { experiments } from '../../content/experiments'
import { missions } from '../../content/missions'
import { town } from '../../content/town'
import { db } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { type ClassRecord, type MissionProgress, type Profile } from '../../data/schema'
import { MAX_CLASSROOM_FILE_CHARS, parseClassPack, type ClassPackData } from '../../classroom/contracts'
import { buildStudentResultText, classProfileId, createClassProfile } from '../../classroom/service'
import { importClassPack } from '../../classroom/service'
import { Decor } from '../../ui/town/Decor'
import { Terrain } from '../../ui/town/Terrain'
import { useReducedMotion } from '../../ui/sky/SkyLayer'
import { experimentHref, missionHref, notebookHref, parseStudentSection, routeHref, readStudentProfileParam, type StudentSection } from '../router'
import { experimentMissionId, labStatus, notebookEvidence, recentInvestigations, type EvidenceEntry } from '../student/hubProgress'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'
import './student-hub.css'

const t = strings.student
const h = strings.hub

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function importErrorMessage(error: 'wrongType' | 'newer' | 'damaged'): string {
  if (error === 'wrongType') return strings.teacher.packBadType
  if (error === 'newer') return strings.teacher.packNewer
  return strings.teacher.packDamaged
}

const STATUS_KEY: Record<'start' | 'resume' | 'review', MissionProgress['status']> = {
  start: 'not-started',
  resume: 'in-progress',
  review: 'solved',
}

export function StudentScreen({ storage }: { storage: StorageStatus }) {
  const reducedMotion = useReducedMotion()
  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [progress, setProgress] = useState<MissionProgress[]>([])
  const [progressReady, setProgressReady] = useState(false)
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedNickname, setSelectedNickname] = useState('')
  const [pendingPack, setPendingPack] = useState<ClassPackData | null>(null)
  const [carryPrompt, setCarryPrompt] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const initialProfile = useRef(readStudentProfileParam(window.location.hash))
  const sectionRefs = useRef<Record<StudentSection, HTMLHeadingElement | null>>({
    recent: null,
    experiments: null,
    notebook: null,
  })

  useEffect(() => {
    if (storage === 'pending') return
    if (storage !== 'ok') {
      setLoading(false)
      return
    }
    let live = true
    Promise.all([db.classes.toArray(), db.profiles.toArray()])
      .then(([loadedClasses, loadedProfiles]) => {
        if (!live) return
        setClasses(loadedClasses.sort((a, b) => a.name.localeCompare(b.name)))
        setProfiles(loadedProfiles)
        const preferred = initialProfile.current
          ? loadedProfiles.find((p) => p.id === initialProfile.current && p.classId !== null)
          : undefined
        if (preferred) {
          setSelectedClassId(preferred.classId!)
          setSelectedNickname(preferred.nickname)
        } else if (loadedClasses.length === 1) {
          setSelectedClassId(loadedClasses[0]!.id)
        }
      })
      .catch(() => live && setErrorMessage(t.importFailed))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [storage, refreshKey])

  const selectedClass = classes.find((c) => c.id === selectedClassId)
  const selectedProfileId = selectedClass && selectedNickname ? classProfileId(selectedClass.id, selectedNickname) : null
  const selectedProfile = selectedProfileId ? profiles.find((p) => p.id === selectedProfileId) : undefined
  // The hub follows the class profile once one is chosen; before that it shows
  // the free Explore notebook on this device. Both are real saved state.
  const hubProfileId = selectedProfileId ?? EXPLORE_PROFILE_ID
  const progressByMission = useMemo(() => new Map(progress.map((record) => [record.missionId, record])), [progress])
  const assignedMissionIds = useMemo(
    () => (selectedProfile && selectedClass ? new Set(selectedClass.missionIds) : null),
    [selectedProfile, selectedClass],
  )

  useEffect(() => {
    setProgress([])
    setProgressReady(false)
    if (storage !== 'ok') return
    let live = true
    db.progress
      .where('profileId')
      .equals(hubProfileId)
      .toArray()
      .then((rows) => {
        if (!live) return
        setProgress(rows)
        setProgressReady(true)
      })
      .catch(() => {
        if (!live) return
        setProgressReady(true)
        setErrorMessage(t.importFailed)
      })
    return () => {
      live = false
    }
  }, [hubProfileId, storage, refreshKey])

  // Deep links from the shell nav (#/student?section=…) scroll to that chapter.
  useEffect(() => {
    if (loading || storage !== 'ok') return
    const go = () => {
      const section = parseStudentSection(window.location.hash)
      if (!section) return
      const el = sectionRefs.current[section]
      el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
      el?.focus({ preventScroll: true })
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [loading, storage, reducedMotion])

  async function onClassPackFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setErrorMessage('')
    setStatusMessage('')
    if (file.size > MAX_CLASSROOM_FILE_CHARS) {
      setErrorMessage(strings.teacher.packDamaged)
      return
    }
    try {
      const parsed = parseClassPack(await file.text())
      if (!parsed.ok) {
        setErrorMessage(importErrorMessage(parsed.error))
        setPendingPack(null)
        return
      }
      setPendingPack(parsed.value)
    } catch {
      setErrorMessage(strings.teacher.packDamaged)
      setPendingPack(null)
    }
  }

  async function loadClassPack() {
    if (!pendingPack) return
    setBusy(true)
    setErrorMessage('')
    try {
      const result = await importClassPack(pendingPack)
      if (result === 'conflict') {
        setErrorMessage(t.importConflict)
        return
      }
      const records = await db.classes.toArray()
      setClasses(records.sort((a, b) => a.name.localeCompare(b.name)))
      setSelectedClassId(pendingPack.id)
      setSelectedNickname('')
      setPendingPack(null)
      setStatusMessage(result === 'added' ? t.classPackLoaded : t.importDuplicate)
      setRefreshKey((n) => n + 1)
    } catch {
      setErrorMessage(t.importFailed)
    } finally {
      setBusy(false)
    }
  }

  async function beginProfile(copyExploreProgress: boolean) {
    if (!selectedClass || !selectedNickname) return
    setBusy(true)
    setErrorMessage('')
    try {
      const profile = await createClassProfile({ classroom: selectedClass, nickname: selectedNickname, copyExploreProgress })
      setProfiles((items) => (items.some((p) => p.id === profile.id) ? items : [...items, profile]))
      setCarryPrompt(false)
      setStatusMessage(t.continueTitle(profile.nickname))
      setRefreshKey((n) => n + 1)
    } catch {
      setErrorMessage(t.importFailed)
    } finally {
      setBusy(false)
    }
  }

  async function startProfile() {
    if (!selectedClass || !selectedNickname) return
    const available = new Set(selectedClass.missionIds)
    try {
      const exploreProgress = await db.progress.where('profileId').equals('explore').toArray()
      if (exploreProgress.some((row) => available.has(row.missionId))) {
        setCarryPrompt(true)
      } else {
        await beginProfile(false)
      }
    } catch {
      setErrorMessage(t.importFailed)
    }
  }

  async function saveResults() {
    if (!selectedProfile) return
    setBusy(true)
    setErrorMessage('')
    try {
      const text = await buildStudentResultText(selectedProfile.id)
      const date = new Date()
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      download(text, `rust-coast-results-${day}.rustcoast`)
      setStatusMessage(t.resultsSaved)
    } catch {
      setErrorMessage(t.importFailed)
    } finally {
      setBusy(false)
    }
  }

  const missionTitleFor = (missionId: string) =>
    missions.find((m) => m.id === missionId)?.title ??
    experiments.find((e) => experimentMissionId(e) === missionId)?.title ??
    missionId

  const recent = recentInvestigations(progress, experiments).filter((r) => r.record.status !== 'not-started')
  const evidence = notebookEvidence(progress)
  // Notebook groups: one per investigation with a run started (or saved evidence), newest first.
  const notebookGroups = useMemo(() => {
    const groups = new Map<string, { missionId: string; updatedAt: number; lines: EvidenceEntry[] }>()
    for (const r of progress) {
      if (r.status !== 'not-started') groups.set(r.missionId, { missionId: r.missionId, updatedAt: r.updatedAt, lines: [] })
    }
    for (const e of evidence) {
      const g = groups.get(e.missionId) ?? { missionId: e.missionId, updatedAt: e.updatedAt, lines: [] }
      g.lines.push(e)
      groups.set(e.missionId, g)
    }
    return [...groups.values()]
      .filter((g) => missions.some((m) => m.id === g.missionId))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }, [progress, evidence])
  const profileLabel = selectedProfile ? h.profileNotebook(selectedProfile.nickname) : h.profileExplore
  const ready = !loading && storage === 'ok'

  return (
    <PageLayout title={t.title} intro={t.intro} className="student-page">
      {storage === 'unavailable' && <p className="coast-notice coast-notice--error">{strings.teacher.storageUnavailable}</p>}
      {loading && <p role="status" className="coast-notice">{t.loading}</p>}
      {storage === 'pending' && !loading && <p role="status" className="coast-notice">{t.loading}</p>}

      {ready && (
        <>
          <figure className="hub-plate">
            <svg
              className="hub-plate-scene"
              viewBox={`0 0 ${town.world.w} ${town.world.h}`}
              aria-hidden="true"
              focusable="false"
              preserveAspectRatio="xMidYMid slice"
            >
              <Terrain />
              <Decor />
            </svg>
            <figcaption className="hub-plate-cap">
              <span>{h.scenicCaption}</span>
              <a className="rc-btn rc-btn--primary rc-btn--sm" href={routeHref('explore')}>
                {h.openTown} <ArrowRightIcon aria-hidden="true" size={18} weight="bold" />
              </a>
            </figcaption>
          </figure>

          <section className="hub-section" aria-labelledby="hub-recent-title">
            <p className="rc-kicker">{h.recentKicker}</p>
            <h2
              id="hub-recent-title"
              tabIndex={-1}
              ref={(el) => {
                sectionRefs.current.recent = el
              }}
            >
              {h.recentTitle}
            </h2>
            <p className="hub-profile-line">{profileLabel}</p>
            {!progressReady ? (
              <p role="status" className="coast-notice">{t.loading}</p>
            ) : recent.length === 0 ? (
              <div className="coast-card coast-card--sand hub-empty">
                <h3>{h.recentEmptyTitle}</h3>
                <p>{h.recentEmptyBody}</p>
              </div>
            ) : (
              <ul className="hub-rows">
                {recent.map((row) => {
                  const verb = t.missionAction[row.record.status]
                  return (
                    <li key={row.record.id} className="hub-row">
                      <div className="hub-row-main">
                        <h3>{row.exp ? `Experiment ${row.exp.number}: ${row.exp.title}` : missionTitleFor(row.missionId)}</h3>
                        {row.exp && <p className="hub-row-q">{row.exp.question}</p>}
                        <p className="hub-row-status">
                          {row.record.status === 'solved' && <CheckCircleIcon aria-hidden="true" size={16} weight="bold" />}{' '}
                          {t.missionStatus[row.record.status]}
                          {row.record.status === 'solved' && <> · {t.stars(row.record.stars)}</>}
                        </p>
                      </div>
                      <a className="rc-btn rc-btn--primary rc-btn--sm" href={missionHref(row.missionId, hubProfileId)}>
                        {verb} {missionTitleFor(row.missionId)}
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="hub-section" aria-labelledby="hub-experiments-title">
            <p className="rc-kicker">{h.catalogueKicker}</p>
            <h2
              id="hub-experiments-title"
              tabIndex={-1}
              ref={(el) => {
                sectionRefs.current.experiments = el
              }}
            >
              {h.catalogueTitle}
            </h2>
            <p className="hub-intro">{h.catalogueIntro}</p>
            <ol className="hub-labs">
              {experiments.map((exp) => {
                const missionId = experimentMissionId(exp)
                const status = labStatus(exp, missionId ? progressByMission.get(missionId) : undefined, assignedMissionIds)
                const labLink = (
                  <a className="rc-btn rc-btn--quiet rc-btn--sm" href={experimentHref(exp.id, hubProfileId)}>
                    {strings.lab.openLab}
                  </a>
                )
                return (
                  <li key={exp.id} className="hub-lab">
                    <span className="hub-lab-num" aria-hidden="true">
                      {String(exp.number).padStart(2, '0')}
                    </span>
                    <div className="hub-lab-main">
                      <h3>{exp.title}</h3>
                      <p className="hub-lab-q">{exp.question}</p>
                      <p className="hub-lab-bench">{exp.benchSummary}</p>
                      <p className="hub-lab-town">{exp.townLink}</p>
                    </div>
                    <div className="hub-lab-action">
                      {status === 'lab-ready' && (
                        <>
                          <p className="hub-lab-status">
                            <CheckCircleIcon aria-hidden="true" size={16} weight="bold" /> {exp.statusLine}
                          </p>
                          {labLink}
                        </>
                      )}
                      {status === 'lab-basic' && (
                        <>
                          <p className="hub-lab-status">
                            <ClockIcon aria-hidden="true" size={16} weight="bold" /> {exp.statusLine}
                          </p>
                          {labLink}
                        </>
                      )}
                      {status === 'assigned-only' && (
                        <>
                          <p className="hub-lab-status">{h.assignedOnly}</p>
                          {labLink}
                        </>
                      )}
                      {(status === 'start' || status === 'resume' || status === 'review') && missionId && (
                        <>
                          <p className="hub-lab-status">
                            {status === 'review' && <CheckCircleIcon aria-hidden="true" size={16} weight="bold" />}{' '}
                            {t.missionStatus[STATUS_KEY[status]]}
                            {status === 'review' && <> · {t.stars(progressByMission.get(missionId)?.stars ?? 0)}</>}
                          </p>
                          <a className="rc-btn rc-btn--primary rc-btn--sm" href={missionHref(missionId, hubProfileId)}>
                            {t.missionAction[STATUS_KEY[status]]} {missionTitleFor(missionId)}
                          </a>
                          {labLink}
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="hub-section" aria-labelledby="hub-notebook-title">
            <p className="rc-kicker">{h.notebookKicker}</p>
            <h2
              id="hub-notebook-title"
              tabIndex={-1}
              ref={(el) => {
                sectionRefs.current.notebook = el
              }}
            >
              {h.notebookTitle}
            </h2>
            <p className="hub-intro">{h.notebookIntro}</p>
            {!progressReady ? (
              <p role="status" className="coast-notice">{t.loading}</p>
            ) : notebookGroups.length === 0 ? (
              <p className="hub-empty-line">{h.notebookEmpty}</p>
            ) : (
              notebookGroups.map((group) => (
                <div key={group.missionId} className="hub-notebook-group">
                  <div className="hub-notebook-head">
                    <h3>{missionTitleFor(group.missionId)}</h3>
                    <a className="coast-link" href={notebookHref(group.missionId, hubProfileId)}>{h.openNotebook}</a>
                  </div>
                  {group.lines.length === 0 ? (
                    <p className="hub-empty-line">{h.notebookNoEvidence}</p>
                  ) : (
                    <ul className="hub-evidence">
                      {group.lines.map((entry, i) => {
                        const mission = missions.find((m) => m.id === entry.missionId)
                        const prompt =
                          mission?.prediction.id === entry.questionId ? mission.prediction.prompt : h.evidenceQuestion
                        const metal = entry.answer ? (strings.bench.metals[entry.answer as keyof typeof strings.bench.metals] ?? entry.answer) : null
                        return (
                          <li key={`${entry.missionId}-${entry.questionId}-${i}`} className="hub-evidence-row">
                            “{prompt}”
                            {metal && <> · {h.evidenceAnswered(metal)}</>} ·{' '}
                            <span className={entry.correct ? 'hub-ev-ok' : 'hub-ev-not'}>
                              {entry.correct ? '✓' : '✗'} {entry.correct ? h.evidenceCorrect : h.evidenceNotYet}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="hub-section" aria-labelledby="student-class-title">
            <p className="rc-kicker">{h.classKicker}</p>
            <h2 id="student-class-title">{h.classTitle}</h2>

            {classes.length === 0 ? (
              <div className="coast-card coast-card--sand">
                <h3 id="student-empty-title">{t.emptyTitle}</h3>
                <p>{t.emptyBody}</p>
                <p className="coast-help">{t.importHelp}</p>
                <button type="button" className="coast-btn" onClick={() => fileRef.current?.click()}>{t.importButton}</button>
                <input ref={fileRef} className="sr-only" type="file" accept=".rustcoast,application/json" onChange={onClassPackFile} tabIndex={-1} aria-hidden="true" />
                <p><a className="coast-link" href={routeHref('explore')}>{t.exploreLink}</a></p>
              </div>
            ) : (
              <div className="coast-card coast-card--spray coast-stack">
                <div className="coast-field">
                  <label htmlFor="student-class">{t.classLabel}</label>
                  <select id="student-class" className="coast-select" value={selectedClassId} onChange={(e) => { setSelectedClassId(e.target.value); setSelectedNickname(''); setCarryPrompt(false); setErrorMessage('') }}>
                    <option value="">{t.selectClass}</option>
                    {classes.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name}</option>)}
                  </select>
                </div>
                {selectedClass && (
                  <div className="coast-field">
                    <label htmlFor="student-nickname">{t.nicknameLabel}</label>
                    <select id="student-nickname" className="coast-select" value={selectedNickname} onChange={(e) => { setSelectedNickname(e.target.value); setCarryPrompt(false); setErrorMessage('') }}>
                      <option value="">{t.selectNickname}</option>
                      {selectedClass.nicknames.map((nickname) => <option key={nickname} value={nickname}>{nickname}</option>)}
                    </select>
                  </div>
                )}
                {selectedClass && <p className="coast-help">{selectedClass.hintsEnabled ? t.hintsOn : t.hintsOff}</p>}
                {selectedClass && selectedClass.missionIds.length === 0 && <p className="coast-notice">{t.noAssignments}</p>}
                {selectedClass && selectedClass.missionIds.length > 0 && selectedNickname && !selectedProfile && !carryPrompt && (
                  <button type="button" className="coast-btn" disabled={busy} onClick={() => void startProfile()}>{t.startProfile}</button>
                )}
                {carryPrompt && (
                  <div className="coast-notice" role="group" aria-labelledby="carry-title">
                    <h3 id="carry-title">{t.carryTitle}</h3>
                    <p>{t.carryBody}</p>
                    <div className="coast-actions">
                      <button type="button" className="coast-btn" disabled={busy} onClick={() => void beginProfile(true)}>{t.copyProgress}</button>
                      <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={() => void beginProfile(false)}>{t.startFresh}</button>
                    </div>
                  </div>
                )}
                <hr className="coast-divider" />
                <label className="coast-field coast-file-field">
                  <span>{t.importButton}</span>
                  <input type="file" accept=".rustcoast,application/json" onChange={onClassPackFile} aria-label={strings.classroom.importInput} />
                </label>
              </div>
            )}

            {selectedProfile && (
              <div className="coast-card coast-stack hub-profile-card">
                <h3 id="student-assignments-title">{t.continueTitle(selectedProfile.nickname)}</h3>
                <p>{selectedClass?.hintsEnabled ? t.hintsOn : t.hintsOff}</p>
                <section className="coast-notice" aria-labelledby="student-submit-title">
                  <h4 id="student-submit-title">{t.submitTitle}</h4>
                  <p>{t.submitBody}</p>
                  <button type="button" className="coast-btn coast-btn--quiet" disabled={busy || (assignedMissionIds?.size ?? 0) === 0} onClick={() => void saveResults()}>{t.submitResults}</button>
                </section>
              </div>
            )}
          </section>
        </>
      )}

      {pendingPack && (
        <section className="coast-card coast-card--sand" aria-labelledby="student-import-title" onKeyDown={(e) => confirmKeyDown(e, () => setPendingPack(null))}>
          <h2 id="student-import-title">{pendingPack.name}</h2>
          <p>{t.importReady(pendingPack.name, pendingPack.nicknames.length)}</p>
          <p>{pendingPack.missionIds.map((id) => missions.find((m) => m.id === id)?.title ?? id).join(', ')}</p>
          <div className="coast-actions">
            <button type="button" className="coast-btn" disabled={busy} onClick={() => void loadClassPack()}>{t.importButton}</button>
            <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={() => setPendingPack(null)}>{strings.backup.cancel}</button>
          </div>
        </section>
      )}
      {errorMessage && <p role="alert" className="coast-notice coast-notice--error">{errorMessage}</p>}
      <p role="status" className="coast-status">{statusMessage}</p>
    </PageLayout>
  )
}
