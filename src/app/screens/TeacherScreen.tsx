import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { strings } from '../../content/strings'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { lessonPlans } from '../../content/lessonPlans'
import { experimentTitle, experiments } from '../../content/experiments'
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
  validNickname,
  type ClassPackData,
  type ClassroomFileError,
  type ResultData,
} from '../../classroom/contracts'
import { OFFICIAL_EXPERIMENT_IDS } from '../../content/investigations'
import { demoSubmissions } from '../../classroom/demo'
import { investigationHref } from '../investigationRoute'
import { classPackChange, createLocalClassId, importClassPack, importResultData } from '../../classroom/service'
import { isTeacherUnlocked, lockTeacher, markTeacherUnlocked, saveTeacherPin, teacherPinIsSet, validTeacherPin, verifyTeacherPin } from '../../classroom/pin'
import { ClassPackSummary } from '../ClassPackSummary'
import { PageLayout } from '../PageLayout'
import { LabEvidence, ProgressTable } from '../teacher/ClassDashboard'
import type { StorageStatus } from '../useStorageState'
import { downloadJsonText } from '../download'

const t = strings.teacher

type PinMode = 'checking' | 'setup' | 'locked' | 'ready' | 'storage'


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

/** One to sixty different names, each short and never an email address. */
function validRoster(nicknames: readonly string[]): boolean {
  return nicknames.length >= 1 && nicknames.length <= 60 && nicknames.every(validNickname) && new Set(nicknames.map((n) => n.toLocaleLowerCase())).size === nicknames.length
}

function pinMessage(error: unknown): string {
  return error instanceof Error && error.message === 'pinHashUnavailable' ? t.pinUnavailable : t.pinInvalid
}

const TEACHER_VIEWS = ['classes', 'results', 'labs', 'lessons'] as const
type TeacherView = (typeof TEACHER_VIEWS)[number]
const teacherViewHref = (view: TeacherView) => (view === 'classes' ? '#/teacher' : `#/teacher?view=${view}`)

