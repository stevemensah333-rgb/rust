// Field Scan (V3.1 A15): the manual-first field observation flow.
//
// The learner picks an optional field task, reads the safety note, looks at a
// real object (describing it, optionally with a photo that stays on this
// screen only) or, if they cannot go out, uses a clearly labelled curated
// example. They tick what they saw themselves and save one confirmed note to
// their notebook. Nothing is inferred from a photo by default. The only model
// path is the optional rust checker (RustChecker): downloaded and asked for
// explicitly, never saved and never part of the note. A saved note
// can complete an optional field task; it never changes the six official
// investigations.
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../../content/strings'
import { fieldTasks, type FieldObservationTag, type FieldTaskDef, type FieldTaskId } from '../../content/tasks'
import { curatedExampleFor } from '../../content/fieldExamples'
import { experimentTitle } from '../../content/experiments'
import { db } from '../../data/db'
import { deleteFieldObservation, loadFieldObservations, saveFieldObservation } from '../../data/fieldObservations'
import { FIELD_TAGS, type FieldObservationRecord, type FieldProvenance } from '../../tasks/fieldObservation'
import { confirmKeyDown } from '../../ui/confirmTrap'
import { investigationHref } from '../investigationRoute'
import { parseFieldScanProfileId, readFieldScanTaskParam, tasksHref } from '../router'
import { PageLayout } from '../PageLayout'
import type { StorageStatus } from '../useStorageState'
import { AmaPanel } from '../../ui/ama/AmaPanel'
import { amaForFieldScan } from '../ama/amaRules'
import { RustChecker } from '../fieldscan/RustChecker'
import { RustCheckerSwitch } from '../fieldscan/RustCheckerSwitch'
import { CameraCapture } from '../fieldscan/CameraCapture'
import { MAX_IMAGE_BYTES, checkImageBytes } from '../../fieldscan/imageInput'
import './field-scan.css'

const t = strings.fieldScan
type Source = 'manual' | 'photo' | 'curated'

