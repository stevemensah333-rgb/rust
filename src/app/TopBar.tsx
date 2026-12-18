// The slim bar on every screen except inside a mission (town redesign, 16 December 2026): the
// wordmark back to the town, how many places are restored, one mute for all sound, and a menu
// for the Student, Teacher and Your data screens.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent } from 'react'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import { SpeakerHighIcon } from '@phosphor-icons/react/dist/csr/SpeakerHigh'
import { SpeakerSlashIcon } from '@phosphor-icons/react/dist/csr/SpeakerSlash'
import { useSound } from '../audio/useSound'
import { strings } from '../content/strings'
import { town } from '../content/town'
import { restoredCount, structureViews } from '../town/townState'
import { routeHref, type Route } from './router'
import { useTownProgress } from './town/useTownProgress'
import { Wordmark } from './landing/Wordmark'
import './shell.css'

const MENU = ['student', 'teacher', 'data'] as const satisfies readonly Route[]

export function TopBar({ route, refreshKey }: { route: Route | null; refreshKey: string }) {
  const progress = useTownProgress(refreshKey)
  const { done, total } = useMemo(() => restoredCount(structureViews(town, progress ?? [])), [progress])
  const { muted, toggleMuted, play } = useSound()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Any navigation closes the menu.
  useEffect(() => {
    const close = () => setOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])

  // A press anywhere outside the menu closes it.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  // Tabbing out of the menu closes it (focus moving inside it, or to nothing, keeps it open).
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    const to = e.relatedTarget as Node | null
    if (open && to !== null && !e.currentTarget.contains(to)) setOpen(false)
  }

  const onMute = () => {
    toggleMuted()
    // Unmuting answers with a soft click, so the student hears that sound is back.
    if (muted) play('click')
  }

  return (
    <header className="app-bar">
      <a className="app-bar-wordmark" href={routeHref('home')} aria-label={strings.bar.home} aria-current={route === 'home' ? 'page' : undefined}>
        <Wordmark />
      </a>
      <p className="app-bar-count" data-restored={done} data-loading={progress === null ? '' : undefined}>
        <span className="app-bar-pips" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i < done ? 'app-bar-pip app-bar-pip-done' : 'app-bar-pip'} />
          ))}
        </span>
        <span>{strings.bar.count(done, total)}</span>
        <span className="app-bar-count-word"> {strings.bar.restored}</span>
      </p>
      <button type="button" className="app-bar-btn" aria-label={strings.bar.mute} aria-pressed={muted} onClick={onMute}>
        {muted ? <SpeakerSlashIcon aria-hidden="true" size={22} weight="bold" /> : <SpeakerHighIcon aria-hidden="true" size={22} weight="bold" />}
      </button>
      <nav ref={menuRef} className="app-bar-menu" aria-label={strings.bar.pages} onKeyDown={onKeyDown} onBlur={onBlur}>
        <button ref={buttonRef} type="button" className="app-bar-btn app-bar-menu-button" aria-expanded={open} aria-controls="app-menu" onClick={() => setOpen((o) => !o)}>
          <ListIcon aria-hidden="true" size={22} weight="bold" />
          <span>{strings.bar.menu}</span>
        </button>
        <ul id="app-menu" className="app-bar-menu-list" hidden={!open}>
          {MENU.map((r) => (
            <li key={r}>
              <a href={routeHref(r)} aria-current={r === route ? 'page' : undefined} onClick={() => setOpen(false)}>
                {strings.nav[r]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
