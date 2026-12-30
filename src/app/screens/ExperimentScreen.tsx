// The experiment lab route (#/experiment/<id>): looks up the catalogue entry
// and its session definition, loads the saved session for the profile, and
// opens its game. Unknown ids get an honest not-found page
// (all six official experiments have definitions, so a miss means a bad link).
import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { experiments, type Experiment } from '../../content/experiments'
import { experimentDefFor } from '../../content/experimentDefs'
import { strings } from '../../content/strings'
import { loadExperimentSession } from '../../data/experimentSessions'
import { EXPLORE_PROFILE_ID } from '../../data/records'
import type { ExperimentDefinition } from '../../content/types'
import type { ExperimentSessionState } from '../../sim/experiment'
import type { VoyageRecord } from '../../game/voyage/voyageModel'
import type { FoundryRecord } from '../../game/foundry/foundryModel'
import type { BayRecord } from '../../game/bay/bayModel'
import type { MarketRecord } from '../../game/market/marketModel'
import type { StudioRecord } from '../../game/studio/studioModel'
import type { PlatingRecord } from '../../game/plating/platingModel'
import { hintsAllowed } from '../../data/classHints'
import { HintsContext } from '../../game/hints'
import { routeHref } from '../router'
import './experiment-screen.css'

interface GameProps {
  def: ExperimentDefinition
  profileId: string
  session: ExperimentSessionState
}

/** A game with its own saved record read first. A record it cannot read starts a new game; lab evidence is kept either way. */
async function gameWith<R>(
  game: Promise<ComponentType<GameProps & { record: R | null }>>,
  load: Promise<(profileId: string, def: ExperimentDefinition) => Promise<R | null>>,
): Promise<{ default: ComponentType<GameProps> }> {
  const [Game, read] = await Promise.all([game, load])
  function WithRecord(props: GameProps) {
    const [saved, setSaved] = useState<{ record: R | null } | null>(null)
    useEffect(() => {
      let live = true
      void read(props.profileId, props.def).then((record) => live && setSaved({ record }))
      return () => {
        live = false
      }
    }, [props.profileId, props.def])
    return saved ? <Game {...props} record={saved.record} /> : <Loading />
  }
  return { default: WithRecord }
}

const Loading = () => (
  <main className="experiment-screen">
    <p role="status">{strings.lab.loading}</p>
  </main>
)

// All six experiments open as games; each one's code loads only when it is needed.
const GAMES: Readonly<Record<string, ComponentType<GameProps>>> = {
  'corrosion-exposure': lazy(() => gameWith<VoyageRecord>(import('../../game/voyage/VoyageGame').then((m) => m.VoyageGame), import('../../data/voyages').then((m) => m.loadVoyage))),
  'mr-copper-miss-sulfate': lazy(() => gameWith<FoundryRecord>(import('../../game/foundry/FoundryGame').then((m) => m.FoundryGame), import('../../data/foundries').then((m) => m.loadFoundry))),
  'fruit-juice-objective': lazy(() => gameWith<BayRecord>(import('../../game/bay/BayGame').then((m) => m.BayGame), import('../../data/bays').then((m) => m.loadBay))),
  'poly-coat': lazy(() => gameWith<MarketRecord>(import('../../game/market/MarketGame').then((m) => m.MarketGame), import('../../data/markets').then((m) => m.loadMarket))),
  'quick-silver': lazy(() => gameWith<StudioRecord>(import('../../game/studio/StudioGame').then((m) => m.StudioGame), import('../../data/studios').then((m) => m.loadStudio))),
  'silver-pennies': lazy(() => gameWith<PlatingRecord>(import('../../game/plating/PlatingGame').then((m) => m.PlatingGame), import('../../data/platings').then((m) => m.loadPlating))),
}

export function ExperimentScreen({ experimentId, profileId = EXPLORE_PROFILE_ID }: { experimentId: string; profileId?: string }) {
  const exp = experiments.find((e) => e.id === experimentId)
  const def = experimentDefFor(experimentId)
  const Game = GAMES[experimentId]
  if (!exp || !def || !Game) {
    return (
      <main className="experiment-screen">
        <h1>{strings.lab.notFound}</h1>
        <p>
          <a className="back-link" href={routeHref('home')}>{strings.lab.leave}</a>
        </p>
      </main>
    )
  }
  return <LoadedExperiment key={`${exp.id}:${profileId}`} exp={exp} Game={Game} profileId={profileId} />
}

function LoadedExperiment({ exp, Game, profileId }: { exp: Experiment; Game: ComponentType<GameProps>; profileId: string }) {
  const def = experimentDefFor(exp.id)!
  const [session, setSession] = useState<ExperimentSessionState | null>(null)
  const [hints, setHints] = useState(true)
  useEffect(() => {
    let live = true
    void Promise.all([loadExperimentSession(profileId, def), hintsAllowed(profileId)]).then(([result, allowed]) => {
      if (!live) return
      setHints(allowed)
      setSession(result.state)
    })
    return () => {
      live = false
    }
  }, [def, profileId])
  // A lab opened before any hub visit records what this learner had already
  // earned (silently), so what they earn here is announced back in the hub (V3.2 G04).
  useEffect(() => {
    void import('../../data/announcements').then((m) => m.seedAnnouncements(profileId))
  }, [profileId])
  if (!session) return <Loading />
  return (
    <HintsContext value={hints}>
      <Suspense fallback={<Loading />}>
        <Game def={def} profileId={profileId} session={session} />
      </Suspense>
    </HintsContext>
  )
}
