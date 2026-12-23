// V3.2 G04: a one-time notice when an achievement (or a higher rank) newly
// appears for the learner in view. What is earned is always derived from the
// saved evidence; this only compares it with what this device already
// announced (src/data/announcements.ts) and says the new part once: through
// a polite status line (the town's one-line pattern) shown as a small,
// static toast with a close button. No motion, no timer.
//
// The data code is imported lazily, so the shell adds nothing to the first
// screen's script.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { TrophyIcon } from '@phosphor-icons/react/dist/csr/Trophy'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { achievementDefFor } from '../content/achievements'
import { strings } from '../content/strings'
import type { Announcement } from '../tasks/announce'
import { routeHref, studentHref } from './router'

const p = strings.progression

/** The one line to say for an announcement, or '' when there is nothing new. */
export function noticeText(a: Pick<Announcement, 'achievements' | 'rank'>): string {
  const parts: string[] = []
  if (a.achievements.length > 0) parts.push(p.noticeAchievements(a.achievements.map((id) => achievementDefFor(id).title)))
  if (a.rank !== null) parts.push(p.noticeRank(a.rank.title))
  return parts.join(' ')
}

export function AchievementNotice({ scope, refreshKey }: { scope: string; refreshKey: string }) {
  const [message, setMessage] = useState('')
  // Set once this page's check is done (a hook for tests; it says nothing to the learner).
  const [synced, setSynced] = useState(false)
  const frame = useRef<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const current = useRef(scope)
  current.current = scope

  useEffect(() => {
    // A new page clears the old notice; it has been seen and heard.
    setMessage('')
    setSynced(false)
    let mounted = true
    import('../data/announcements')
      .then((m) => m.syncAnnouncements(scope))
      .then((a) => {
        // Say it only for the learner still in view (a notebook switching to a class learner must not show another learner's news).
        if (!mounted) return
        const text = a === null || current.current !== scope ? '' : noticeText(a)
        if (text === '') {
          setSynced(true)
          return
        }
        // A status line speaks when its text changes: set it on the next frame.
        if (frame.current !== null) cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          frame.current = null
          setMessage(text)
          setSynced(true)
        })
      })
      .catch(() => undefined)
    return () => {
      mounted = false
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    }
  }, [scope, refreshKey])

  // Closing moves focus to the page heading, so keyboard users are not dropped to the top of the document.
  const close = () => {
    const hadFocus = box.current?.contains(document.activeElement) ?? false
    setMessage('')
    if (hadFocus) document.querySelector<HTMLElement>('main h1')?.focus()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close()
  }

  return (
    <div ref={box} className="shell-notice" data-open={message !== '' ? '' : undefined} data-synced={synced ? '' : undefined} data-testid="achievement-notice" onKeyDown={onKeyDown}>
      {message !== '' && <TrophyIcon className="shell-notice-icon" aria-hidden="true" size={22} weight="fill" />}
      <div className="shell-notice-body">
        <p role="status" className="shell-notice-text">
          {message}
        </p>
        {message !== '' && (
          <a className="shell-notice-link" href={scope === 'explore' ? routeHref('student') : studentHref(scope)}>
            {p.noticeLink}
          </a>
        )}
      </div>
      {message !== '' && (
        <button type="button" className="shell-notice-close" aria-label={p.noticeDismiss} onClick={close}>
          <XIcon aria-hidden="true" size={18} weight="bold" />
        </button>
      )}
    </div>
  )
}
