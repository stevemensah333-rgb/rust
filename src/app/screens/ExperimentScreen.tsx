// The experiment lab route (#/experiment/<id>): looks up the catalogue entry
// and its session definition, loads the saved session for the profile, and
// hands it to the shared lab frame. Unknown ids get an honest not-found page
// (all six official experiments have definitions, so a miss means a bad link).
import { useEffect, useState } from 'react'
import { experiments, type Experiment } from '../../content/experiments'
import { experimentDefFor } from '../../content/experimentDefs'
import { strings } from '../../content/strings'
import { loadExperimentSession } from '../../data/experimentSessions'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ExperimentSessionState } from '../../sim/experiment'
import { LabFrame } from '../../ui/labframe/LabFrame'
import { routeHref } from '../router'
import './experiment-screen.css'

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
  const [loaded, setLoaded] = useState<{ state: ExperimentSessionState; damaged: boolean } | null>(null)
  useEffect(() => {
    let live = true
    void loadExperimentSession(profileId, def).then((result) => {
      if (live) setLoaded(result)
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exp.id, profileId])
  // A lab opened before any hub visit records what this learner had already
  // earned (silently), so what they earn here is announced back in the hub (V3.2 G04).
  useEffect(() => {
    void import('../../data/announcements').then((m) => m.seedAnnouncements(profileId))
  }, [profileId])
  if (!loaded) {
    return (
      <main className="experiment-screen">
        <p role="status">{strings.lab.loading}</p>
      </main>
    )
  }
  return <LabFrame exp={exp} def={def} profileId={profileId} initial={loaded.state} damaged={loaded.damaged} />
}
