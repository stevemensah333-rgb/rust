// Ama's help panel (V3.1 A16): opens only when the learner asks, shows one
// short line from the deterministic rules (src/app/ama/amaRules.ts), and
// offers "another hint" up the ladder. No typing animation, no chat box, no
// modal: it sits in the page flow, is dismissible with Close or Escape, and
// returns focus to the button that opened it.
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import { strings } from '../../content/strings'
import type { AmaLine } from '../../app/ama/amaRules'
import './ama.css'

const a = strings.ama

/** A static portrait mark: Ama's initial on a coastal disc. No image asset. */
export function AmaMark() {
  return (
    <span className="ama-mark" aria-hidden="true">
      A
    </span>
  )
}

export function AmaPanel({
  line,
  onMore,
  onClose,
  returnFocusRef,
}: {
  line: AmaLine
  onMore: () => void
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}) {
  const textRef = useRef<HTMLParagraphElement>(null)
  // Move focus to the new line so screen readers and keyboards follow it.
  useEffect(() => {
    textRef.current?.focus()
  }, [line.ruleId])

  const close = () => {
    onClose()
    returnFocusRef?.current?.focus()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  return (
    <aside className="ama-panel" aria-label={a.panelLabel} data-rule={line.ruleId} onKeyDown={onKeyDown}>
      <AmaMark />
      <div className="ama-body">
        <p className="ama-name">
          {a.name} <span className="ama-step">{a.step(line.level, line.maxLevel)}</span>
        </p>
        <p className="ama-text" ref={textRef} tabIndex={-1}>
          {line.text}
        </p>
        <p className="ama-actions">
          {line.level < line.maxLevel && (
            <button type="button" className="ama-btn" onClick={onMore}>
              {a.another}
            </button>
          )}
          <button type="button" className="ama-btn" onClick={close}>
            {a.close}
          </button>
        </p>
      </div>
    </aside>
  )
}
