import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { strings } from '../../content/strings'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { experimentTitle, experiments } from '../../content/experiments'
import { experimentDefFor } from '../../content/experimentDefs'
import { db } from '../../data/db'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import { loadExperimentSession } from '../../data/experimentSessions'
import { experimentSessionKey } from '../../data/sessionKey'
import { type ClassRecord, type Profile } from '../../data/schema'
import { MAX_CLASSROOM_FILE_CHARS, parseClassPack, type ClassPackData, type ClassroomFileError } from '../../classroom/contracts'
import { buildStudentResultText, classProfileId, createClassProfile } from '../../classroom/service'
import { classPackChange, importClassPack } from '../../classroom/service'
import { ClassPackSummary } from '../ClassPackSummary'
import { useReducedMotion } from '../../ui/useReducedMotion'
import { fieldScanHref, parseStudentSection, routeHref, readStudentProfileParam, studentHref, tasksHref, type StudentSection } from '../router'
import { investigationHref } from '../investigationRoute'
import { labNotebookEntry, type LabNotebookEntry } from '../student/labNotebook'
import { ExpeditionBlock } from '../student/ExpeditionBlock'
import { loadFieldObservations } from '../../data/fieldObservations'
import type { FieldObservationRecord } from '../../tasks/fieldObservation'
import { fieldTasks } from '../../content/tasks'
import { formatSimulatedMinutes, summaryValueText } from '../../ui/labframe/format'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'
import { downloadJsonText } from '../download'
import './student-hub.css'

const t = strings.student
const h = strings.hub


function importErrorMessage(error: ClassroomFileError): string {
  if (error === 'wrongType') return strings.teacher.packBadType
  if (error === 'newer') return strings.teacher.packNewer
  if (error === 'older') return strings.teacher.packOlder
  return strings.teacher.packDamaged
}

