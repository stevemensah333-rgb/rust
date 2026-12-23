import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { strings } from '../../content/strings'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { lessonPlans } from '../../content/lessonPlans'
import { experiments } from '../../content/experiments'
import { experimentDefs } from '../../content/experimentDefs'
import type { LessonPlan } from '../../content/types'
import { classroomDemo } from '../../content/classroomDemo'
import { db } from '../../data/db'
import { putRecord } from '../../data/records'
import type { ClassRecord, ResultRecord } from '../../data/schema'
import {
  createClassPackText,
  isResultData,
  MAX_CLASSROOM_FILE_CHARS,
  parseClassPack,
  parseResultFile,
  inCatalogueOrder,
  type ClassPackData,
  type ClassroomFileError,
  type ExperimentResult,
  type ResultData,
} from '../../classroom/contracts'
import { OFFICIAL_EXPERIMENT_IDS } from '../../content/investigations'
import { experimentEvidenceSummaries } from '../../classroom/evidence'
import { followUpOf, type FollowUp } from '../../classroom/followUp'
import { investigationHref } from '../investigationRoute'
import { createLocalClassId, importClassPack, importResultData } from '../../classroom/service'
import { isTeacherUnlocked, lockTeacher, markTeacherUnlocked, saveTeacherPin, teacherPinIsSet, validTeacherPin, verifyTeacherPin } from '../../classroom/pin'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'

const t = strings.teacher

type PinMode = 'checking' | 'setup' | 'locked' | 'ready' | 'storage'

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const titleOf = (id: string) => experiments.find((e) => e.id === id)?.title ?? id

/** A student's status in one lab, from their latest result file. */
function labStatusOf(record: ExperimentResult | undefined): string {
  if (!record) return t.noResult
  if (record.mastered) return t.labStatus.mastered
  return record.completed ? t.labStatus.completed : t.labStatus.attempted
}

function followUpLabel(f: FollowUp): string {
  const l = t.followUp
  switch (f.kind) {
    case 'no-file': return l.noFile
    case 'evidence-missing': return l.evidenceMissing(f.met, f.required)
    case 'explanation-unfinished': return l.explanationUnfinished
    case 'not-finished': return l.notFinished
    case 'wrong-first-try': return l.wrongFirstTry(f.count)
    case 'retries': return l.retries
    case 'all-right-first-try': return l.allRight
    case 'finished': return l.finished
  }
}

function parseErrorMessage(error: ClassroomFileError, kind: 'pack' | 'result'): string {
  if (error === 'older') return t.packOlder
  if (kind === 'pack') {
    if (error === 'wrongType') return t.packBadType
    if (error === 'newer') return t.packNewer
    return t.packDamaged
  }
  if (error === 'wrongType') return t.resultBadType
  if (error === 'newer') return t.resultNewer
  return t.resultDamaged
}

function latestSubmissions(records: readonly ResultRecord[], classId: string): ResultData[] {
  const byStudent = new Map<string, ResultData>()
  for (const record of records) {
    if (record.classId !== classId || !isResultData(record.payload) || record.payload.classId !== classId) continue
    const key = record.nickname.toLocaleLowerCase()
    const previous = byStudent.get(key)
    if (!previous || record.payload.exportedAt > previous.exportedAt) byStudent.set(key, record.payload)
  }
  return [...byStudent.values()]
}

function predictionOutcomeLabel(grade: ExperimentResult['predictionGrade']): string {
  if (grade === 'correct') return t.predRight
  if (grade === 'incorrect') return t.predWrong
  if (grade === 'ungraded') return t.predUngraded
  return t.predNotRecorded
}

function pinMessage(error: unknown): string {
  return error instanceof Error && error.message === 'pinHashUnavailable' ? t.pinUnavailable : t.pinInvalid
}

