// "Reset experiment" (spec §4): ask first, in the page, then start the experiment again.
import { useEffect, useRef, useState } from 'react'
import { strings } from '../../content/strings'

export function ResetControl({ onReset }: { onReset: () => void }) {
  const [asking, setAsking] = useState(false)
  const keep = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const t = strings.reset
  useEffect(() => {
    if (asking) keep.current?.focus()
  }, [asking])
  const close = () => {
    setAsking(false)
    // Put focus back on the button that opened the question.
    requestAnimationFrame(() => opener.current?.focus())
  }
  if (!asking) {
    return (
      <p className="reset-control">
        <button ref={opener} type="button" className="mission-btn mission-btn--quiet" onClick={() => setAsking(true)}>
          {t.button}
        </button>
      </p>
    )
  }
  return (
    <div
      className="reset-control reset-confirm"
      role="group"
      aria-labelledby="reset-question"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
      }}
    >
      <p id="reset-question">{t.question}</p>
      <div>
        <button ref={keep} type="button" className="mission-btn mission-btn--quiet" onClick={close}>
          {t.cancel}
        </button>
        <button type="button" className="mission-btn" onClick={onReset}>
          {t.confirm}
        </button>
      </div>
    </div>
  )
}
