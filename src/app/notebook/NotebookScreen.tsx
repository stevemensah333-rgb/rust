import { useEffect, useState } from 'react'
import { missions } from '../../content/missions'
import { strings } from '../../content/strings'
import { backupFileName, exportBackup } from '../../data/backup'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { MissionState } from '../../mission/flow'
import { computeStars, initialState } from '../../mission/flow'
import { buildNotebook } from '../../mission/notebook'
import { loadMission, saveMission } from '../../mission/progress'
import { missionHref, studentHref } from '../router'
import { Notebook } from './Notebook'
import './notebook.css'

const n = strings.notebook

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const starsFor = (s: MissionState): 0 | 1 | 2 | 3 =>
  s.outcome
    ? computeStars({
        survives: s.outcome.survives,
        withinBudget: s.outcome.withinBudget,
        explainedFirstTry: s.explainFirstTry.every(Boolean),
      })
    : 0

/**
 * The full-page field notebook for one investigation: the whole journal, the reflection
 * editor, a way back to the bench, and the explicit .rustcoast backup. Reached from the
 * hub's notebook section and from a finished mission; it reads the same saved state the
 * bench wrote, so revisiting shows exactly the run that was saved.
 */
export function NotebookScreen({ missionId, profileId }: { missionId: string; profileId: string }) {
  const mission = missions.find((m) => m.id === missionId)
  const [loaded, setLoaded] = useState<{ state: MissionState; damaged: boolean } | null>(null)
  const [backupStatus, setBackupStatus] = useState('')

  useEffect(() => {
    if (!mission) return
    let live = true
    void (async () => {
      try {
        const result = await loadMission(profileId, mission)
        if (live) setLoaded(result)
      } catch {
        if (live) setLoaded({ state: initialState(mission, false), damaged: true })
      }
    })()
    return () => {
      live = false
    }
  }, [mission, profileId])

  if (!mission) {
    return (
      <main className="coast-page">
        <div className="coast-page__inner">
          <h1 tabIndex={-1}>{n.noSuchMission}</h1>
          <p>
            <a className="coast-link" href={studentHref(profileId === EXPLORE_PROFILE_ID ? undefined : profileId)}>
              {n.backToStudent}
            </a>
          </p>
        </div>
      </main>
    )
  }

  if (!loaded) {
    return (
      <main>
        <h1 tabIndex={-1}>{strings.mission.loading}</h1>
      </main>
    )
  }

  const notebook = buildNotebook(mission, loaded.state)

  const saveReflection = async (text: string) => {
    const { state: current } = await loadMission(profileId, mission)
    const next = { ...current, reflection: text }
    await saveMission(profileId, next, starsFor(next))
    setLoaded({ state: next, damaged: false })
  }

  const saveBackup = async () => {
    try {
      download(await exportBackup(), backupFileName(new Date()))
      setBackupStatus('')
    } catch {
      setBackupStatus(strings.storage.unavailable)
    }
  }

  return (
    <main className="coast-page">
      <div className="coast-page__inner">
        <header className="coast-page__hero">
          <p className="rc-kicker">{n.title}</p>
          <h1 tabIndex={-1}>{mission.title}</h1>
          <p>{n.pageIntro}</p>
        </header>

        <div className="coast-page__content">
          <div className="notebook-page-actions">
            <a className="coast-btn coast-btn--primary" href={missionHref(mission.id, profileId)}>
              {notebook.status === 'completed' ? n.revisit : n.resume}
            </a>
            <button type="button" className="coast-btn coast-btn--quiet" onClick={() => void saveBackup()}>
              {n.saveBackup}
            </button>
          </div>
          {backupStatus && (
            <p role="alert" className="coast-notice coast-notice--error">{backupStatus}</p>
          )}
          {loaded.damaged && (
            <p role="status" className="coast-notice">{n.damaged}</p>
          )}

          <div className="notebook-sheet">
            <Notebook key={`${mission.id}:${profileId}`} notebook={notebook} onSaveReflection={saveReflection} />
          </div>

          <p>
            <a className="coast-link" href={studentHref(profileId === EXPLORE_PROFILE_ID ? undefined : profileId)}>
              {n.backToStudent}
            </a>
          </p>
        </div>
      </div>
    </main>
  )
}
