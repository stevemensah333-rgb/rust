// Field Scan: the experimental AI demo, shown under a chosen photo only when
// the person on this device turned the demo on and its files are stored
// (owner decision, 23 Dec 2026; not a release). The learner must say the
// object is metal and press Ask: nothing runs on its own. The answer is one
// of two short lines, is never saved, never becomes part of the note and
// never changes a task or the six investigations. Changing the photo, the
// task or the metal answer drops any answer or running check.
import { useEffect, useId, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import { suggestionText } from '../../fieldscan/messages'
import { type DemoStatus, readDemoStatus } from '../../fieldscan/packStore'
import type { MetalAnswer, Suggestion } from '../../fieldscan/policy'
import { createScanJobs } from '../../fieldscan/session'
import type { DemoEngineStart } from '../../fieldscan/demoEngine'

const t = strings.fieldScanModel

type Answer = { kind: Suggestion['kind'] | 'error'; text: string }

export function DemoSuggestion({ photo, photoId, scope, taskId }: { photo: File; photoId: string; scope: string; taskId: string | null }) {
  const uid = useId()
  const [status, setStatus] = useState<DemoStatus | null>(null)
  const [metal, setMetal] = useState<MetalAnswer | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [running, setRunning] = useState(false)
  const [jobs] = useState(createScanJobs)
  const engineRef = useRef<Promise<DemoEngineStart> | null>(null)
  const key = JSON.stringify([scope, taskId, photoId, metal])
  const keyRef = useRef(key)

  useEffect(() => {
    let live = true
    readDemoStatus()
      .then((s) => live && setStatus(s))
      .catch(() => live && setStatus(null))
    return () => {
      live = false
    }
  }, [])

  // A new photo, task, scope or metal answer makes any answer stale.
  useEffect(() => {
    keyRef.current = key
    jobs.contextChanged(key)
    setAnswer(null)
    setRunning(false)
  }, [key, jobs])

  // Leaving Field Scan (or removing the photo) frees the engine.
  useEffect(
    () => () => {
      jobs.cancel()
      void engineRef.current?.then((r) => (r.ok ? r.engine.dispose() : undefined)).catch(() => undefined)
      engineRef.current = null
    },
    [jobs],
  )

  if (!status || !status.optedIn || status.install !== 'stored') return null

  async function ask() {
    if (metal !== 'yes') {
      setAnswer({ kind: 'abstain', text: t.metalNeeded })
      return
    }
    const job = jobs.start(keyRef.current)
    setAnswer(null)
    setRunning(true)
    try {
      const mod = await import('../../fieldscan/demoEngine')
      engineRef.current ??= mod.startDemoEngine()
      const started = await engineRef.current
      if (!started.ok) {
        engineRef.current = null
        const text = started.reason === 'damaged' ? t.demoDamaged : started.reason === 'not-installed' || started.reason === 'not-opted-in' ? t.demoNotInstalled : t.demoFailed
        if (jobs.accept(job, keyRef.current)) setAnswer({ kind: 'error', text })
        return
      }
      const bytes = new Uint8Array(await photo.arrayBuffer())
      const s = await mod.demoSuggest(started.engine, bytes, metal, job.signal)
      if (jobs.accept(job, keyRef.current)) setAnswer({ kind: s.kind, text: suggestionText(s) })
    } catch {
      if (jobs.accept(job, keyRef.current)) setAnswer({ kind: 'error', text: t.demoFailed })
    } finally {
      if (keyRef.current === job.key) setRunning(false)
    }
  }

  return (
    <section className="fs-demo" aria-labelledby={`${uid}-title`} data-demo-suggestion>
      <h3 id={`${uid}-title`}>{t.demoTitle}</h3>
      <p className="fs-note">{t.demoWarning}</p>
      <fieldset className="fs-choices fs-choices--row">
        <legend>{t.metalQuestion}</legend>
        {(['yes', 'no', 'unsure'] as const).map((m) => (
          <label key={m} className="fs-choice" data-metal={m}>
            <input type="radio" name={`${uid}-metal`} checked={metal === m} onChange={() => setMetal(m)} />
            <span>{m === 'yes' ? t.metalYes : m === 'no' ? t.metalNo : t.metalUnsure}</span>
          </label>
        ))}
      </fieldset>
      <p className="fs-note">{t.localOnly}</p>
      <p>
        <button type="button" className="rc-btn rc-btn--sm" disabled={running} onClick={() => void ask()}>
          {t.ask}
        </button>
      </p>
      <div role="status" className="fs-demo-answer">
        {running && <p>{t.demoRunning}</p>}
        {!running && answer && (
          <>
            <p className="fs-demo-result" data-suggestion={answer.kind}>
              {answer.text}
            </p>
            {answer.kind !== 'error' && <p className="fs-note">{t.yourView}</p>}
          </>
        )}
      </div>
    </section>
  )
}
