// Explain (design §4): one question at a time. A wrong answer shows the hint and stays put.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'
import type { QuizQuestion } from '../../content/types'
import './panels.css'

interface Props {
  question: QuizQuestion
  index: number
  total: number
  hint: string | null
  showHint?: boolean
  onCheck: (choiceId: string) => void
  /** Go back to the strips and the drop; Next brings the student back to this question. */
  onLookAgain: () => void
}

export function ExplainPanel({ question, index, total, hint, showHint = true, onCheck, onLookAgain }: Props) {
  const [choice, setChoice] = useState<string | null>(null)
  // Every Check counts, so a wrong answer given twice still changes the words and is read out again.
  const noteId = useId()
  const [checks, setChecks] = useState(0)
  return (
    <section className="panel explain-panel">
      <p className="panel-progress">{strings.explain.progress(index + 1, total)}</p>
      <h1 tabIndex={-1}>{strings.explain.title}</h1>
      <div role="radiogroup" aria-labelledby={`q-${question.id}`} className="choice-col">
        <p id={`q-${question.id}`} className="explain-prompt">
          {question.prompt}
        </p>
        {question.choices.map((c) => (
          <label key={c.id} className="choice">
            <input type="radio" name={`explain-${question.id}`} value={c.id} checked={choice === c.id} onChange={() => setChoice(c.id)} />
            <span>{c.text}</span>
          </label>
        ))}
      </div>
      <p className="panel-hint" role="status">
        {showHint && hint ? (
          <>
            <span className="sr-only">{strings.explain.attempt(checks)} </span>
            <strong>{strings.explain.hintLabel}: </strong>
            {hint}
          </>
        ) : (
          ''
        )}
      </p>
      <p className="panel-actions">
        <button type="button" className="mission-btn" disabled={choice === null} onClick={() => {
          if (!choice) return
          setChecks((n) => n + 1)
          onCheck(choice)
        }}>
          {strings.explain.check}
        </button>
        <button type="button" className="mission-btn mission-btn--quiet" onClick={onLookAgain} aria-describedby={noteId}>
          {strings.explain.lookAgain}
        </button>
      </p>
      <p id={noteId} className="panel-note">
        {strings.explain.lookAgainNote}
      </p>
    </section>
  )
}
