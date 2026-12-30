// V3.2 G03-G05: "Your expedition" in the Notebook. Rank and next milestone,
// official progress, each lab's two marks (Completed; Applied in town where
// the lab has a town decision) and the achievement collection with how to
// earn each one, with the points and stars from the six games beside them.
// Everything is read from the learner's saved evidence on
// every load (src/tasks/progression.ts); nothing here is stored or scored.
import { useEffect, useState } from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleIcon } from '@phosphor-icons/react/dist/csr/Circle'
import { achievements, type AchievementId } from '../../content/achievements'
import { experiments } from '../../content/experiments'
import { OFFICIAL_EXPERIMENT_IDS } from '../../content/investigations'
import { nextRankAfter, type RankDef } from '../../content/ranks'
import { strings } from '../../content/strings'
import type { Summer } from '../../data/ending'
import type { MarksByLab } from '../../tasks/progression'

const p = strings.progression
const h = strings.hub

export interface Expedition {
  marks: MarksByLab
  earned: ReadonlySet<AchievementId>
  rank: RankDef
  completed: number
  /** Best points and stars from the six games. */
  games: Pick<Summer, 'best' | 'points' | 'stars'>
}

export type ExpeditionState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; expedition: Expedition }

/** The learner's expedition, from their own evidence. Loaded lazily, like the shell's projection. */
function useExpedition(scope: string, refreshKey: string, enabled: boolean): ExpeditionState {
  const [state, setState] = useState<ExpeditionState>({ status: 'loading' })
  useEffect(() => {
    setState({ status: 'loading' })
    if (!enabled) return
    let live = true
    Promise.all([import('../../data/tasks'), import('../../tasks/progression'), import('../../data/ending')])
      .then(async ([data, progression, ending]) => {
        const [evidence, games] = await Promise.all([data.loadTaskEvidence(scope), ending.loadGameTotals(scope)])
        const marks = progression.marksFor(evidence)
        return {
          marks,
          earned: progression.achievementsFor(evidence),
          rank: progression.rankFor(evidence),
          completed: OFFICIAL_EXPERIMENT_IDS.filter((id) => marks[id].completed).length,
          games,
        }
      })
      .then((expedition) => live && setState({ status: 'ready', expedition }))
      .catch(() => live && setState({ status: 'failed' }))
    return () => {
      live = false
    }
  }, [scope, refreshKey, enabled])
  return state
}

function Mark({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="hub-mark" data-on={on || undefined}>
      {on ? <CheckCircleIcon aria-hidden="true" size={16} weight="fill" /> : <CircleIcon aria-hidden="true" size={16} weight="bold" />}
      {label}
    </span>
  )
}

export function ExpeditionBlock({ scope, refreshKey, enabled }: { scope: string; refreshKey: string; enabled: boolean }) {
  return <ExpeditionView state={useExpedition(scope, refreshKey, enabled)} />
}

/** The block for a given load state (exported for tests). */
export function ExpeditionView({ state }: { state: ExpeditionState }) {
  const total = OFFICIAL_EXPERIMENT_IDS.length

  return (
    <section className="hub-section hub-expedition" aria-labelledby="hub-expedition-title" data-testid="notebook-expedition">
      <h2 id="hub-expedition-title">{p.expeditionTitle}</h2>
      {state.status === 'loading' ? (
        <p className="coast-notice">{p.loading}</p>
      ) : state.status === 'failed' ? (
        <p className="coast-notice coast-notice--error">{p.expeditionFailed}</p>
      ) : (
        <ExpeditionBody expedition={state.expedition} total={total} />
      )}
    </section>
  )
}

function ExpeditionBody({ expedition, total }: { expedition: Expedition; total: number }) {
  const { marks, earned, rank, completed, games } = expedition
  const next = nextRankAfter(rank)
  return (
    <>
      <p className="hub-intro">{p.expeditionIntro}</p>
      <div className="hub-expedition-rank">
        <p className="hub-expedition-rank-name" data-testid="notebook-rank">
          <span className="hub-expedition-label">{p.rankLabel}</span> <strong>{rank.title}</strong>
        </p>
        <p className="hub-expedition-milestone">
          {rank.milestone} {next ? p.nextRank(next.title, next.minCompleted - completed) : p.topRank}
        </p>
        <p className="hub-expedition-progress">{strings.tasks.officialProgress(completed, total)}</p>
        <p className="hub-expedition-progress" data-testid="notebook-game-total">{p.gameTotal(games.points, games.stars, total * 3)}</p>
      </div>

      <h3 className="hub-notebook-sub">{p.marksTitle}</h3>
      <ul className="hub-marks">
        {OFFICIAL_EXPERIMENT_IDS.map((id, i) => {
          const m = marks[id]
          const best = games.best[i]
          const title = experiments.find((e) => e.id === id)?.title ?? id
          return (
            <li key={id} className="hub-marks-row" data-experiment={id}>
              <span className="hub-marks-lab">{h.labHeading(i + 1, title)}</span>
              <span className="hub-marks-set">
                <span className="hub-mark hub-mark-game">{best ? p.gameBest(best.points, best.stars) : p.gameNone}</span>
                <Mark on={m.completed} label={m.completed ? p.markCompleted : p.markNotCompleted} />
                {m.applied === null ? (
                  <span className="hub-mark hub-mark-none">{p.markNoApplication}</span>
                ) : (
                  <Mark on={m.applied} label={m.applied ? p.markApplied : p.markNotApplied} />
                )}
              </span>
            </li>
          )
        })}
      </ul>

      <h3 className="hub-notebook-sub">
        {p.achievementsTitle} <span className="hub-achievements-count">· {p.achievementsCount(earned.size, achievements.length)}</span>
      </h3>
      <ul className="hub-achievements">
        {[...achievements]
          .sort((a, b) => a.order - b.order)
          .map((a) => {
            const got = earned.has(a.id)
            return (
              <li key={a.id} className="hub-achievement" data-achievement={a.id} data-earned={got || undefined}>
                {got ? (
                  <CheckCircleIcon className="hub-achievement-icon" aria-hidden="true" size={20} weight="fill" />
                ) : (
                  <CircleIcon className="hub-achievement-icon" aria-hidden="true" size={20} weight="bold" />
                )}
                <span className="hub-achievement-text">
                  <strong>{a.title}</strong> <span className="hub-achievement-status">· {got ? p.earned : p.notEarned}</span>
                  <span className="hub-achievement-how">{a.howToEarn}</span>
                </span>
              </li>
            )
          })}
      </ul>
    </>
  )
}
