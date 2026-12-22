import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { strings } from '../../content/strings'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { missions } from '../../content/missions'
import { lessonPlans } from '../../content/lessonPlans'
import { experiments } from '../../content/experiments'
import { experimentDefs } from '../../content/experimentDefs'
import type { LessonPlan } from '../../content/types'
import { quiz } from '../../content/quiz'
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
  type ClassPackData,
  type ExperimentResult,
  type ResultData,
} from '../../classroom/contracts'
import { experimentEvidenceSummaries, missionQuizPatterns, missionQuizSummaries } from '../../classroom/evidence'
import { investigationHref } from '../investigationRoute'
import { createLocalClassId, importClassPack, importResultData } from '../../classroom/service'
import { isTeacherUnlocked, lockTeacher, markTeacherUnlocked, saveTeacherPin, teacherPinIsSet, validTeacherPin, verifyTeacherPin } from '../../classroom/pin'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'

const t = strings.teacher

type PinMode = 'checking' | 'setup' | 'locked' | 'ready' | 'storage'

interface PatternRow {
  questionId: string
  answer: string
  count: number
}

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function parseErrorMessage(error: 'wrongType' | 'newer' | 'damaged', kind: 'pack' | 'result'): string {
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

function predictionPatterns(submissions: readonly ResultData[]): PatternRow[] {
  const counts = new Map<string, PatternRow>()
  for (const submission of submissions) {
    for (const missionResult of submission.missions) {
      for (const prediction of missionResult.predictions) {
        if (prediction.correct) continue
        const mission = missions.find((m) => m.id === missionResult.missionId)
        if (!mission) continue
        const answer = prediction.answer ? strings.bench.metals[prediction.answer] : t.answerNotRecorded
        const key = `${prediction.questionId}:${prediction.answer ?? 'unknown'}`
        const existing = counts.get(key)
        if (existing) existing.count++
        else counts.set(key, { questionId: prediction.questionId, answer, count: 1 })
      }
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.answer.localeCompare(b.answer))
}

function quizPromptsForMission(missionId: string): string[] {
  const mission = missions.find((m) => m.id === missionId)
  if (!mission) return []
  return mission.explainQuestionIds
    .map((qid) => quiz.find((q) => q.id === qid)?.prompt)
    .filter((prompt): prompt is string => Boolean(prompt))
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
  const [editedMissionIds, setEditedMissionIds] = useState<string[]>([])
  const [editedHintsEnabled, setEditedHintsEnabled] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [className, setClassName] = useState('')
  const [rosterText, setRosterText] = useState('')
  const [missionIds, setMissionIds] = useState<string[]>(missions.length ? [missions[0]!.id] : [])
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
  const patterns = useMemo(() => predictionPatterns(submissions), [submissions])
  const quizPatterns = useMemo(() => missionQuizPatterns(submissions), [submissions])
  const quizSummaries = useMemo(() => missionQuizSummaries(submissions), [submissions])
  const experimentRows = useMemo(() => {
    const rows: { key: string; nickname: string; experimentTitle: string; completed: boolean; attempts: number; reflection?: string; firstTryAll?: boolean; predictionText: string; misses: number }[] = []
    for (const submission of submissions) {
      for (const exp of submission.experiments ?? []) {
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
  const latestByStudentMission = useMemo(() => {
    const map = new Map<string, ResultData['missions'][number]>()
    for (const submission of submissions) {
      for (const mission of submission.missions) map.set(`${submission.nickname.toLocaleLowerCase()}:${mission.missionId}`, mission)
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
    if (missionIds.length < 1) {
      setFormError(t.assignmentRequired)
      return
    }
    const record = {
      id: createLocalClassId(),
      name,
      nicknames,
      missionIds: missions.filter((mission) => missionIds.includes(mission.id)).map((mission) => mission.id),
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
    if (editedMissionIds.length === 0) {
      setWorkspaceError(t.assignmentRequired)
      return
    }
    setBusy(true)
    setWorkspaceError('')
    try {
      await putRecord('classes', {
        ...selectedClass,
        missionIds: missions.filter((mission) => editedMissionIds.includes(mission.id)).map((mission) => mission.id),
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
          unassignedMission: t.resultUnassigned,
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
                <h3>{t.assignedMissions}</h3>
                <ul className="coast-list">
                  {selectedClass.missionIds.map((id) => {
                    const mission = missions.find((item) => item.id === id)
                    if (!mission) return null
                    const prompts = quizPromptsForMission(id)
                    return <li key={id}>{mission.title}{prompts.length > 0 && <span className="coast-help"> ({t.quizLabel}: {prompts.join('; ')})</span>}</li>
                  })}
                </ul>
                <h3>{t.rosterTitle}</h3>
                <ul className="coast-list">{rosterLines}</ul>
                {selectedClass.missionIds.length === 0 && <p className="coast-notice">{t.classAssignmentsNeeded}</p>}
                <LabPreviews />
                <button type="button" className="coast-btn" disabled={selectedClass.missionIds.length === 0} onClick={() => exportPack(selectedClass)}>{t.exportPack}</button>
                <button type="button" className="coast-btn coast-btn--quiet" onClick={() => { setEditedMissionIds([...selectedClass.missionIds]); setEditedHintsEnabled(selectedClass.hintsEnabled); setSettingsOpen(true) }}>{t.changeAssignments}</button>
                {settingsOpen && (
                  <div className="coast-notice" role="group" aria-labelledby="class-settings-title">
                    <h3 id="class-settings-title">{t.changeAssignments}</h3>
                    <fieldset className="coast-choice-list">
                      <legend className="coast-label">{t.assignmentsLabel}</legend>
                      {missions.map((mission) => {
                        const prompts = quizPromptsForMission(mission.id)
                        return <label className="coast-choice" key={mission.id}><input type="checkbox" checked={editedMissionIds.includes(mission.id)} onChange={(e) => setEditedMissionIds((ids) => e.target.checked ? [...ids, mission.id] : ids.filter((id) => id !== mission.id))} /><span>{mission.title}{prompts.length > 0 && <><br /><span className="coast-help">{t.quizLabel}: {prompts.join(' ')}</span></>}</span></label>
                      })}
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
                  <p>{t.resultsCount(classResults.length)}</p>
                  {classResults.length === 0 && <p className="coast-notice">{t.noResultsYet}</p>}
                  <div className="coast-table-wrap" role="region" aria-label={t.tableCaption} tabIndex={0}>
                    <table className="coast-table">
                      <caption className="sr-only">{t.tableCaption}</caption>
                      <thead><tr><th scope="col">{t.studentColumn}</th><th scope="col">{t.missionColumn}</th><th scope="col">{t.statusColumn}</th><th scope="col">{t.starsColumn}</th><th scope="col">{t.predictionsColumn}</th></tr></thead>
                      <tbody>
                        {selectedClass.nicknames.flatMap((nickname) => selectedClass.missionIds.map((id) => {
                          const mission = missions.find((item) => item.id === id)
                          const record = latestByStudentMission.get(`${nickname.toLocaleLowerCase()}:${id}`)
                          if (!mission) return null
                          const right = record?.predictions.filter((prediction) => prediction.correct).length ?? 0
                          const total = record?.predictions.length ?? 0
                          return <tr key={`${nickname}:${id}`}><th scope="row">{nickname}</th><td>{mission.title}</td><td>{record ? strings.mission.status[record.status] : t.noResult}</td><td>{record ? strings.student.stars(record.stars) : '—'}</td><td>{record && total ? strings.teacher.predictionCount(right, total) : '—'}</td></tr>
                        }))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : <p>{strings.classroom.noClassSelected}</p>}
            </section>

            {selectedClass && (
              <section className="coast-card coast-card--sand" aria-labelledby="teacher-patterns-title">
                <h2 id="teacher-patterns-title">{t.patternsTitle}</h2>
                <p>{t.patternsIntro}</p>
                {patterns.length > 0 ? (
                  <ul className="coast-list">
                    {patterns.map((pattern) => {
                      const question = missions.flatMap((mission) => [mission.prediction]).find((q) => q.id === pattern.questionId)
                      return <li key={`${pattern.questionId}:${pattern.answer}`}>{t.wrongPattern(question?.prompt ?? pattern.questionId, pattern.answer, pattern.count)}</li>
                    })}
                  </ul>
                ) : <p>{t.noPatterns}</p>}
                <h3>{t.quizPatternsTitle}</h3>
                <p>{t.quizPatternsIntro}</p>
                {quizSummaries.some((summary) => summary.completed > 0) ? (
                  <ul className="coast-list">
                    {quizSummaries.filter((summary) => summary.completed > 0).map((summary) => (
                      <li key={summary.missionId}>
                        <strong>{missions.find((m) => m.id === summary.missionId)?.title ?? summary.missionId}</strong> — {t.quizSummary(summary.completed, summary.firstTryAll, summary.hadMiss)}
                      </li>
                    ))}
                  </ul>
                ) : <p>{t.noCompletedQuizzes}</p>}
                {quizPatterns.length > 0 ? (
                  <ul className="coast-list">
                    {quizPatterns.map((pattern) => (
                      <li key={`${pattern.missionId}:${pattern.questionId}`}>{t.quizPattern(quiz.find((q) => q.id === pattern.questionId)?.prompt ?? pattern.questionId, pattern.count)}</li>
                    ))}
                  </ul>
                ) : <p>{t.noQuizPatterns}</p>}
                {classResults.some((record) => isResultData(record.payload) && record.payload.missions.some((m) => m.predictions.some((p) => !p.correct && !p.answer))) && <p className="coast-help">{t.oldResultNote}</p>}
              </section>
            )}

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
                  const mission = missions.find((m) => m.id === plan.missionId)
                  const experiment = plan.experimentId ? experiments.find((e) => e.id === plan.experimentId) : undefined
                  return (
                    <details key={plan.id} className="coast-details">
                      <summary>
                        <strong>{plan.title}</strong>
                        {experiment ? <> · {experiment.title}</> : null}
                        {mission ? <> · {mission.title}</> : null}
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
              {missions.map((mission) => {
                const prompts = quizPromptsForMission(mission.id)
                return (
                  <label className="coast-choice" key={mission.id}>
                    <input type="checkbox" checked={missionIds.includes(mission.id)} onChange={(e) => setMissionIds((selected) => e.target.checked ? [...selected, mission.id] : selected.filter((id) => id !== mission.id))} />
                    <span><strong>{mission.title}</strong><br />{mission.ckitTopic} · {mission.explainQuestionIds.length} explain questions{prompts.length > 0 && <><br /><span className="coast-help">{t.quizLabel}: {prompts.join(' ')}</span></>}</span>
                  </label>
                )
              })}
              {missions.length === 0 && <p>{strings.classroom.noAvailableMissions}</p>}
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
          {pendingPack && <p>{pendingPack.name} · {t.rosterCount(pendingPack.nicknames.length)} · {pendingPack.missionIds.map((id) => missions.find((m) => m.id === id)?.title ?? id).join(', ')}</p>}
          {pendingResult && <p>{t.resultPreview(pendingResult.nickname, pendingResult.missions.length)}</p>}
          {pendingResult?.experiments && pendingResult.experiments.length > 0 && <p>{t.resultPreviewExperiments(pendingResult.experiments.length)}</p>}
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
          <p>{[experiments.find((e) => e.id === printPlan.experimentId)?.title, missions.find((m) => m.id === printPlan.missionId)?.title].filter(Boolean).join(' · ')}</p>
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

function DemoDashboard({ onBack }: { onBack: () => void }) {
  const sampleMission = missions.find((mission) => mission.id === classroomDemo.missionId)
  const prompt = sampleMission?.prediction.prompt ?? ''
  const wrongCount = classroomDemo.students.filter((student) => student.wrongMetal !== null).length
  const answer = classroomDemo.students.find((student) => student.wrongMetal !== null)?.wrongMetal ?? ''
  const answerName = answer ? strings.bench.metals[answer as keyof typeof strings.bench.metals] : ''
  return (
    <PageLayout title={strings.teacher.demoLabel} intro={strings.teacher.demoIntro(classroomDemo.className)} className="teacher-page teacher-page--demo">
      <section className="coast-card coast-card--sand" aria-labelledby="demo-note-title">
        <h2 id="demo-note-title">{strings.teacher.demoLabel}</h2>
        <p>{strings.teacher.demoDescription}</p>
        <div className="coast-table-wrap" role="region" aria-label={strings.teacher.tableCaption} tabIndex={0}>
          <table className="coast-table">
            <caption className="sr-only">{strings.teacher.tableCaption}</caption>
            <thead><tr><th scope="col">{strings.teacher.studentColumn}</th><th scope="col">{strings.teacher.missionColumn}</th><th scope="col">{strings.teacher.statusColumn}</th><th scope="col">{strings.teacher.starsColumn}</th><th scope="col">{strings.teacher.predictionsColumn}</th></tr></thead>
            <tbody>{classroomDemo.students.map((student) => <tr key={student.nickname}><th scope="row">{student.nickname}</th><td>{sampleMission?.title}</td><td>{strings.student.missionStatus[student.status]}</td><td>{strings.student.stars(student.stars)}</td><td>{strings.teacher.predictionCount(student.correct, student.total)}</td></tr>)}</tbody>
          </table>
        </div>
        <h3>{strings.teacher.patternsTitle}</h3>
        {wrongCount > 0 && <p>{strings.teacher.wrongPattern(prompt, answerName, wrongCount)}</p>}
        <button type="button" className="coast-btn coast-btn--quiet" onClick={onBack}>{strings.teacher.demoBack}</button>
      </section>
    </PageLayout>
  )
}
