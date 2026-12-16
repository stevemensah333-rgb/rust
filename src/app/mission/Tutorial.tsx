// The coach for the 60-second tutorial (spec §4). A small panel above the real bench: it says what to do,
// the part of the bench to use glows, and it moves on when you do it. It never traps focus.
import { useEffect, useRef } from 'react'
import { strings } from '../../content/strings'
import type { TutorialStep } from '../../mission/tutorial'
import './tutorial.css'

const NUMBER = { place: 1, clip: 2, dial: 3 } as const

export function Tutorial({ step, onSkip, onFinish }: { step: TutorialStep; onSkip: () => void; onFinish: () => void }) {
  const t = strings.tutorial
  const text = t[step]
  const finish = useRef<HTMLButtonElement>(null)
  // When the last step appears, keyboard users land on the button that ends the tour.
  useEffect(() => {
    if (step === 'done') finish.current?.focus()
  }, [step])
  return (
    <section className="coach" data-testid="coach" data-step={step} aria-label={t.title}>
      <div className="coach-body" role="status">
        {step !== 'done' && <p className="coach-count">{t.stepOf(NUMBER[step])}</p>}
        <h2 className="coach-heading">{text.heading}</h2>
        <p className="coach-hint">{text.hint}</p>
      </div>
      <div className="coach-actions">
        {step === 'done' && (
          <button ref={finish} type="button" className="mission-btn" onClick={onFinish}>
            {t.finish}
          </button>
        )}
        <button type="button" className="mission-btn mission-btn--quiet" onClick={onSkip}>
          {t.skip}
        </button>
      </div>
    </section>
  )
}
