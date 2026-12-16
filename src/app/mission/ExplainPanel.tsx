// Explain (design §4): one question at a time. A wrong answer shows the hint and stays put.
import { useState } from 'react'
import { strings } from '../../content/strings'
import type { QuizQuestion } from '../../content/types'
import './panels.css'

interface Props {
  question: QuizQuestion
  index: number
  total: number
  hint: string | null
  onCheck: (choiceId: string) => void
}

export function ExplainPanel({ question, index, total, hint, onCheck }: Props) {
  const [choice, setChoice] = useState<string | null>(null)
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
        {hint ? <><strong>{strings.explain.hintLabel}: </strong>{hint}</> : ''}
      </p>
      <p className="panel-actions">
        <button type="button" className="mission-btn" disabled={choice === null} onClick={() => choice && onCheck(choice)}>
          {strings.explain.check}
        </button>
      </p>
    </section>
  )
}