const isFieldTaskId = (id: string | null): id is FieldTaskId => fieldTasks.some((task) => task.id === id)
const fieldTaskFor = (id: FieldTaskId): FieldTaskDef => fieldTasks.find((task) => task.id === id)!
const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/** The learner scope in the address; changes when only the ?profile= part of the hash changes. */
function useFieldScanScope(): string {
  const [scope, setScope] = useState(() => parseFieldScanProfileId(window.location.hash))
  useEffect(() => {
    const onHash = () => setScope(parseFieldScanProfileId(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return scope
}

/** A different learner gets a fresh screen: no photo, AI answer or draft carries over. */
export function FieldScanScreen({ storage }: { storage: StorageStatus }) {
  const scope = useFieldScanScope()
  return <FieldScanForLearner key={scope} storage={storage} />
}

function FieldScanForLearner({ storage }: { storage: StorageStatus }) {
  const uid = useId()
  const [scope] = useState(() => parseFieldScanProfileId(window.location.hash))
  const [scopeOk, setScopeOk] = useState<boolean | null>(scope === 'explore' ? true : null)
  const [taskId, setTaskId] = useState<FieldTaskId | null>(() => {
    const wanted = readFieldScanTaskParam(window.location.hash)
    return isFieldTaskId(wanted) ? wanted : null
  })
  const [source, setSource] = useState<Source>('manual')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  // In memory only, for the optional rust checker; never saved.
  const [photo, setPhoto] = useState<{ file: File; id: string } | null>(null)
  const [photoProblem, setPhotoProblem] = useState('')
  const [zoom, setZoom] = useState(false)
  const [tags, setTags] = useState<FieldObservationTag[]>([])
  const [words, setWords] = useState('')
  const [draftId, setDraftId] = useState(newId)
  const [savedRecord, setSavedRecord] = useState<FieldObservationRecord | null>(null)
  const [problem, setProblem] = useState('')
  const [reload, setReload] = useState(0)
  const [deletedNote, setDeletedNote] = useState(false)
  const [notes, setNotes] = useState<FieldObservationRecord[]>([])
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)
  const savedRef = useRef<HTMLParagraphElement>(null)
  const amaButtonRef = useRef<HTMLButtonElement>(null)
  const [amaLevel, setAmaLevel] = useState(0)
  const confirmRef = useRef<HTMLParagraphElement>(null)

  const ready = storage === 'ok' && scopeOk === true
  const task = taskId ? fieldTaskFor(taskId) : null
  const curated = taskId ? curatedExampleFor(taskId) : undefined

  // A class profile must exist on this device before its notes are saved.
  useEffect(() => {
    if (storage !== 'ok' || scope === 'explore') return
    let live = true
    db.profiles
      .get(scope)
      .then((p) => live && setScopeOk(p !== undefined))
      .catch(() => live && setScopeOk(false))
    return () => {
      live = false
    }
  }, [scope, storage])

  useEffect(() => {
    if (!ready) return
    let live = true
    loadFieldObservations(scope).then((rows) => live && setNotes(rows))
    return () => {
      live = false
    }
  }, [ready, scope, savedRecord, reload])

  // The photo lives only in this tab's memory; release it when it goes.
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  useEffect(() => {
    if (savedRecord) savedRef.current?.focus()
  }, [savedRecord])
  useEffect(() => {
    if (confirmingDelete) confirmRef.current?.focus()
  }, [confirmingDelete])

  // A photo is checked from its own bytes (format, size, pixel count) before
  // it is shown. A bad file never replaces the photo already on screen.
  const photoSeq = useRef(0)
  async function acceptPhoto(file: File) {
    const seq = ++photoSeq.current
    setPhotoProblem('')
    if (file.size > MAX_IMAGE_BYTES) return setPhotoProblem(t.photoTooBig)
    let check: ReturnType<typeof checkImageBytes>
    try {
      check = checkImageBytes(new Uint8Array(await file.arrayBuffer()))
    } catch {
      check = { ok: false, reason: 'unreadable-header' }
    }
    if (seq !== photoSeq.current) return // a newer photo arrived meanwhile
    if (!check.ok) return setPhotoProblem(check.reason === 'too-large-file' || check.reason === 'too-many-pixels' ? t.photoTooBig : t.photoInvalid)
    setPhotoUrl(URL.createObjectURL(file))
    setPhoto({ file, id: newId() })
    setZoom(false)
  }

  function pickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void acceptPhoto(file)
  }

  function removePhoto() {
    photoSeq.current++
    setPhotoUrl(null)
    setPhoto(null)
  }

  function toggleTag(tag: FieldObservationTag) {
    setTags((have) => (have.includes(tag) ? have.filter((x) => x !== tag) : [...have, tag]))
  }

  function resetDraft() {
    setDeletedNote(false)
    setDraftId(newId())
    setSavedRecord(null)
    setSource('manual')
    removePhoto()
    setPhotoProblem('')
    setTags([])
    setWords('')
    setProblem('')
  }

  async function save() {
    setProblem('')
    const usingCurated = source === 'curated' && curated !== undefined
    const provenance: FieldProvenance = usingCurated ? 'curated-example' : source === 'photo' && photoUrl ? 'field-photo' : 'field-manual'
    const description = usingCurated ? curated.caption : words.trim()
    const chosen = usingCurated ? [...curated.tags] : FIELD_TAGS.filter((x) => tags.includes(x))
    if (!usingCurated && description === '') return setProblem(t.needsWords)
    if (chosen.length === 0) return setProblem(t.needsTag)
    const record: FieldObservationRecord = {
      version: 2,
      id: draftId,
      profileId: scope,
      taskId,
      tags: chosen,
      provenance,
      description,
      confirmed: true,
      relatedExperimentId: task ? (task.relatedExperimentIds[0] ?? null) : null,
      // A15 privacy: the photo is never stored, and no model result exists.
      photo: null,
      classification: null,
      createdAt: savedRecord?.createdAt ?? Date.now(),
    }
    try {
      await saveFieldObservation(record)
      setSavedRecord(record)
    } catch {
      setProblem(t.saveFailed)
    }
  }

  async function confirmDelete(id: string) {
    try {
      await deleteFieldObservation(scope, id)
      setConfirmingDelete(null)
      if (savedRecord?.id === id) resetDraft()
      setDeletedNote(true)
      setReload((n) => n + 1)
    } catch {
      setProblem(t.saveFailed)
    }
  }

  const relatedLabs = task ? task.relatedExperimentIds : []

  return (
    <PageLayout title={t.title} intro={t.intro} className="field-scan-page">
      {storage === 'unavailable' && <p className="coast-notice coast-notice--error">{strings.teacher.storageUnavailable}</p>}
      {(storage === 'pending' || (storage === 'ok' && scopeOk === null)) && <p className="coast-notice">{strings.student.loading}</p>}
      {storage === 'ok' && scopeOk === false && <p className="coast-notice coast-notice--error">{strings.student.importFailed}</p>}

      {ready && (
        <>
          <section className="fs-step" aria-labelledby={`${uid}-task`}>
            <h2 id={`${uid}-task`}>{t.taskTitle}</h2>
            <fieldset className="fs-choices">
              <legend className="sr-only">{t.taskTitle}</legend>
              {fieldTasks.map((ft) => (
                <label key={ft.id} className="fs-choice" data-task={ft.id}>
                  <input
                    type="radio"
                    name={`${uid}-task`}
                    checked={taskId === ft.id}
                    disabled={savedRecord !== null}
                    onChange={() => setTaskId(ft.id)}
                  />
                  <span>
                    <strong>{ft.title}</strong>
                    <span className="fs-choice-note">{ft.brief}</span>
                  </span>
                </label>
              ))}
              <label className="fs-choice">
                <input type="radio" name={`${uid}-task`} checked={taskId === null} disabled={savedRecord !== null} onChange={() => setTaskId(null)} />
                <span>
                  <strong>{t.taskFree}</strong>
                </span>
              </label>
            </fieldset>
            <aside className="fs-safety" aria-label={t.safetyTitle}>
              <strong>{t.safetyTitle}.</strong> {fieldTasks[0]!.safety}
            </aside>
            {/* A16: Ama helps only when asked; never a finding about the object. */}
            <p className="fs-ama">
              <button
                type="button"
                className="rc-btn rc-btn--sm"
                ref={amaButtonRef}
                aria-expanded={amaLevel > 0}
                onClick={() => setAmaLevel((n) => (n > 0 ? 0 : 1))}
              >
                {strings.ama.ask}
              </button>
            </p>
            {amaLevel > 0 && (
              <AmaPanel
                line={amaForFieldScan(amaLevel)}
                onMore={() => setAmaLevel((n) => n + 1)}
                onClose={() => setAmaLevel(0)}
                returnFocusRef={amaButtonRef}
              />
            )}
          </section>

          {/* The rust checker preview switch: easy to find, off by default (owner request, 2 Jan 2027). */}
          <RustCheckerSwitch />

          {savedRecord === null ? (
            <>
              <section className="fs-step" aria-labelledby={`${uid}-source`}>
                <h2 id={`${uid}-source`}>{t.sourceTitle}</h2>
                <fieldset className="fs-choices fs-choices--row">
                  <legend className="sr-only">{t.sourceTitle}</legend>
                  {(['manual', 'photo', 'curated'] as const).map((src) => (
                    <label key={src} className="fs-choice" data-source={src}>
                      <input type="radio" name={`${uid}-source`} checked={source === src} onChange={() => setSource(src)} />
                      <span>{src === 'manual' ? t.sourceManual : src === 'photo' ? t.sourcePhoto : t.sourceCurated}</span>
                    </label>
                  ))}
                </fieldset>

                {source === 'photo' && (
                  <div className="fs-photo">
                    <p className="fs-photo-actions">
                      <label className="rc-btn rc-btn--sm fs-photo-pick">
                        {photoUrl ? t.photoPickAgain : t.photoPick}
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/*" className="sr-only" onChange={pickPhoto} />
                      </label>
                    </p>
                    <CameraCapture onPhoto={(file) => void acceptPhoto(file)} retake={photoUrl !== null} />
                    <p className="fs-note">{t.photoNote}</p>
                    {photoProblem && (
                      <p className="coast-notice coast-notice--error" role="alert" data-photo-problem>
                        {photoProblem}
                      </p>
                    )}
                    {photoUrl && (
                      <>
                        <div className={`fs-photo-frame${zoom ? ' fs-photo-frame--zoom' : ''}`}>
                          <img
                            src={photoUrl}
                            alt={t.photoAlt}
                            onError={() => {
                              removePhoto()
                              setPhotoProblem(t.photoInvalid)
                            }}
                          />
                        </div>
                        <p className="fs-photo-actions">
                          <button type="button" className="rc-btn rc-btn--sm" aria-pressed={zoom} onClick={() => setZoom((z) => !z)}>
                            {zoom ? t.photoZoomOut : t.photoZoomIn}
                          </button>
                          <button type="button" className="rc-btn rc-btn--sm" onClick={removePhoto}>
                            {t.photoRemove}
                          </button>
                        </p>
                        {photo && <RustChecker photo={photo.file} photoId={photo.id} scope={scope} taskId={taskId} describeId={`${uid}-words`} />}
                      </>
                    )}
                  </div>
                )}

                {source === 'curated' && (
                  <div className="fs-curated" data-curated={curated?.id ?? 'none'}>
                    {curated ? (
                      <>
                        <p className="fs-curated-label">{t.curatedLabel}</p>
                        <p className="fs-curated-caption">{curated.caption}</p>
                        <p className="fs-note">{t.curatedNote}</p>
                      </>
                    ) : (
                      <p className="fs-note">{t.curatedNone}</p>
                    )}
                  </div>
                )}
              </section>

              {!(source === 'curated') && (
                <section className="fs-step" aria-labelledby={`${uid}-seen`}>
                  <h2 id={`${uid}-seen`}>{t.seenTitle}</h2>
                  <p className="fs-note">{t.seenNote}</p>
                  <fieldset className="fs-tags">
                    <legend className="sr-only">{t.seenTitle}</legend>
                    {FIELD_TAGS.map((tag) => (
                      <label key={tag} className="fs-tag" data-tag={tag}>
                        <input type="checkbox" checked={tags.includes(tag)} onChange={() => toggleTag(tag)} />
                        <span>{t.tags[tag]}</span>
                      </label>
                    ))}
                  </fieldset>
                  <label className="fs-describe" htmlFor={`${uid}-words`}>
                    {t.describeLabel}
                  </label>
                  <p className="fs-note" id={`${uid}-words-hint`}>
                    {t.describeHint}
                  </p>
                  <textarea
                    id={`${uid}-words`}
                    rows={4}
                    maxLength={1000}
                    aria-describedby={`${uid}-words-hint`}
                    value={words}
                    onChange={(e) => setWords(e.target.value)}
                  />
                </section>
              )}

              <p className="fs-actions">
                <button
                  type="button"
                  className="rc-btn rc-btn--primary"
                  disabled={source === 'curated' && curated === undefined}
                  onClick={() => void save()}
                >
                  {t.save}
                </button>
              </p>
              {problem && (
                <p className="coast-notice coast-notice--error" role="alert">
                  {problem}
                </p>
              )}
            </>
          ) : (
            <section className="fs-step fs-saved" aria-live="polite">
              <p ref={savedRef} tabIndex={-1} className="fs-saved-line">
                {task ? t.savedTask(task.title) : t.saved}
              </p>
              {relatedLabs.length > 0 && (
                <>
                  <h2>{t.labTitle}</h2>
                  <p className="fs-note">{t.labNote}</p>
                  <ul className="fs-labs">
                    {relatedLabs.map((id) => (
                      <li key={id}>
                        <a className="coast-link" href={investigationHref(id, scope, 'field-scan')}>
                          {experimentTitle(id)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="fs-actions">
                <button type="button" className="rc-btn" onClick={resetDraft}>
                  {t.another}
                </button>{' '}
                <a className="coast-link" href={tasksHref(scope)}>
                  {t.tasksLink}
                </a>
              </p>
            </section>
          )}

          <section className="fs-step" aria-labelledby={`${uid}-notes`}>
            <h2 id={`${uid}-notes`}>{t.notesTitle}</h2>
            {deletedNote && (
              <p className="sr-only" role="status">
                {t.deleted}
              </p>
            )}
            {notes.length === 0 ? (
              <p className="fs-note">{t.notesEmpty}</p>
            ) : (
              <ol className="fs-notes">
                {notes.map((n, i) => (
                  <li key={n.id} className="fs-note-row" data-observation={n.id} data-provenance={n.provenance}>
                    <p className="fs-note-head">
                      <strong>{n.taskId ? t.noteFor(fieldTaskFor(n.taskId).title) : t.noteFree}</strong>
                      <span className="fs-provenance">{strings.tasks.provenance[n.provenance]}</span>
                    </p>
                    <p className="fs-note-words">{n.description}</p>
                    {confirmingDelete === n.id ? (
                      <div className="coast-notice" role="group" aria-labelledby={`${uid}-del-${i}`} onKeyDown={(e) => confirmKeyDown(e, () => setConfirmingDelete(null))}>
                        <p id={`${uid}-del-${i}`} ref={confirmRef} tabIndex={-1}>
                          {t.deleteConfirm}
                        </p>
                        <button type="button" className="rc-btn rc-btn--sm" onClick={() => void confirmDelete(n.id)}>
                          {t.deleteYes}
                        </button>{' '}
                        <button type="button" className="rc-btn rc-btn--sm" onClick={() => setConfirmingDelete(null)}>
                          {t.deleteNo}
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="rc-btn rc-btn--sm" aria-label={t.deleteAria(i + 1)} onClick={() => setConfirmingDelete(n.id)}>
                        {t.delete}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </PageLayout>
  )
}
