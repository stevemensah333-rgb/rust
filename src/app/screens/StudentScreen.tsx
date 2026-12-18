import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { missions } from '../../content/missions'
import { db } from '../../data/db'
import { type ClassRecord, type MissionProgress, type Profile } from '../../data/schema'
import { MAX_CLASSROOM_FILE_CHARS, parseClassPack, type ClassPackData } from '../../classroom/contracts'
import { buildStudentResultText, classProfileId, createClassProfile } from '../../classroom/service'
import { importClassPack } from '../../classroom/service'
import { routeHref, missionHref, readStudentProfileParam } from '../router'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'

const t = strings.student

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

export function StudentScreen({ storage }: { storage: StorageStatus }) {
  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [progress, setProgress] = useState<MissionProgress[]>([])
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
  const progressByMission = useMemo(() => new Map(progress.map((record) => [record.missionId, record])), [progress])
  const assignedMissions = useMemo(
    () => (selectedClass ? selectedClass.missionIds.map((id) => missions.find((m) => m.id === id)).filter((m) => m !== undefined) : []),
    [selectedClass],
  )

  useEffect(() => {
    setProgress([])
    if (!selectedProfileId || storage !== 'ok') return
    let live = true
    db.progress.where('profileId').equals(selectedProfileId).toArray()
      .then((rows) => live && setProgress(rows))
      .catch(() => live && setErrorMessage(t.importFailed))
    return () => {
      live = false
    }
  }, [selectedProfileId, storage, refreshKey])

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

  return (
    <PageLayout title={t.title} intro={t.intro} className="student-page">
      {storage === 'unavailable' && <p className="coast-notice coast-notice--error">{strings.teacher.storageUnavailable}</p>}
      {loading && <p role="status" className="coast-notice">{t.loading}</p>}
      {storage === 'pending' && !loading && <p role="status" className="coast-notice">{t.loading}</p>}

      {!loading && storage === 'ok' && classes.length === 0 && (
        <section className="coast-card coast-card--sand" aria-labelledby="student-empty-title">
          <h2 id="student-empty-title">{t.emptyTitle}</h2>
          <p>{t.emptyBody}</p>
          <p className="coast-help">{t.importHelp}</p>
          <button type="button" className="coast-btn" onClick={() => fileRef.current?.click()}>{t.importButton}</button>
          <input ref={fileRef} className="sr-only" type="file" accept=".rustcoast,application/json" onChange={onClassPackFile} tabIndex={-1} aria-hidden="true" />
          <p><a className="coast-link" href={routeHref('explore')}>{t.exploreLink}</a></p>
        </section>
      )}

      {!loading && storage === 'ok' && classes.length > 0 && (
        <div className="coast-grid">
          <section className="coast-card coast-card--spray coast-stack" aria-labelledby="student-class-title">
            <h2 id="student-class-title">{t.classLabel}</h2>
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
          </section>

          {selectedProfile ? (
            <section className="coast-card coast-stack" aria-labelledby="student-assignments-title">
              <h2 id="student-assignments-title">{t.continueTitle(selectedProfile.nickname)}</h2>
              <p>{selectedClass?.hintsEnabled ? t.hintsOn : t.hintsOff}</p>
              <h3>{t.assignmentsTitle}</h3>
              {assignedMissions.length === 0 ? (
                <p className="coast-notice">{t.noAssignments}</p>
              ) : (
                <ul className="coast-list">
                  {assignedMissions.map((mission) => {
                    const record = progressByMission.get(mission.id)
                    const status = record?.status ?? 'not-started'
                    return (
                      <li key={mission.id}>
                        <strong>{mission.title}</strong> — <span className="coast-badge" data-status={status}>{t.missionStatus[status]}</span>
                        {status === 'solved' && <span> · {t.stars(record?.stars ?? 0)}</span>}
                        <div><a className="coast-link" href={missionHref(mission.id, selectedProfile.id)}>{t.missionAction[status]} {mission.title}</a></div>
                      </li>
                    )
                  })}
                </ul>
              )}
              <section className="coast-notice" aria-labelledby="student-submit-title">
                <h3 id="student-submit-title">{t.submitTitle}</h3>
                <p>{t.submitBody}</p>
                <button type="button" className="coast-btn coast-btn--quiet" disabled={busy || assignedMissions.length === 0} onClick={() => void saveResults()}>{t.submitResults}</button>
              </section>
            </section>
          ) : (
            <section className="coast-card coast-card--sand" aria-labelledby="student-work-title">
              <h2 id="student-work-title">{t.assignmentsTitle}</h2>
              <p>{t.missingProfile}</p>
              <a className="coast-link" href={routeHref('explore')}>{t.exploreLink}</a>
            </section>
          )}
        </div>
      )}

      {pendingPack && (
        <section className="coast-card coast-card--sand" aria-labelledby="student-import-title">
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