export function StudentScreen({ storage }: { storage: StorageStatus }) {
  const reducedMotion = useReducedMotion()
  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [labs, setLabs] = useState<LabNotebookEntry[]>([])
  const [fieldNotes, setFieldNotes] = useState<FieldObservationRecord[]>([])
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
  const assignedIds = useMemo(
    () => (selectedProfile && selectedClass ? selectedClass.experimentIds : null),
    [selectedProfile, selectedClass],
  )

  // The notebook reads each official lab's canonical saved session for this learner.
  useEffect(() => {
    setLabs([])
    setFieldNotes([])
    setProgressReady(false)
    if (storage !== 'ok') return
    let live = true
    loadFieldObservations(hubProfileId).then((rows) => live && setFieldNotes(rows))
    Promise.all(
      experiments.map(async (exp) => {
        const def = experimentDefFor(exp.id)
        if (!def) return null
        const { state } = await loadExperimentSession(hubProfileId, def)
        return labNotebookEntry(exp, def, state)
      }),
    )
      .then((rows) => {
        if (!live) return
        setLabs(rows.filter((r): r is LabNotebookEntry => r !== null))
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

  // The learner this notebook shows is part of the route (A03): the shell's
  // progress, objective and Tasks link follow it. Replacing the hash keeps
  // Back working; the event tells the shell, which listens for hash changes.
  useEffect(() => {
    if (!selectedProfile) return
    if (readStudentProfileParam(window.location.hash) === selectedProfile.id) return
    window.history.replaceState(null, '', studentHref(selectedProfile.id))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }, [selectedProfile])

  // Deep links from the shell nav (#/student?section=…) scroll to that chapter.
  useEffect(() => {
    if (loading || storage !== 'ok') return
    const go = () => {
      const section = parseStudentSection(window.location.hash)
      if (!section) return
      // The six investigations moved to Tasks (A03); old links land there, in the same scope.
      if (section === 'experiments') {
        window.location.replace(tasksHref(readStudentProfileParam(window.location.hash) ?? 'explore'))
        return
      }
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
      if (result === 'conflict' || result === 'older') {
        setErrorMessage(result === 'older' ? t.importOlder : t.importConflict)
        return
      }
      const records = await db.classes.toArray()
      setClasses(records.sort((a, b) => a.name.localeCompare(b.name)))
      // An update keeps the student who is already chosen.
      if (result !== 'updated' || selectedClassId !== pendingPack.id) setSelectedNickname('')
      setSelectedClassId(pendingPack.id)
      setPendingPack(null)
      setStatusMessage(result === 'added' ? t.classPackLoaded : result === 'updated' ? t.classPackUpdated : t.importDuplicate)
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
    try {
      // Offer to carry Explore lab work only when some assigned lab has any.
      const explore = await Promise.all(
        selectedClass.experimentIds.map((id) => db.meta.get(experimentSessionKey(EXPLORE_PROFILE_ID, id))),
      )
      if (explore.some((row) => row !== undefined)) {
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
      downloadJsonText(text, `rust-coast-results-${day}.rustcoast`)
      setStatusMessage(t.resultsSaved)
    } catch {
      setErrorMessage(t.importFailed)
    } finally {
      setBusy(false)
    }
  }

  const statusOf = (id: string) => labs.find((l) => l.experimentId === id)?.status ?? 'not-started'
  const profileLabel = selectedProfile ? h.profileNotebook(selectedProfile.nickname) : h.profileExplore
  const ready = !loading && storage === 'ok'

  return (
    <PageLayout title={t.title} intro={t.intro} className="student-page">
      {storage === 'unavailable' && <p className="coast-notice coast-notice--error">{strings.teacher.storageUnavailable}</p>}
      {loading && <p className="coast-notice">{t.loading}</p>}
      {storage === 'pending' && !loading && <p className="coast-notice">{t.loading}</p>}

      {ready && (
        <>
          <ExpeditionBlock scope={hubProfileId} refreshKey={String(refreshKey)} enabled={storage === 'ok'} />

          <section className="hub-section" aria-labelledby="hub-notebook-title">
            <h2
              id="hub-notebook-title"
              tabIndex={-1}
              ref={(el) => {
                // Old "recent" links land on the notebook too: it now lists the labs you worked on.
                sectionRefs.current.notebook = el
                sectionRefs.current.recent = el
              }}
            >
              {h.notebookTitle}
            </h2>
            <p className="hub-intro">{h.notebookIntro}</p>
            <p className="hub-profile-line">{profileLabel}</p>
            <p className="hub-save-line">
              {h.saveNote} <a className="coast-link" href={routeHref('data')}>{h.saveLink}</a>
            </p>
            {!progressReady ? (
              <p className="coast-notice">{t.loading}</p>
            ) : labs.length === 0 ? (
              <p className="hub-empty-line">{h.notebookEmpty}</p>
            ) : (
              <>
                {labs.map((lab) => (
                  <NotebookEntry key={lab.experimentId} lab={lab} href={investigationHref(lab.experimentId, hubProfileId, 'student-hub')} />
                ))}
                <details className="hub-notebook-how">
                  <summary>{h.recordedHowTitle}</summary>
                  <p>{h.recordedHowText}</p>
                </details>
              </>
            )}
          </section>

          {progressReady && (
            <section className="hub-section" aria-labelledby="hub-field-title" data-testid="notebook-field-notes">
              <h2 id="hub-field-title">{h.fieldTitle}</h2>
              <p className="hub-intro">{h.fieldIntro}</p>
              {fieldNotes.length === 0 ? (
                <p className="hub-empty-line">{h.fieldEmpty}</p>
              ) : (
                <ul className="hub-evidence hub-field-notes">
                  {fieldNotes.map((n) => (
                    <FieldNoteEntry key={n.id} note={n} scope={hubProfileId} />
                  ))}
                </ul>
              )}
              <p className="hub-save-line">
                <a className="coast-link" href={fieldScanHref(hubProfileId)}>
                  {h.fieldAdd}
                </a>
              </p>
            </section>
          )}

          {assignedIds !== null && assignedIds.length > 0 && (
            <section className="hub-section" aria-labelledby="hub-assigned-title">
              <h2 id="hub-assigned-title">{h.assignedTitle}</h2>
              <p className="hub-intro">{h.assignedNote}</p>
              <ul className="hub-rows">
                {assignedIds.map((id) => {
                  const status = statusOf(id)
                  return (
                    <li key={id} className="hub-row" data-experiment={id}>
                      <div className="hub-row-main">
                        <h3>{experimentTitle(id)}</h3>
                        <p className="hub-row-status">{h.labStatus[status]}</p>
                      </div>
                      <a className="rc-btn rc-btn--primary rc-btn--sm" href={investigationHref(id, hubProfileId, 'student-hub')}>
                        {status === 'not-started' ? h.startLab : h.openLab}
                        <span className="sr-only"> {experimentTitle(id)}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <section className="hub-section" aria-labelledby="student-class-title">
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
                {selectedClass && selectedNickname && !selectedProfile && !carryPrompt && (
                  <button type="button" className="coast-btn coast-btn--primary" disabled={busy} onClick={() => void startProfile()}>{t.startProfile}</button>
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
                  <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={() => void saveResults()}>{t.submitResults}</button>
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
          <ClassPackSummary pack={pendingPack} change={classPackChange(classes.find((c) => c.id === pendingPack.id), pendingPack)} />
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

/**
 * One lab's page in the notebook (A14): the learner's real prediction, what
 * each condition showed on the bench and what they wrote, then what is still
 * to do. Built from the saved session only; nothing here is a score.
 */
function NotebookEntry({ lab, href }: { lab: LabNotebookEntry; href: string }) {
  const todo = [...lab.stillNeeded.map((l) => l.toLowerCase()), ...(lab.explanation === 'to-do' ? [h.labExplainToDo] : [])]
  const done = lab.status !== 'attempted'
  return (
    <article className="hub-notebook-group" data-experiment={lab.experimentId} aria-labelledby={`nb-${lab.experimentId}`}>
      <div className="hub-notebook-head">
        <h3 id={`nb-${lab.experimentId}`}>{h.labHeading(lab.number, lab.title)}</h3>
        <a className="coast-link" href={href}>
          {done ? h.openLab : h.labContinue}
          <span className="sr-only"> {lab.title}</span>
        </a>
      </div>
      <p className="hub-row-status">
        {done && <CheckCircleIcon aria-hidden="true" size={16} weight="bold" />} {h.labStatus[lab.status]}
      </p>
      <p className="hub-notebook-prediction">{lab.prediction ? h.labPrediction(lab.prediction) : h.labNoPrediction}</p>
      {lab.conditions.length > 0 && (
        <>
          <h4 className="hub-notebook-sub">{h.labFoundTitle}</h4>
          <ul className="hub-evidence">
            {lab.conditions.map((c) => (
              <li key={c.conditionId} className="hub-evidence-row" data-condition={c.conditionId}>
                <strong>{c.label}</strong>
                {c.simulatedMinutes > 0 && <span className="hub-notebook-time"> · {h.labAfter(formatSimulatedMinutes(c.simulatedMinutes))}</span>}
                {c.bench.map((o) => (
                  <span key={o.channelId} className="hub-notebook-line">
                    {h.labBench(c.bench.length > 1 ? `${o.label}: ${summaryValueText(o)}` : summaryValueText(o))}
                  </span>
                ))}
                {c.notes.length === 0 ? (
                  <span className="hub-notebook-line hub-notebook-quiet">{h.labNoNote}</span>
                ) : (
                  c.notes.map((n, i) => (
                    <span key={i} className="hub-notebook-line hub-notebook-own">
                      {h.labYourNote(n.text, n.certainty ? strings.lab.certaintyShort[n.certainty] : '')}
                    </span>
                  ))
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {todo.length > 0 && <p className="hub-notebook-todo">{h.labStillToDo(todo.join(', '))}</p>}
      {lab.reflection && <p className="hub-notebook-reflection">{h.labReflection(lab.reflection)}</p>}
    </article>
  )
}

/**
 * One Field Scan note in the notebook (C08): the learner's own words and
 * ticks, where the evidence came from (own look or curated example), and the
 * related official lab. Field notes are optional and never change the six.
 */
function FieldNoteEntry({ note, scope }: { note: FieldObservationRecord; scope: string }) {
  const task = note.taskId ? fieldTasks.find((ft) => ft.id === note.taskId) : undefined
  const lab = note.relatedExperimentId ? experiments.find((e) => e.id === note.relatedExperimentId) : undefined
  return (
    <li className="hub-evidence-row" data-observation={note.id} data-provenance={note.provenance}>
      <strong>{task ? task.title : strings.fieldScan.noteFree}</strong>{' '}
      <span className="hub-notebook-time">· {strings.tasks.provenance[note.provenance]}</span>
      <span className={`hub-notebook-line${note.provenance === 'curated-example' ? '' : ' hub-notebook-own'}`}>“{note.description}”</span>
      {note.tags.length > 0 && (
        <span className="hub-notebook-line">{h.fieldSaw(note.tags.map((tag) => strings.fieldScan.tags[tag]).join('; '))}</span>
      )}
      {lab && (
        <span className="hub-notebook-line">
          <a className="coast-link" href={investigationHref(lab.id, scope, 'student-hub')}>
            {h.fieldLab(lab.title)}
          </a>
        </span>
      )}
    </li>
  )
}
