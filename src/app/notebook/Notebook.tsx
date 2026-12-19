import { useEffect, useId, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import type { MetalId } from '../../content/types'
import type { Notebook as NotebookData, NotebookRow } from '../../mission/notebook'
import './notebook.css'

const metalName = (m: MetalId): string => strings.bench.metals[m]
const rowLabel = (id: NotebookRow['id']): string => strings.notebook.rows[id]

function RowsTable({ rows }: { rows: NotebookRow[] }) {
  const n = strings.notebook
  return (
    <table className="notebook-table">
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">{rowLabel(row.id)}</th>
            <td>
              {row.value}
              {row.unit ? ` ${row.unit}` : ''}
              {row.sourced === false ? (
                <span className="notebook-source">{n.modelReference}</span>
              ) : row.source ? (
                <span className="notebook-source">
                  {n.sourceLabel}: {row.source}
                </span>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface Props {
  notebook: NotebookData
  /** Persist the reflection text. Resolves when saved; rejects when it could not be. */
  onSaveReflection: (text: string) => Promise<void>
}

/**
 * One investigation's journal, rendered from the typed notebook model. The same component
 * fills the wide-screen panel beside the bench, the mobile notebook tab, and the full
 * notebook page — presentation changes, content never does.
 */
export function Notebook({ notebook, onSaveReflection }: Props) {
  const n = strings.notebook
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [draft, setDraft] = useState(notebook.reflection)
  const [saving, setSaving] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'error'>('idle')

  // The draft only ever lags the saved text while the learner is typing (saving is
  // explicit), so following the saved value here never clobbers words being written.
  // When the saved value is the very text just submitted, keep the confirmation showing:
  // the parent's update can land before this component's save continuation runs.
  const submittedRef = useRef('')
  useEffect(() => {
    setDraft(notebook.reflection)
    if (notebook.reflection !== submittedRef.current) setSaveState('idle')
  }, [notebook.reflection])

  const dirty = draft !== notebook.reflection
  const save = async () => {
    // Nothing new to write: the words on screen are the saved ones, so just say so.
    if (!dirty || saving) {
      setSaveState('saved')
      return
    }
    submittedRef.current = draft
    setSaving(true)
    setSaveState('idle')
    try {
      await onSaveReflection(draft)
      setSaveState('saved')
    } catch {
      setSaveState('error')
    } finally {
      setSaving(false)
    }
  }

  const p = notebook.prediction
  return (
    <div className="notebook">
      <p className="notebook-status">
        <span className="notebook-status-chip">{n.status[notebook.status]}</span>
      </p>

      <section aria-labelledby={`${uid}-prediction`}>
        <h3 id={`${uid}-prediction`}>{n.predictionTitle}</h3>
        <p className="notebook-quote">“{p.prompt}”</p>
        {p.answer === null ? (
          <p className="notebook-empty">{n.predictionEmpty}</p>
        ) : (
          <p>
            {n.predictionAnswered(metalName(p.answer))}{' '}
            {p.grade === 'right' && (
              <span className="notebook-verdict notebook-verdict-ok">✓ {n.verdict.right}</span>
            )}
            {p.grade === 'wrong' && (
              <span className="notebook-verdict notebook-verdict-not">✗ {n.verdict.wrong}</span>
            )}
            {p.grade === 'ungraded' && (
              <>
                <span className="notebook-verdict">{strings.observe.notGraded}</span>
                {p.ungradedReason && <span className="notebook-note">{strings.predict.ungraded[p.ungradedReason]}</span>}
              </>
            )}
          </p>
        )}
      </section>

      <section aria-labelledby={`${uid}-conditions`}>
        <h3 id={`${uid}-conditions`}>{n.conditionsTitle}</h3>
        {notebook.conditions.length === 0 ? (
          <p className="notebook-empty">{n.conditionsEmpty}</p>
        ) : (
          <RowsTable rows={notebook.conditions} />
        )}
      </section>

      <section aria-labelledby={`${uid}-observations`}>
        <h3 id={`${uid}-observations`}>{n.observationsTitle}</h3>
        {notebook.observations.length === 0 ? (
          <p className="notebook-empty">{n.observationsEmpty}</p>
        ) : (
          <ul className="notebook-observations">
            {notebook.observations.map((o, i) => (
              <li key={i}>
                {o.kind === 'anode' && n.anodeLine(metalName(o.metal))}
                {o.kind === 'steel' && (o.level <= 0 ? n.steelBright : n.steelRust(Math.round(o.level * 100)))}
                {o.kind === 'fix-verdict' && (
                  <strong>{o.survives ? n.verdictHeld : n.verdictFailed}</strong>
                )}
              </li>
            ))}
          </ul>
        )}
        {notebook.resultRows.length > 0 && (
          <>
            <h4>{n.resultTitle}</h4>
            <RowsTable rows={notebook.resultRows} />
          </>
        )}
      </section>

      <section aria-labelledby={`${uid}-explanation`}>
        <h3 id={`${uid}-explanation`}>{n.explanationTitle}</h3>
        {notebook.explanations.length === 0 ? (
          <p className="notebook-empty">{n.explanationEmpty}</p>
        ) : (
          <ul className="notebook-explanations">
            {notebook.explanations.map((e) => (
              <li key={e.questionId}>
                <span className="notebook-question">{e.prompt}</span>{' '}
                <span className="notebook-explanation-status">{n.explanationStatus[e.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${uid}-reflection`}>
        <h3 id={`${uid}-reflection`}>{n.reflectionTitle}</h3>
        <p className="notebook-empty" id={`${uid}-reflection-hint`}>{n.reflectionHint}</p>
        <label className="notebook-reflection-label sr-only" htmlFor={`${uid}-reflection-text`}>
          {n.reflectionTitle}
        </label>
        <textarea
          id={`${uid}-reflection-text`}
          className="notebook-reflection"
          value={draft}
          maxLength={2000}
          placeholder={n.reflectionPlaceholder}
          aria-describedby={`${uid}-reflection-hint`}
          onChange={(e) => {
            setDraft(e.target.value)
            setSaveState('idle')
          }}
        />
        <div className="notebook-reflection-actions">
          {/* Focusable even when clean (aria-disabled, not disabled): a disabled button
              would make the textarea the last stop, and Firefox's Tab wrap from a
              trailing text field loops back to it instead of the page start. */}
          <button
            type="button"
            className="notebook-save-btn"
            aria-disabled={!dirty || saving}
            onClick={() => void save()}
          >
            {saving ? n.reflectionSaving : n.reflectionSave}
          </button>
          {saveState === 'saved' && (
            <span role="status" className="notebook-saved">✓ {n.reflectionSaved}</span>
          )}
          {saveState === 'error' && (
            <span role="alert" className="notebook-error">{n.reflectionError}</span>
          )}
          {saveState === 'idle' && <span className="notebook-autosave-hint">{n.autosaveHint}</span>}
        </div>
      </section>
    </div>
  )
}