/** The part of the teacher page in the address, so Back, reload and a bookmark keep it. */
function useTeacherView(): TeacherView {
  const read = () => {
    const wanted = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('view')
    return TEACHER_VIEWS.find((v) => v === wanted) ?? 'classes'
  }
  const [view, setView] = useState<TeacherView>(read)
  useEffect(() => {
    const update = () => setView(read())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return view
}

export function TeacherScreen({ storage }: { storage: StorageStatus }) {
  const view = useTeacherView()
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
  const [addedStudents, setAddedStudents] = useState('')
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
  const [pendingResults, setPendingResults] = useState<ResultData[]>([])
  const [fileProblems, setFileProblems] = useState<string[]>([])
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
  // Messages belong to the part of the page they were said on.
  useEffect(() => {
    setStatusMessage('')
    setWorkspaceError('')
    setFileProblems([])
  }, [view])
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
    if (!name || name.length > 60) {
      setFormError(t.classNameRequired)
      return
    }
    if (!validRoster(nicknames)) {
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
    // Names are only ever added: a student who has started keeps a place in the class.
    const nicknames = [...selectedClass.nicknames, ...addedStudents.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)]
    if (!validRoster(nicknames)) {
      setWorkspaceError(t.rosterInvalid)
      return
    }
    setBusy(true)
    setWorkspaceError('')
    try {
      await putRecord('classes', {
        ...selectedClass,
        nicknames,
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
      downloadJsonText(createClassPackText(classroom), `rust-coast-class-${classroom.id}.rustcoast`)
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
    setFileProblems([])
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

  /** Reads every chosen file first. Good ones wait for one confirmation; each bad one is named with its reason. */
  async function onResultFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (files.length === 0) return
    setWorkspaceError('')
    setStatusMessage('')
    const good: ResultData[] = []
    const problems: string[] = []
    for (const file of files) {
      const note = (problem: string) => problems.push(t.fileProblem(file.name, problem))
      if (file.size > MAX_CLASSROOM_FILE_CHARS) {
        note(t.resultDamaged)
        continue
      }
      try {
        const parsed = parseResultFile(await file.text())
        if (parsed.ok) good.push(parsed.value)
        else note(parseErrorMessage(parsed.error, 'result'))
      } catch {
        note(t.resultReadFailed)
      }
    }
    setFileProblems(problems)
    setPendingResults(good)
    setPendingImportKind(good.length > 0 ? 'result' : null)
  }

  async function confirmPendingImport() {
    setBusy(true)
    setWorkspaceError('')
    if (pendingImportKind === 'pack' && pendingPack) {
      try {
        const result = await importClassPack(pendingPack)
        if (result === 'conflict' || result === 'older') setWorkspaceError(result === 'older' ? t.classPackOlder : t.classPackConflict)
        else {
          setStatusMessage(result === 'added' ? t.classPackImported : result === 'updated' ? t.classPackUpdated : t.classPackAlreadyPresent)
          setSelectedClassId(pendingPack.id)
          setRefreshKey((n) => n + 1)
        }
      } catch {
        setWorkspaceError(t.classSaveFailed)
      }
    } else if (pendingImportKind === 'result') {
      let added = 0
      let duplicates = 0
      const problems: string[] = []
      for (const result of pendingResults) {
        try {
          const outcome = await importResultData(result)
          if (outcome === 'added') added += 1
          else if (outcome === 'duplicate') duplicates += 1
          else problems.push(t.fileProblem(result.nickname, { unknownClass: t.resultUnknownClass, nicknameMismatch: t.resultNicknameMismatch, unassignedExperiment: t.resultUnassigned }[outcome]))
        } catch {
          problems.push(t.fileProblem(result.nickname, t.resultDamaged))
        }
      }
      const only = pendingResults.length === 1
      const said = [
        added > 0 && (only ? t.resultImported : t.resultsImported(added)),
        duplicates > 0 && (only ? t.resultDuplicate : t.resultsDuplicates(duplicates)),
      ]
      setStatusMessage(said.filter(Boolean).join(' '))
      setFileProblems(problems)
      if (added > 0) setRefreshKey((n) => n + 1)
    }
    setPendingPack(null)
    setPendingResults([])
    setPendingImportKind(null)
    setBusy(false)
  }

  function cancelPendingImport() {
    setPendingPack(null)
    setPendingResults([])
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

  const classSelect = (
    <div className="coast-field">
      <label htmlFor="teacher-class-select">{t.classSelectLabel}</label>
      <select id="teacher-class-select" className="coast-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
        {teacherClasses.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name}</option>)}
      </select>
    </div>
  )
  const rosterLines = (selectedClass?.nicknames ?? []).map((nickname) => <li key={nickname}>{nickname}</li>)
  return (
    <PageLayout title={t.title} intro={t.intro} className="teacher-page">
      <nav className="teacher-nav" aria-label={t.navLabel}>
        {TEACHER_VIEWS.map((v) => (
          <a key={v} href={teacherViewHref(v)} aria-current={view === v ? 'page' : undefined}>{t.views[v]}</a>
        ))}
      </nav>

      {pendingImportKind && (
        <section className="coast-card coast-card--sand" aria-labelledby="teacher-import-review-title" onKeyDown={(e) => confirmKeyDown(e, cancelPendingImport)}>
          <h2 id="teacher-import-review-title">{pendingImportKind === 'result' ? t.resultReviewTitle : t.classPackReviewTitle}</h2>
          {pendingPack && (
            <>
              <p>{pendingPack.name} · {t.rosterCount(pendingPack.nicknames.length)}</p>
              <ClassPackSummary pack={pendingPack} change={classPackChange(teacherClasses.find((c) => c.id === pendingPack.id), pendingPack)} />
            </>
          )}
          {pendingResults.length > 0 && (
            <ul className="coast-list">
              {pendingResults.map((r) => <li key={r.resultId}>{t.resultPreview(r.nickname, r.experiments.length)}</li>)}
            </ul>
          )}
          <div className="coast-actions">
            <button type="button" className="coast-btn" disabled={busy} onClick={() => void confirmPendingImport()}>{pendingImportKind === 'result' ? t.confirmImportResults : t.importClassPack}</button>
            <button type="button" className="coast-btn coast-btn--quiet" disabled={busy} onClick={cancelPendingImport}>{t.cancelImport}</button>
          </div>
        </section>
      )}

      {workspaceError && <p role="alert" className="coast-notice coast-notice--error">{workspaceError}</p>}
      {fileProblems.length > 0 && (
        <div role="alert" className="coast-notice coast-notice--error">
          {pendingImportKind === null && <p>{t.filesNotImported}</p>}
          <ul className="coast-list">{fileProblems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
        </div>
      )}
      <p role="status" className="coast-status">{statusMessage}</p>

      {view === 'classes' && formOpen && (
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
            <p className="coast-help">{t.hintsHelp}</p>
            {formError && <p role="alert" className="coast-notice coast-notice--error">{formError}</p>}
            <div className="coast-actions">
              <button type="submit" className="coast-btn" disabled={busy}>{t.saveClass}</button>
              <button type="button" className="coast-btn coast-btn--quiet" onClick={() => { setFormOpen(false); setFormError('') }}>{strings.backup.cancel}</button>
            </div>
          </form>
        </section>
      )}

      {view === 'classes' && (teacherClasses.length === 0 ? !formOpen && (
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
        <section className="coast-card coast-stack" aria-labelledby="teacher-classes-title">
          <h2 id="teacher-classes-title">{t.classListTitle}</h2>
          {classSelect}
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
                {selectedClass.experimentIds.map((id) => <li key={id}>{experimentTitle(id)}</li>)}
              </ul>
              <h3>{t.rosterTitle}</h3>
              <ul className="coast-list">{rosterLines}</ul>
              <div className="coast-actions">
                <button type="button" className="coast-btn" onClick={() => exportPack(selectedClass)}>{t.exportPack}</button>
                <button type="button" className="coast-btn coast-btn--quiet" onClick={() => { setEditedExperimentIds([...selectedClass.experimentIds]); setEditedHintsEnabled(selectedClass.hintsEnabled); setAddedStudents(''); setSettingsOpen(true) }}>{t.changeAssignments}</button>
              </div>
              {settingsOpen && (
                <div className="coast-notice" role="group" aria-labelledby="class-settings-title">
                  <h3 id="class-settings-title">{t.changeAssignments}</h3>
                  <fieldset className="coast-choice-list">
                    <legend className="coast-label">{t.assignmentsLabel}</legend>
                    <ExperimentChoices selected={editedExperimentIds} onChange={setEditedExperimentIds} />
                  </fieldset>
                  <div className="coast-field">
                    <label htmlFor="class-add-students">{t.addStudentsLabel}</label>
                    <textarea id="class-add-students" className="coast-textarea" value={addedStudents} onChange={(e) => setAddedStudents(e.target.value)} aria-describedby="class-add-students-help" />
                    <p id="class-add-students-help" className="coast-help">{t.addStudentsHelp}</p>
                  </div>
                  <label className="coast-choice"><input type="checkbox" checked={editedHintsEnabled} onChange={(e) => setEditedHintsEnabled(e.target.checked)} /><span>{t.hintsLabel}</span></label>
                  <p className="coast-help">{t.hintsHelp}</p>
                  <div className="coast-actions"><button type="button" className="coast-btn" disabled={busy} onClick={() => void saveClassSettings()}>{t.saveAssignments}</button><button type="button" className="coast-btn coast-btn--quiet" onClick={() => setSettingsOpen(false)}>{t.cancel}</button></div>
                </div>
              )}
            </>
          )}
        </section>
      ))}

      {view === 'results' && (
        <>
          <section className="coast-card" aria-labelledby="teacher-dashboard-title">
            <h2 id="teacher-dashboard-title">{t.dashboardTitle}</h2>
            {selectedClass ? (
              <>
                {classSelect}
                <label className="coast-field coast-file-field">
                  <span>{t.importResults}</span>
                  <input ref={resultInputRef} type="file" multiple accept=".rustcoast,application/json" onChange={onResultFiles} aria-label={t.importResults} />
                </label>
                <p className="coast-help">{t.resultsHelp}</p>
                <p>{t.resultsCount(classResults.length)} {t.submittedCount(submissions.length, selectedClass.nicknames.length)}</p>
                {classResults.length === 0 && <p className="coast-notice">{t.noResultsYet}</p>}
                <ProgressTable classroom={selectedClass} submissions={submissions} />
                <p className="coast-help">{t.fieldNotesNote}</p>
              </>
            ) : (
              <p>{t.resultsNeedClass} <a className="coast-link" href={teacherViewHref('classes')}>{t.createClass}</a></p>
            )}
            <p><button type="button" className="coast-btn coast-btn--quiet" onClick={() => setShowDemo(true)}>{t.demo}</button></p>
          </section>
          {selectedClass && <LabEvidence submissions={submissions} />}
        </>
      )}

      {view === 'labs' && (
        <section className="coast-card" aria-labelledby="teacher-labs-title">
          <h2 id="teacher-labs-title">{t.labPreviewsTitle}</h2>
          <LabPreviews />
        </section>
      )}

      {view === 'lessons' && (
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

      <div className="coast-actions">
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
  const submissions = useMemo(() => demoSubmissions(), [])
  // It opens from the end of the Results page, so start at its top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <PageLayout title={t.demoLabel} intro={t.demoIntro(classroomDemo.className)} className="teacher-page teacher-page--demo">
      <section className="coast-card" aria-labelledby="demo-note-title">
        <h2 id="demo-note-title">{t.dashboardTitle}</h2>
        <p className="coast-notice">{t.demoDescription}</p>
        <p>{t.submittedCount(submissions.length, classroomDemo.nicknames.length)}</p>
        <ProgressTable classroom={classroomDemo} submissions={submissions} />
        <button type="button" className="coast-btn coast-btn--quiet" onClick={onBack}>{t.demoBack}</button>
      </section>
      <LabEvidence submissions={submissions} />
      <div className="coast-actions">
        <button type="button" className="coast-btn coast-btn--quiet" onClick={onBack}>{t.demoBack}</button>
      </div>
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