export function TeacherScreen({ storage }: { storage: StorageStatus }) {
  const [pinMode, setPinMode] = useState<PinMode>('checking')
  const [pin, setPin] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')
  const [pinError, setPinError] = useState('')
  const [teacherClasses, setTeacherClasses] = useState<ClassRecord[]>([])
  const [results, setResults] = useState<ResultRecord[]>([])
  const [selectedClassId, setSelectedClassId] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [editedExperimentIds, setEditedExperimentIds] = useState<string[]>([])
  const [editedHintsEnabled, setEditedHintsEnabled] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [className, setClassName] = useState('')
  const [rosterText, setRosterText] = useState('')
  // New classes assign all six by default; learners can open every lab either way.
  const [experimentIds, setExperimentIds] = useState<string[]>([...OFFICIAL_EXPERIMENT_IDS])
  const [hintsEnabled, setHintsEnabled] = useState(true)
  const [formError, setFormError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [workspaceError, setWorkspaceError] = useState('')
  const [pendingPack, setPendingPack] = useState<ClassPackData | null>(null)
  const [pendingResult, setPendingResult] = useState<ResultData | null>(null)
  const [pendingImportKind, setPendingImportKind] = useState<'pack' | 'result' | null>(null)
  const [busy, setBusy] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [showDemo, setShowDemo] = useState(false)
  const [printPlanId, setPrintPlanId] = useState('')
  const printPlan = lessonPlans.find((plan) => plan.id === printPlanId)

  useEffect(() => {
    if (!printPlan) return
    const frame = requestAnimationFrame(() => window.print())
    const clear = () => setPrintPlanId('')
    window.addEventListener('afterprint', clear)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('afterprint', clear)
    }
  }, [printPlan])
  const packInputRef = useRef<HTMLInputElement>(null)
  const resultInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (storage === 'pending') return
    if (storage !== 'ok') {
      setPinMode('storage')
      return
    }
    let live = true
    setPinMode('checking')
    teacherPinIsSet()
      .then((exists) => {
        if (!live) return
        setPinMode(exists ? (isTeacherUnlocked() ? 'ready' : 'locked') : 'setup')
      })
      .catch(() => live && setPinMode('storage'))
    return () => {
      live = false
    }
  }, [storage])

  useEffect(() => {
    if (pinMode !== 'ready' || storage !== 'ok') return
    let live = true
    Promise.all([db.classes.toArray(), db.results.toArray()])
      .then(([classes, imported]) => {
        if (!live) return
        const sorted = classes.sort((a, b) => a.name.localeCompare(b.name))
        setTeacherClasses(sorted)
        setResults(imported)
        setSelectedClassId((current) => sorted.some((record) => record.id === current) ? current : sorted[0]?.id ?? '')
      })
      .catch(() => live && setWorkspaceError(t.classSaveFailed))
    return () => {
      live = false
    }
  }, [pinMode, storage, refreshKey])

  const selectedClass = teacherClasses.find((record) => record.id === selectedClassId)
  const classResults = useMemo(
    () => results.filter((record) => record.classId === selectedClassId && isResultData(record.payload) && record.payload.classId === record.classId),
    [results, selectedClassId],
  )
  const submissions = useMemo(() => latestSubmissions(classResults, selectedClassId), [classResults, selectedClassId])
  const experimentRows = useMemo(() => {
    const rows: { key: string; nickname: string; experimentTitle: string; completed: boolean; attempts: number; reflection?: string; firstTryAll?: boolean; predictionText: string; misses: number }[] = []
    for (const submission of submissions) {
      for (const exp of submission.experiments) {
        const catalogue = experiments.find((d) => d.id === exp.experimentId)
        const def = experimentDefs.find((d) => d.experimentId === exp.experimentId)
        if (!catalogue || !def) continue
        const outcome = predictionOutcomeLabel(exp.predictionGrade)
        const choiceText = exp.predictionChoice
          ? def.prediction.choices.find((c) => c.id === exp.predictionChoice)?.text
          : undefined
        rows.push({
          key: `${submission.nickname}:${exp.experimentId}`,
          nickname: submission.nickname,
          experimentTitle: catalogue.title,
          completed: exp.completed,
          attempts: exp.explanationAttempts,
          reflection: exp.reflection,
          firstTryAll: exp.explanationFirstTryAll,
          predictionText: choiceText ? `${outcome}; ${t.predChoice(choiceText)}` : outcome,
          misses: exp.firstTryMisses && exp.firstTryMisses.length > 0 ? exp.firstTryMisses.length : 0,
        })
      }
    }
    return rows
  }, [submissions])
  const evidenceSummaries = useMemo(() => experimentEvidenceSummaries(submissions), [submissions])
  const latestByStudentLab = useMemo(() => {
    const map = new Map<string, ExperimentResult>()
    for (const submission of submissions) {
      for (const exp of submission.experiments) map.set(`${submission.nickname.toLocaleLowerCase()}:${exp.experimentId}`, exp)
    }
    return map
  }, [submissions])

  async function onSavePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPinError('')
    if (!validTeacherPin(pin)) {
      setPinError(t.pinInvalid)
      return
    }
    if (pin !== pinConfirm) {
      setPinError(t.pinMismatch)
      return
    }
    try {
      await saveTeacherPin(pin)
      setPin('')
      setPinConfirm('')
      setPinMode('ready')
    } catch (error) {
      setPinError(pinMessage(error))
    }
  }

  async function onUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPinError('')
    if (!validTeacherPin(pin)) {
      setPinError(t.pinInvalid)
      return
    }
    try {
      if (!(await verifyTeacherPin(pin))) {
        setPinError(t.pinWrong)
        return
      }
      setPin('')
      markTeacherUnlocked()
      setPinMode('ready')
    } catch (error) {
      setPinError(pinMessage(error))
    }
  }

  async function onCreateClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    setStatusMessage('')
    const name = className.trim()
    const nicknames = rosterText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)
    const unique = new Set(nicknames.map((value) => value.toLocaleLowerCase()))
    if (!name || name.length > 60) {
      setFormError(t.classNameRequired)
      return
    }
    if (nicknames.length < 1 || nicknames.length > 60 || unique.size !== nicknames.length || nicknames.some((value) => value.length > 32 || value.includes('@'))) {
      setFormError(t.rosterInvalid)
      return
    }
    if (experimentIds.length < 1) {
      setFormError(t.assignmentRequired)
      return
    }
    const record = {
      id: createLocalClassId(),
      name,
      nicknames,
      experimentIds: inCatalogueOrder(experimentIds),
      hintsEnabled,
      createdAt: Date.now(),
    }
    setBusy(true)
    try {
      await putRecord('classes', record)
      setClassName('')
      setRosterText('')
      setFormOpen(false)
      setStatusMessage(t.classCreated(record.name))
      setSelectedClassId(record.id)
      setRefreshKey((n) => n + 1)
    } catch {
      setFormError(t.classSaveFailed)
    } finally {
      setBusy(false)
    }
  }

  async function saveClassSettings() {
    if (!selectedClass) return
    if (editedExperimentIds.length === 0) {
      setWorkspaceError(t.assignmentRequired)
      return
    }
    setBusy(true)
    setWorkspaceError('')
    try {
      await putRecord('classes', {
        ...selectedClass,
        experimentIds: inCatalogueOrder(editedExperimentIds),
        hintsEnabled: editedHintsEnabled,
      })
      setSettingsOpen(false)
      setStatusMessage(t.assignmentsUpdated(selectedClass.name))
      setRefreshKey((n) => n + 1)
    } catch {
      setWorkspaceError(t.classSaveFailed)
    } finally {
      setBusy(false)
    }
  }

  function exportPack(classroom: ClassRecord) {
    try {
      download(createClassPackText(classroom), `rust-coast-class-${classroom.id}.rustcoast`)
      setStatusMessage(t.packSaved)
    } catch {
      setWorkspaceError(t.classSaveFailed)
    }
  }

  async function onPackFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setWorkspaceError('')
    setStatusMessage('')
    if (file.size > MAX_CLASSROOM_FILE_CHARS) {
      setWorkspaceError(t.packDamaged)
      return
    }
    try {
      const parsed = parseClassPack(await file.text())
      if (!parsed.ok) {
        setWorkspaceError(parseErrorMessage(parsed.error, 'pack'))
        return
      }
      setPendingPack(parsed.value)
      setPendingImportKind('pack')
    } catch {
      setWorkspaceError(t.packDamaged)
    }
  }

  async function onResultFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setWorkspaceError('')
    setStatusMessage('')
    if (file.size > MAX_CLASSROOM_FILE_CHARS) {
      setWorkspaceError(t.resultDamaged)
      return
    }
    try {
      const parsed = parseResultFile(await file.text())
      if (!parsed.ok) {
        setWorkspaceError(parseErrorMessage(parsed.error, 'result'))
        return
      }
      setPendingResult(parsed.value)
      setPendingImportKind('result')
    } catch {
      setWorkspaceError(t.resultReadFailed)
    }
  }

  async function confirmPendingImport() {
    setBusy(true)
    setWorkspaceError('')
    if (pendingImportKind === 'pack' && pendingPack) {
      try {
        const result = await importClassPack(pendingPack)
        if (result === 'conflict') setWorkspaceError(t.classPackConflict)
        else {
          setStatusMessage(result === 'added' ? t.classPackImported : t.classPackAlreadyPresent)
          setSelectedClassId(pendingPack.id)
          setRefreshKey((n) => n + 1)
        }
      } catch {
        setWorkspaceError(t.classSaveFailed)
      }
    } else if (pendingImportKind === 'result' && pendingResult) {
      try {
        const result = await importResultData(pendingResult)
        const messages = {
          added: t.resultImported,
          duplicate: t.resultDuplicate,
          unknownClass: t.resultUnknownClass,
          nicknameMismatch: t.resultNicknameMismatch,
          unassignedExperiment: t.resultUnassigned,
        }
        if (result === 'added' || result === 'duplicate') setStatusMessage(messages[result])
        else setWorkspaceError(messages[result])
        if (result === 'added') setRefreshKey((n) => n + 1)
      } catch {
        setWorkspaceError(t.resultDamaged)
      }
    }
    setPendingPack(null)
    setPendingResult(null)
    setPendingImportKind(null)
    setBusy(false)
  }

  function cancelPendingImport() {
    setPendingPack(null)
    setPendingResult(null)
    setPendingImportKind(null)
  }

  function lockWorkspace() {
    lockTeacher()
    setShowDemo(false)
    setPinMode('locked')
    setTeacherClasses([])
    setResults([])
  }

  if (pinMode === 'checking') {
    return <PageLayout title={t.title} intro={t.intro}><p role="status" className="coast-notice">{t.loading}</p></PageLayout>
  }

  if (pinMode === 'storage' || storage === 'unavailable') {
    return <PageLayout title={t.title} intro={t.intro}><p className="coast-notice coast-notice--error">{t.storageUnavailable}</p></PageLayout>
  }

  if (pinMode === 'setup' || pinMode === 'locked') {
    const setup = pinMode === 'setup'
    return (
      <PageLayout title={t.title} intro={t.intro} className="teacher-page">
        <section className="coast-card coast-card--sand" aria-labelledby="teacher-pin-title">
          <h2 id="teacher-pin-title">{setup ? t.pinSetupTitle : t.pinTitle}</h2>
          <p>{setup ? t.pinSetupBody : t.pinBody}</p>
          <form className="coast-form" onSubmit={(event) => void (setup ? onSavePin(event) : onUnlock(event))}>
            <div className="coast-field">
              <label htmlFor="teacher-pin">{t.pinLabel}</label>
              <input id="teacher-pin" className="coast-input" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete={setup ? 'new-password' : 'current-password'} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
            </div>
            {setup && (
              <div className="coast-field">
                <label htmlFor="teacher-pin-confirm">{t.pinConfirmLabel}</label>
                <input id="teacher-pin-confirm" className="coast-input" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" value={pinConfirm} onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
            )}
            {pinError && <p role="alert" className="coast-notice coast-notice--error">{pinError}</p>}
            <button type="submit" className="coast-btn coast-btn--primary">{setup ? t.savePin : t.unlock}</button>
          </form>
        </section>
      </PageLayout>
    )
  }

  if (showDemo) return <DemoDashboard onBack={() => setShowDemo(false)} />

  const rosterLines = (selectedClass?.nicknames ?? []).map((nickname) => <li key={nickname}>{nickname}</li>)
  return (
    <PageLayout title={t.title} intro={t.intro} className="teacher-page">
      {teacherClasses.length === 0 ? (
        <section className="coast-card coast-card--sand" aria-labelledby="teacher-empty-title">
          <h2 id="teacher-empty-title">{t.noClassesTitle}</h2>
          <p>{t.noClassesBody}</p>
          <div className="coast-actions">
            <button type="button" className="coast-btn" onClick={() => setFormOpen(true)}>{t.createClass}</button>
            <label className="coast-field coast-file-field">
              <span>{t.importClassPack}</span>
              <input ref={packInputRef} type="file" accept=".rustcoast,application/json" onChange={onPackFile} aria-label={strings.classroom.importInput} />
            </label>
          </div>
        </section>
      ) : (
        <div className="coast-grid">
          <section className="coast-card coast-card--spray coast-stack" aria-labelledby="teacher-classes-title">
            <h2 id="teacher-classes-title">{t.classListTitle}</h2>
            <div className="coast-field">
              <label htmlFor="teacher-class-select">{t.classListTitle}</label>
              <select id="teacher-class-select" className="coast-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                {teacherClasses.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name}</option>)}
              </select>
            </div>
            <div className="coast-actions">
              <button type="button" className="coast-btn" onClick={() => setFormOpen((open) => !open)}>{t.createClass}</button>
              <label className="coast-field coast-file-field">
                <span>{t.importClassPack}</span>
                <input ref={packInputRef} type="file" accept=".rustcoast,application/json" onChange={onPackFile} aria-label={strings.classroom.importInput} />
              </label>
            </div>
            {selectedClass && (
              <>
                <hr className="coast-divider" />
                <h3>{t.classDetailsTitle}: {selectedClass.name}</h3>
                <p>{t.rosterCount(selectedClass.nicknames.length)} · {selectedClass.hintsEnabled ? t.hintsOn : t.hintsOff}</p>
                <h3>{t.assignedInvestigations}</h3>
                <ul className="coast-list">
                  {selectedClass.experimentIds.map((id) => <li key={id}>{titleOf(id)}</li>)}
                </ul>
                <h3>{t.rosterTitle}</h3>
                <ul className="coast-list">{rosterLines}</ul>
                <LabPreviews />
                <button type="button" className="coast-btn" onClick={() => exportPack(selectedClass)}>{t.exportPack}</button>
                <button type="button" className="coast-btn coast-btn--quiet" onClick={() => { setEditedExperimentIds([...selectedClass.experimentIds]); setEditedHintsEnabled(selectedClass.hintsEnabled); setSettingsOpen(true) }}>{t.changeAssignments}</button>
                {settingsOpen && (
                  <div className="coast-notice" role="group" aria-labelledby="class-settings-title">
                    <h3 id="class-settings-title">{t.changeAssignments}</h3>
                    <fieldset className="coast-choice-list">
                      <legend className="coast-label">{t.assignmentsLabel}</legend>
                      <ExperimentChoices selected={editedExperimentIds} onChange={setEditedExperimentIds} />
                    </fieldset>
                    <label className="coast-choice"><input type="checkbox" checked={editedHintsEnabled} onChange={(e) => setEditedHintsEnabled(e.target.checked)} /><span>{t.hintsLabel}</span></label>
                    <div className="coast-actions"><button type="button" className="coast-btn" disabled={busy} onClick={() => void saveClassSettings()}>{t.saveAssignments}</button><button type="button" className="coast-btn coast-btn--quiet" onClick={() => setSettingsOpen(false)}>{t.cancel}</button></div>
                  </div>
                )}
                <label className="coast-field coast-file-field">
                  <span>{t.importResults}</span>
                  <input ref={resultInputRef} type="file" accept=".rustcoast,application/json" onChange={onResultFile} aria-label={t.importResults} />
                </label>
                <p className="coast-help">{t.resultsHelp}</p>
              </>
            )}
          </section>

          <div className="coast-stack">
            <section className="coast-card" aria-labelledby="teacher-dashboard-title">
              <h2 id="teacher-dashboard-title">{t.dashboardTitle}</h2>
              {selectedClass ? (
                <>
                  <p>{t.resultsCount(classResults.length)} {t.submittedCount(submissions.length, selectedClass.nicknames.length)}</p>
                  {classResults.length === 0 && <p className="coast-notice">{t.noResultsYet}</p>}
                  <div className="coast-table-wrap" role="region" aria-label={t.tableCaption} tabIndex={0}>
                    <table className="coast-table">
                      <caption className="sr-only">{t.tableCaption}</caption>
                      <thead><tr><th scope="col">{t.studentColumn}</th><th scope="col">{t.investigationColumn}</th><th scope="col">{t.statusColumn}</th><th scope="col">{t.followUpColumn}</th><th scope="col">{t.firstPredictionColumn}</th></tr></thead>
                      <tbody>
                        {selectedClass.nicknames.flatMap((nickname) => selectedClass.experimentIds.map((id) => {
                          const record = latestByStudentLab.get(`${nickname.toLocaleLowerCase()}:${id}`)
                          const followUp = followUpOf(record)
                          return <tr key={`${nickname}:${id}`} data-follow-up={followUp.kind}><th scope="row">{nickname}</th><td>{titleOf(id)}</td><td>{labStatusOf(record)}</td><td>{followUpLabel(followUp)}</td><td>{record ? predictionOutcomeLabel(record.predictionGrade) : '—'}</td></tr>
                        }))}
                      </tbody>
                    </table>
                  </div>
                  <p className="coast-help">{t.fieldNotesNote}</p>
                </>
              ) : <p>{strings.classroom.noClassSelected}</p>}
            </section>

            {selectedClass && (
              <section className="coast-card coast-card--sand" aria-labelledby="teacher-experiments-title">
                <h2 id="teacher-experiments-title">{t.experimentsTitle}</h2>
                <p>{t.experimentsIntro}</p>
                {experimentRows.length > 0 ? (
                  <>
                    {evidenceSummaries.map((evidence) => {
                      const catalogue = experiments.find((d) => d.id === evidence.experimentId)
                      const def = experimentDefs.find((d) => d.experimentId === evidence.experimentId)
                      if (!catalogue || !def) return null
                      const showOlderNote =
                        evidence.prediction.notRecorded > 0 ||
                        evidence.explanation.firstTryNotRecorded > 0 ||
                        (evidence.explanation.hadFirstTryMiss > 0 && evidence.explanation.missDetailLearners === 0)
                      return (
                        <div key={evidence.experimentId}>
                          <h3>{catalogue.title}</h3>
                          <div className="coast-table-wrap" role="region" aria-label={t.evidenceCaption(catalogue.title)} tabIndex={0}>
                            <table className="coast-table">
                              <caption className="sr-only">{t.evidenceCaption(catalogue.title)}</caption>
                              <thead><tr><th scope="col">{t.measureColumn}</th><th scope="col">{t.countColumn}</th></tr></thead>
                              <tbody>
                                <tr><th scope="row">{t.evidenceLearners}</th><td>{evidence.evidenceLearners}</td></tr>
                                <tr><th scope="row">{t.evidenceCompleted}</th><td>{evidence.completed}</td></tr>
                                <tr><th scope="row">{t.evidencePredictionRight}</th><td>{evidence.prediction.correct}</td></tr>
                                <tr><th scope="row">{t.evidencePredictionWrong}</th><td>{evidence.prediction.incorrect}</td></tr>
                                <tr><th scope="row">{t.evidencePredictionUngraded}</th><td>{evidence.prediction.ungraded}</td></tr>
                                {evidence.prediction.notRecorded > 0 && <tr><th scope="row">{t.evidencePredictionNotRecorded}</th><td>{evidence.prediction.notRecorded}</td></tr>}
                                {evidence.completed > 0 && <tr><th scope="row">{t.explanationFirstTryAllRow}</th><td>{evidence.explanation.firstTryAll}</td></tr>}
                                {evidence.completed > 0 && <tr><th scope="row">{t.explanationHadMissRow}</th><td>{evidence.explanation.hadFirstTryMiss}</td></tr>}
                                {evidence.explanation.firstTryNotRecorded > 0 && <tr><th scope="row">{t.explanationUnrecordedRow}</th><td>{evidence.explanation.firstTryNotRecorded}</td></tr>}
                                <tr><th scope="row">{t.evidenceAttemptsTotal}</th><td>{evidence.explanation.attemptsTotal}</td></tr>
                              </tbody>
                            </table>
                          </div>
                          {evidence.predictionChoices.length > 0 && (
                            <>
                              <h4>{t.choicesTitle}</h4>
                              <div className="coast-table-wrap" role="region" aria-label={t.choicesCaption(catalogue.title)} tabIndex={0}>
                                <table className="coast-table">
                                  <caption className="sr-only">{t.choicesCaption(catalogue.title)}</caption>
                                  <thead><tr><th scope="col">{t.choiceColumn}</th><th scope="col">{t.learnersColumn}</th><th scope="col">{t.rightFirstTryColumn}</th></tr></thead>
                                  <tbody>
                                    {evidence.predictionChoices.map((choice) => (
                                      <tr key={choice.choiceId}>
                                        <th scope="row">{def.prediction.choices.find((c) => c.id === choice.choiceId)?.text ?? choice.choiceId}</th>
                                        <td>{choice.count}</td>
                                        <td>{choice.correctFirstTry}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </>
                          )}
                          {evidence.explanation.missesByItem.length > 0 && (
                            <>
                              <h4>{t.missesTitle}</h4>
                              <div className="coast-table-wrap" role="region" aria-label={t.missesCaption(catalogue.title)} tabIndex={0}>
                                <table className="coast-table">
                                  <caption className="sr-only">{t.missesCaption(catalogue.title)}</caption>
                                  <thead><tr><th scope="col">{t.itemColumn}</th><th scope="col">{t.learnersColumn}</th></tr></thead>
                                  <tbody>
                                    {evidence.explanation.missesByItem.map((miss) => (
                                      <tr key={miss.itemId}>
                                        <th scope="row">{def.explanation.find((item) => item.id === miss.itemId)?.prompt ?? miss.itemId}</th>
                                        <td>{miss.count}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </>
                          )}
                          {showOlderNote && <p className="coast-help">{t.experimentOlderNote}</p>}
                          {evidence.reflections.length > 0 && (
                            <>
                              <h4>{t.reflectionsTitle}</h4>
                              <ul className="coast-list">
                                {evidence.reflections.map((reflection) => (
                                  <li key={`${reflection.nickname}:${reflection.text}`}><strong>{reflection.nickname}</strong> — “{reflection.text}”</li>
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
                      )
                    })}
                    <h3>{t.experimentRowsTitle}</h3>
                    <ul className="coast-list">
                      {experimentRows.map((row) => (
                        <li key={row.key}>
                          <strong>{row.nickname}</strong> — {row.experimentTitle} ({row.completed ? t.experimentCompleted : t.experimentInProgress}; {t.experimentAttempts(row.attempts)})
                          {row.firstTryAll !== undefined ? <> · {row.firstTryAll ? t.experimentFirstTryAll : t.experimentFirstTryNotAll}</> : null}
                          {` · ${row.predictionText}`}
                          {row.misses > 0 ? <> · {t.missesSummary(row.misses)}</> : null}
                          {row.reflection ? <> · {t.experimentReflection(row.reflection)}</> : null}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : <p>{t.experimentsEmpty}</p>}
              </section>
            )}

            {lessonPlans.length > 0 && (
              <section className="coast-card coast-card--sand" aria-labelledby="teacher-lessons-title">
                <h2 id="teacher-lessons-title">{t.lessonsTitle}</h2>
                <p>{t.lessonsIntro}</p>
                {lessonPlans.map((plan) => {
                  const experiment = plan.experimentId ? experiments.find((e) => e.id === plan.experimentId) : undefined
                  return (
                    <details key={plan.id} className="coast-details">
                      <summary>
                        <strong>{plan.title}</strong>
                        {experiment ? <> · {experiment.title}</> : null}
                      </summary>
                      <LessonPlanSections plan={plan} headingLevel={3} />
                      <p>
                        <button type="button" className="coast-btn coast-btn--quiet lesson-plan-print-btn" onClick={() => setPrintPlanId(plan.id)}>{t.printLesson}</button>
                      </p>
                    </details>
                  )
                })}
              </section>
            )}
          </div>
        </div>
      )}

      {formOpen && (
        <section className="coast-card coast-card--sand" aria-labelledby="teacher-create-title">
          <h2 id="teacher-create-title">{t.createClass}</h2>
          <form className="coast-form" onSubmit={(event) => void onCreateClass(event)}>
            <div className="coast-field">
              <label htmlFor="new-class-name">{t.classNameLabel}</label>
              <input id="new-class-name" className="coast-input" value={className} maxLength={60} onChange={(e) => setClassName(e.target.value)} required />
            </div>
            <div className="coast-field">
              <label htmlFor="new-class-roster">{t.rosterLabel}</label>
              <textarea id="new-class-roster" className="coast-textarea" value={rosterText} onChange={(e) => setRosterText(e.target.value)} aria-describedby="roster-help" required />
              <p id="roster-help" className="coast-help">{t.rosterHelp}</p>
            </div>
            <fieldset className="coast-choice-list">
              <legend className="coast-label">{t.assignmentsLabel}</legend>
              <p className="coast-help">{t.assignmentHelp}</p>
              <ExperimentChoices selected={experimentIds} onChange={setExperimentIds} />
            </fieldset>
            <label className="coast-choice">
              <input type="checkbox" checked={hintsEnabled} onChange={(e) => setHintsEnabled(e.target.checked)} />
              <span>{t.hintsLabel}</span>
            </label>
            <LabPreviews />
            {formError && <p role="alert" className="coast-notice coast-notice--error">{formError}</p>}
            <div className="coast-actions">
              <button type="submit" className="coast-btn" disabled={busy}>{t.saveClass}</button>
              <button type="button" className="coast-btn coast-btn--quiet" onClick={() => { setFormOpen(false); setFormError('') }}>{strings.backup.cancel}</button>
            </div>
          </form>
        </section>
      )}

      {pendingImportKind && (
        <section className="coast-card coast-card--sand" aria-labelledby="teacher-import-review-title" onKeyDown={(e) => confirmKeyDown(e, cancelPendingImport)}>
          <h2 id="teacher-import-review-title">{pendingImportKind === 'result' ? t.resultReviewTitle : t.classPackReviewTitle}</h2>
          {pendingPack && <p>{pendingPack.name} · {t.rosterCount(pendingPack.nicknames.length)} · {pendingPack.experimentIds.map(titleOf).join(', ')}</p>}
          {pendingResult && <p>{t.resultPreview(pendingResult.nickname, pendingResult.experiments.length)}</p>}
          <div className="coast-actions">
            <button type="button" className="coast-btn" disabled={busy} onClick={() => void confirmPendingImport()}>{pendingResult ? t.confirmImportResults : t.importClassPack}</button>
            <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={cancelPendingImport}>{t.cancelImport}</button>
          </div>
        </section>
      )}

      {workspaceError && <p role="alert" className="coast-notice coast-notice--error">{workspaceError}</p>}
      <p role="status" className="coast-status">{statusMessage}</p>
      <div className="coast-actions">
        <button type="button" className="coast-btn coast-btn--quiet" onClick={() => setShowDemo(true)}>{t.demo}</button>
        <button type="button" className="coast-btn coast-btn--quiet" onClick={lockWorkspace}>{t.lock}</button>
      </div>
      {printPlan && createPortal(
        <section className="lesson-handout" aria-hidden="true">
          <h1>{printPlan.title}</h1>
          <p>{experiments.find((e) => e.id === printPlan.experimentId)?.title}</p>
          <LessonPlanSections plan={printPlan} headingLevel={2} />
          <p className="lesson-handout-footer">{t.lessonPrintFooter}</p>
        </section>,
        document.body,
      )}
    </PageLayout>
  )
}

function LessonPlanSections({ plan, headingLevel }: { plan: LessonPlan; headingLevel: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const listSections: { title: string; items: readonly string[]; ordered?: boolean }[] = [
    { title: t.objectivesTitle, items: plan.objectives },
    { title: t.audiencePacingTitle, items: [plan.audience, plan.pacingEstimate] },
    { title: t.apparatusOverviewTitle, items: plan.apparatusOverview },
    { title: t.virtualSequenceTitle, items: plan.virtualSequence, ordered: true },
    { title: t.stepsTitle, items: plan.steps, ordered: true },
    { title: t.observationExamplesTitle, items: plan.observationExamples },
    { title: t.misconceptionsTitle, items: plan.misconceptions },
    { title: t.discussionTitle, items: plan.discussionPrompts },
    { title: t.assessmentTitle, items: plan.assessment },
    { title: t.safetyTitle, items: plan.safetyNotes },
  ]
  return (
    <>
      {listSections.map((section) => {
        const ListTag = section.ordered ? 'ol' : 'ul'
        return (
          <div key={section.title}>
            <Heading>{section.title}</Heading>
            <ListTag className={headingLevel === 3 ? 'coast-list' : undefined}>
              {section.items.map((item) => <li key={item}>{item}</li>)}
            </ListTag>
          </div>
        )
      })}
      <div>
        <Heading>{t.supervisedSafetyTitle}</Heading>
        <p>{plan.supervisedLabSafetyNote}</p>
      </div>
      {[
        { title: t.standardsTitle, items: plan.standards },
        { title: t.sourceTraceTitle, items: plan.sourceTrace },
        { title: t.modelLeavesOutTitle, items: plan.modelLeavesOut },
      ].map((section) => (
        <div key={section.title}>
          <Heading>{section.title}</Heading>
          <ul className={headingLevel === 3 ? 'coast-list' : undefined}>
            {section.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ))}
    </>
  )
}

function LabPreviews() {
  return (
    <>
      <h3>{t.labPreviewsTitle}</h3>
      <p className="coast-help">{t.labPreviewsHelp}</p>
      {experiments.map((exp) => {
        const def = experimentDefs.find((d) => d.experimentId === exp.id)
        return (
          <details key={exp.id} className="coast-details">
            <summary>
              <strong>{exp.title}</strong> · {exp.statusLine}
            </summary>
            <p>{exp.question}</p>
            <p className="coast-help">{exp.benchSummary} {exp.townLink}</p>
            {def && (
              <>
                <h4>{t.predictionLabel}</h4>
                <p>{def.prediction.prompt}</p>
                <ul className="coast-list">
                  {def.prediction.choices.map((choice) => (
                    <li key={choice.id}>{choice.text}</li>
                  ))}
                </ul>
                <p className="coast-help">{t.labCounts(def.variables.length, def.channels.length, def.explanation.length)}</p>
                <AnswerKey experimentId={exp.id} />
                {def.assumptions.length > 0 && (
                  <>
                    <h4>{t.modelLeavesOutTitle}</h4>
                    <ul className="coast-list">
                      {def.assumptions.map((assumption) => (
                        <li key={assumption}>{assumption}</li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
            <p><a href={investigationHref(exp.id, 'explore', 'teacher-preview')}>{t.openLab(exp.title)}</a></p>
          </details>
        )
      })}
    </>
  )
}

/** Teacher-only answer key for the explanation check, from the reviewed item data. */
function AnswerKey({ experimentId }: { experimentId: string }) {
  const def = experimentDefs.find((d) => d.experimentId === experimentId)
  if (!def || def.explanation.length === 0) return null
  return (
    <details className="coast-details" data-answer-key={experimentId}>
      <summary>{t.answerKeyTitle}</summary>
      <p className="coast-help">{t.answerKeyPrediction}</p>
      <ol className="coast-list">
        {def.explanation.map((item) => {
          const text = (id: string) => item.choices.find((c) => c.id === id)?.text ?? id
          let answer: string
          let extra: string | null = null
          if (item.kind === 'single') answer = text(item.correctChoiceId)
          else if (item.kind === 'multiple') answer = `${t.answerKeyAllOf} ${item.correctChoiceIds.map(text).join('; ')}`
          else {
            answer = `${t.answerKeyOrder} ${item.correctOrder.map(text).join(', ')}`
            extra = item.equivalentGroups?.map((g) => t.answerKeyEither(g.map(text).join(' and '))).join(' ') ?? null
          }
          return (
            <li key={item.id}>
              {item.prompt} <strong>{answer}</strong>
              {extra && <> <span className="coast-help">{extra}</span></>}
            </li>
          )
        })}
      </ol>
    </details>
  )
}

function DemoDashboard({ onBack }: { onBack: () => void }) {
  const title = titleOf(classroomDemo.experimentId)
  return (
    <PageLayout title={strings.teacher.demoLabel} intro={strings.teacher.demoIntro(classroomDemo.className)} className="teacher-page teacher-page--demo">
      <section className="coast-card coast-card--sand" aria-labelledby="demo-note-title">
        <h2 id="demo-note-title">{strings.teacher.demoLabel}</h2>
        <p>{strings.teacher.demoDescription}</p>
        <div className="coast-table-wrap" role="region" aria-label={strings.teacher.tableCaption} tabIndex={0}>
          <table className="coast-table">
            <caption className="sr-only">{strings.teacher.tableCaption}</caption>
            <thead><tr><th scope="col">{t.studentColumn}</th><th scope="col">{t.investigationColumn}</th><th scope="col">{t.statusColumn}</th><th scope="col">{t.firstPredictionColumn}</th></tr></thead>
            <tbody>{classroomDemo.students.map((student) => <tr key={student.nickname}><th scope="row">{student.nickname}</th><td>{title}</td><td>{t.labStatus[student.status]}</td><td>{predictionOutcomeLabel(student.prediction)}</td></tr>)}</tbody>
          </table>
        </div>
        <button type="button" className="coast-btn coast-btn--quiet" onClick={onBack}>{strings.teacher.demoBack}</button>
      </section>
    </PageLayout>
  )
}

/** Checkboxes for the six official investigations, in catalogue order. */
function ExperimentChoices({ selected, onChange }: { selected: readonly string[]; onChange: (ids: string[]) => void }) {
  return (
    <>
      {experiments.map((exp) => (
        <label className="coast-choice" key={exp.id}>
          <input
            type="checkbox"
            checked={selected.includes(exp.id)}
            onChange={(e) => onChange(e.target.checked ? inCatalogueOrder([...selected, exp.id]) : selected.filter((id) => id !== exp.id))}
          />
          <span>
            <strong>{t.experimentChoice(exp.number, exp.title)}</strong>
            <br />
            {exp.question}
          </span>
        </label>
      ))}
    </>
  )
}
