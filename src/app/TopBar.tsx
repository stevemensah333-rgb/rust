// The compact app shell header (every screen except inside a mission): the
// wordmark back to the landing page, how many places are restored, one mute
// for all sound, and always-visible student navigation — Home (the hub),
// Experiments, Town, Notebook, Your data, plus a quiet Teacher link. Nothing
// important hides behind a disclosure or a hover; below the tablet
// breakpoint the nav becomes its own scrollable row (landing masthead
// pattern), so it stays compact on phones and at 200% zoom.
import { useEffect, useMemo, useState } from 'react'
import { SpeakerHighIcon } from '@phosphor-icons/react/dist/csr/SpeakerHigh'
import { SpeakerSlashIcon } from '@phosphor-icons/react/dist/csr/SpeakerSlash'
import { useSound } from '../audio/useSound'
import { strings } from '../content/strings'
import { town } from '../content/town'
import { restoredCount, structureViews } from '../town/townState'
import { parseStudentSection, routeHref, studentSectionHref, type Route } from './router'
import { useTownProgress } from './town/useTownProgress'
import { Wordmark } from './landing/Wordmark'
import './shell.css'

type ShellItem = 'home' | 'experiments' | 'town' | 'notebook' | 'data' | 'teacher'

export function TopBar({ route, refreshKey }: { route: Route | null; refreshKey: string }) {
  const progress = useTownProgress(refreshKey)
  const { done, total } = useMemo(() => restoredCount(structureViews(town, progress ?? [])), [progress])
  const { muted, toggleMuted, play } = useSound()
  // The hub section lives in the hash query; track it so aria-current follows
  // Experiments/Notebook clicks even while staying on the student route.
  const [section, setSection] = useState(() => parseStudentSection(window.location.hash))

  useEffect(() => {
    const onHash = () => setSection(parseStudentSection(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const current = (item: ShellItem): 'page' | undefined => {
    if (route === 'student') {
      if (item === 'experiments') return section === 'experiments' ? 'page' : undefined
      if (item === 'notebook') return section === 'notebook' ? 'page' : undefined
      return section === null || section === 'recent' ? (item === 'home' ? 'page' : undefined) : undefined
    }
    if (route === 'explore') return item === 'town' ? 'page' : undefined
    if (route === 'data') return item === 'data' ? 'page' : undefined
    if (route === 'teacher') return item === 'teacher' ? 'page' : undefined
    return undefined
  }

  const onMute = () => {
    toggleMuted()
    // Unmuting answers with a soft click, so the student hears that sound is back.
    if (muted) play('click')
  }

  const item = (key: ShellItem, href: string, label: string, quiet = false) => (
    <li key={key}>
      <a href={href} aria-current={current(key)} className={quiet ? 'app-bar-nav-quiet' : undefined}>
        {label}
      </a>
    </li>
  )

  return (
    <header className="app-bar">
      <a className="app-bar-wordmark" href={routeHref('home')} aria-label={strings.bar.home}>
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
      <nav className="app-bar-nav" aria-label={strings.shell.navAria}>
        <ul>
          {item('home', routeHref('student'), strings.shell.home)}
          {item('experiments', studentSectionHref('experiments'), strings.shell.experiments)}
          {item('town', routeHref('explore'), strings.shell.town)}
          {item('notebook', studentSectionHref('notebook'), strings.shell.notebook)}
          {item('data', routeHref('data'), strings.nav.data)}
          {item('teacher', routeHref('teacher'), strings.nav.teacher, true)}
        </ul>
      </nav>
      <button type="button" className="app-bar-btn" aria-label={muted ? strings.bar.unmute : strings.bar.mute} aria-pressed={muted} onClick={onMute}>
        {muted ? <SpeakerSlashIcon aria-hidden="true" size={22} weight="bold" /> : <SpeakerHighIcon aria-hidden="true" size={22} weight="bold" />}
      </button>
    </header>
  )
}
