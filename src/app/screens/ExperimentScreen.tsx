// The experiment lab route (#/experiment/<id>): looks up the catalogue entry
// and its session definition, loads the saved session for the profile, and
// hands it to the shared lab frame. Unknown ids get an honest not-found page
// (all six official experiments have definitions, so a miss means a bad link).
import { lazy, Suspense, useEffect, useState } from 'react'
import { experiments, type Experiment } from '../../content/experiments'
import { experimentDefFor } from '../../content/experimentDefs'
import { strings } from '../../content/strings'
import { voyageText } from '../../content/exp1Voyage'
import { loadVoyage } from '../../data/voyages'
import type { VoyageRecord } from '../../game/voyage/voyageModel'
import { loadExperimentSession } from '../../data/experimentSessions'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ExperimentSessionState } from '../../sim/experiment'
import { LabFrame } from '../../ui/labframe/LabFrame'
import { routeHref } from '../router'
import './experiment-screen.css'

// Experiment 1 opens as the voyage game; its code loads only when it is needed.
const VoyageGame = lazy(() => import('../../game/voyage/VoyageGame').then((m) => ({ default: m.VoyageGame })))
const VOYAGE_LAB = 'corrosion-exposure'

export function ExperimentScreen({ experimentId, profileId = EXPLORE_PROFILE_ID }: { experimentId: string; profileId?: string }) {
  const exp = experiments.find((e) => e.id === experimentId)
  const def = experimentDefFor(experimentId)
  if (!exp || !def) {
    return (
      <main className="experiment-screen">
        <h1>{strings.lab.notFound}</h1>
        <p>
          <a className="back-link" href={routeHref('home')}>{strings.lab.leave}</a>
        </p>
      </main>
    )
  }
  return <LoadedExperiment key={`${exp.id}:${profileId}`} exp={exp} profileId={profileId} />
}

function LoadedExperiment({ exp, profileId }: { exp: Experiment; profileId: string }) {
  const def = experimentDefFor(exp.id)!
  const [loaded, setLoaded] = useState<{ state: ExperimentSessionState; damaged: boolean; voyage: VoyageRecord | null } | null>(null)
  const hasVoyage = exp.id === VOYAGE_LAB
  // Null until the learner picks a version themselves.
  const [picked, setPicked] = useState<'voyage' | 'simple' | null>(null)
  useEffect(() => {
    let live = true
    // Both versions share one saved attempt, so switching reads it again.
    setLoaded(null)
    void Promise.all([loadExperimentSession(profileId, def), hasVoyage ? loadVoyage(profileId, def) : null]).then(([result, voyage]) => {
      if (live) setLoaded({ ...result, voyage })
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exp.id, profileId, picked])
  if (!loaded) {
    return (
      <main className="experiment-screen">
        <p role="status">{strings.lab.loading}</p>
      </main>
    )
  }
  const frame = <LabFrame exp={exp} def={def} profileId={profileId} initial={loaded.state} damaged={loaded.damaged} />
  if (!hasVoyage) return frame
  // Work begun in the lab frame, with no voyage yet, resumes where it was left.
  const begun = loaded.state.phase !== 'setup' || loaded.state.checkpoints.length > 0
  if (picked === 'simple' || (picked === null && loaded.voyage === null && begun)) {
    return (
      <>
        <p className="experiment-switch">
          <button type="button" className="labframe-step" onClick={() => setPicked('voyage')}>
            {voyageText.play}
          </button>
        </p>
        {frame}
      </>
    )
  }
  return (
    <Suspense fallback={<main className="experiment-screen"><p role="status">{strings.lab.loading}</p></main>}>
      <VoyageGame def={def} profileId={profileId} session={loaded.state} record={loaded.voyage} onSimple={() => setPicked('simple')} />
    </Suspense>
  )
}
