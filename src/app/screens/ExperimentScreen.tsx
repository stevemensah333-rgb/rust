// The experiment lab route (#/experiment/<id>): looks up the catalogue entry
// and its session definition, loads the saved session for the profile, and
// hands it to the shared lab frame. Unknown ids get an honest not-found page
// (all six official experiments have definitions, so a miss means a bad link).
import { lazy, Suspense, useEffect, useState } from 'react'
import { experiments, type Experiment } from '../../content/experiments'
import { experimentDefFor } from '../../content/experimentDefs'
import { strings } from '../../content/strings'
import { voyageText } from '../../content/exp1Voyage'
import { foundryText } from '../../content/exp2Foundry'
import { bayText } from '../../content/exp3Bay'
import { marketText } from '../../content/exp4Market'
import { studioText } from '../../content/exp5Studio'
import { platingText } from '../../content/exp6Plating'
import { loadPlating } from '../../data/platings'
import { loadStudio } from '../../data/studios'
import { loadMarket } from '../../data/markets'
import { loadBay } from '../../data/bays'
import { loadFoundry } from '../../data/foundries'
import { loadVoyage } from '../../data/voyages'
import type { BayRecord } from '../../game/bay/bayModel'
import type { FoundryRecord } from '../../game/foundry/foundryModel'
import type { MarketRecord } from '../../game/market/marketModel'
import type { StudioRecord } from '../../game/studio/studioModel'
import type { PlatingRecord } from '../../game/plating/platingModel'
import type { VoyageRecord } from '../../game/voyage/voyageModel'
import { loadExperimentSession } from '../../data/experimentSessions'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ExperimentSessionState } from '../../sim/experiment'
import { LabFrame } from '../../ui/labframe/LabFrame'
import { routeHref } from '../router'
import './experiment-screen.css'

// All six experiments open as games; their code loads only when it is needed.
const VoyageGame = lazy(() => import('../../game/voyage/VoyageGame').then((m) => ({ default: m.VoyageGame })))
const FoundryGame = lazy(() => import('../../game/foundry/FoundryGame').then((m) => ({ default: m.FoundryGame })))
const BayGame = lazy(() => import('../../game/bay/BayGame').then((m) => ({ default: m.BayGame })))
const MarketGame = lazy(() => import('../../game/market/MarketGame').then((m) => ({ default: m.MarketGame })))
const StudioGame = lazy(() => import('../../game/studio/StudioGame').then((m) => ({ default: m.StudioGame })))
const PlatingGame = lazy(() => import('../../game/plating/PlatingGame').then((m) => ({ default: m.PlatingGame })))
const VOYAGE_LAB = 'corrosion-exposure'
const FOUNDRY_LAB = 'mr-copper-miss-sulfate'
const BAY_LAB = 'fruit-juice-objective'
const MARKET_LAB = 'poly-coat'
const STUDIO_LAB = 'quick-silver'
const PLATING_LAB = 'silver-pennies'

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
  const [loaded, setLoaded] = useState<{ state: ExperimentSessionState; damaged: boolean; voyage: VoyageRecord | null; foundry: FoundryRecord | null; bay: BayRecord | null; market: MarketRecord | null; studio: StudioRecord | null; plating: PlatingRecord | null } | null>(null)
  const hasVoyage = exp.id === VOYAGE_LAB
  const hasFoundry = exp.id === FOUNDRY_LAB
  const hasBay = exp.id === BAY_LAB
  const hasMarket = exp.id === MARKET_LAB
  const hasStudio = exp.id === STUDIO_LAB
  const hasPlating = exp.id === PLATING_LAB
  // Null until the learner picks a version themselves.
  const [picked, setPicked] = useState<'game' | 'simple' | null>(null)
  useEffect(() => {
    let live = true
    // Both versions share one saved attempt, so switching reads it again.
    setLoaded(null)
    void Promise.all([loadExperimentSession(profileId, def), hasVoyage ? loadVoyage(profileId, def) : null, hasFoundry ? loadFoundry(profileId, def) : null, hasBay ? loadBay(profileId, def) : null, hasMarket ? loadMarket(profileId, def) : null, hasStudio ? loadStudio(profileId, def) : null, hasPlating ? loadPlating(profileId, def) : null]).then(([result, voyage, foundry, bay, market, studio, plating]) => {
      if (live) setLoaded({ ...result, voyage, foundry, bay, market, studio, plating })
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
  if (!hasVoyage && !hasFoundry && !hasBay && !hasMarket && !hasStudio && !hasPlating) return frame
  // Experiment 1 work begun in the lab frame, with no voyage yet, resumes there.
  // Experiments 2 to 6 always open the game: a save they cannot read must never leave a
  // learner on the plain version. Lab evidence is kept either way.
  const begun = loaded.state.phase !== 'setup' || loaded.state.checkpoints.length > 0
  if (picked === 'simple' || (picked === null && hasVoyage && loaded.voyage === null && begun)) {
    return (
      <>
        <p className="experiment-switch">
          <button type="button" className="labframe-step" onClick={() => setPicked('game')}>
            {hasPlating ? platingText.play : hasStudio ? studioText.play : hasMarket ? marketText.play : hasBay ? bayText.play : hasFoundry ? foundryText.play : voyageText.play}
          </button>
        </p>
        {frame}
      </>
    )
  }
  return (
    <Suspense fallback={<main className="experiment-screen"><p role="status">{strings.lab.loading}</p></main>}>
      {hasPlating ? (
        <PlatingGame
          def={def}
          profileId={profileId}
          session={loaded.state}
          record={loaded.plating}
          onSimple={() => setPicked('simple')}
          simpleLabel={voyageText.simple}
          simpleHint={voyageText.simpleHint}
        />
      ) : hasStudio ? (
        <StudioGame
          def={def}
          profileId={profileId}
          session={loaded.state}
          record={loaded.studio}
          onSimple={() => setPicked('simple')}
          simpleLabel={voyageText.simple}
          simpleHint={voyageText.simpleHint}
        />
      ) : hasMarket ? (
        <MarketGame
          def={def}
          profileId={profileId}
          session={loaded.state}
          record={loaded.market}
          onSimple={() => setPicked('simple')}
          simpleLabel={voyageText.simple}
          simpleHint={voyageText.simpleHint}
        />
      ) : hasBay ? (
        <BayGame
          def={def}
          profileId={profileId}
          session={loaded.state}
          record={loaded.bay}
          onSimple={() => setPicked('simple')}
          simpleLabel={voyageText.simple}
          simpleHint={voyageText.simpleHint}
        />
      ) : hasFoundry ? (
        <FoundryGame
          def={def}
          profileId={profileId}
          session={loaded.state}
          record={loaded.foundry}
          onSimple={() => setPicked('simple')}
          simpleLabel={voyageText.simple}
          simpleHint={voyageText.simpleHint}
        />
      ) : (
        <VoyageGame def={def} profileId={profileId} session={loaded.state} record={loaded.voyage} onSimple={() => setPicked('simple')} />
      )}
    </Suspense>
  )
}
