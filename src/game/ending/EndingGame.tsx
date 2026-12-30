// The summer ending: what the learner did, ten jobs, and a goodbye. It reads
// saved work and changes nothing, so it can be opened again at any time.
import { useEffect, useRef, useState } from 'react'
import { routeHref, tasksHref } from '../../app/router'
import { useSound } from '../../audio/useSound'
import { endingText as t, jobs, summerLabs } from '../../content/ending'
import type { Summer } from '../../data/ending'
import { Speaker } from '../voyage/Speaker'
import { Stage, useStageLayout } from '../voyage/Stage'
import { ENDING_LAYOUTS } from './endingLayout'
import '../voyage/voyage.css'
import './ending.css'

const BYE = jobs.length + 1

export function EndingGame({ summer, profileId }: { summer: Summer; profileId: string }) {
  /** 0 is the welcome, then one page for each job, then the goodbye. */
  const [page, setPage] = useState(0)
  const { play } = useSound()
  const layout = ENDING_LAYOUTS[useStageLayout().id === 'wide' ? 'wide' : 'tall']
  const headRef = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    headRef.current?.focus()
  }, [page])
  const go = (to: number) => {
    play(to === BYE ? 'chime' : 'click')
    setPage(to)
  }
  const job = jobs[page - 1] ?? null
  const near = job ? job.from.map((f) => f.lab - 1) : []
  const lead = job ? summerLabs[near[0]!]! : summerLabs[page === 0 ? 0 : 5]!
  const home = profileId === 'explore' ? routeHref('explore') : tasksHref(profileId)

  return (
    <main className="voyage ending" data-page={page}>
      <header className="voyage-hud">
        <div className="voyage-title">
          <h1 tabIndex={-1}><span>{t.lab}</span> {t.title}</h1>
        </div>
        <dl className="voyage-meters is-three">
          <div>
            <dt>{t.points}</dt>
            <dd>{summer.points.toLocaleString('en-GB')}</dd>
          </div>
          <div>
            <dt>{t.stars}</dt>
            <dd>{t.starsOf(summer.stars, summerLabs.length * 3)}</dd>
          </div>
          {summer.budget !== null && (
            <div>
              <dt>{t.budget}</dt>
              <dd>{t.money(summer.budget)}</dd>
            </div>
          )}
        </dl>
      </header>
      <Stage layout={layout} spots={[]} spotsLabel="" loading={t.loading} noGraphics={t.noGraphics} view={{ scene: 'ending', job: job?.id ?? null, near }} />
      <section className="voyage-talk" aria-labelledby="voyage-talk-title">
        <div className="voyage-speaker">
          <Speaker who={lead.who} mood="happy" />
          <span aria-hidden="true">Engineer {lead.engineer}</span>
        </div>
        <div className="voyage-words">
          {job ? (
            <>
              <p className="voyage-count">{t.jobCount(page, jobs.length)}</p>
              <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{job.title}</h2>
              <dl className="ending-job">
                <div>
                  <dt>{t.sector}</dt>
                  <dd>{job.sector}</dd>
                </div>
                <div>
                  <dt>{t.does}</dt>
                  <dd>{job.does}</dd>
                </div>
                <div>
                  <dt>{t.from}</dt>
                  {job.from.map((f) => <dd key={f.lab}><strong>{t.fromLab(f.lab, summerLabs[f.lab - 1]!.engineer)}:</strong> {f.text}</dd>)}
                </div>
              </dl>
              <div className="voyage-row">
                <button type="button" className="voyage-alt" onClick={() => go(page - 1)}>{t.back}</button>
                <button type="button" className="voyage-go" onClick={() => go(page + 1)}>{page === jobs.length ? t.toBye : t.next}</button>
              </div>
            </>
          ) : page === 0 ? (
            <>
              <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{t.welcomeTitle}</h2>
              <p>{t.welcome}</p>
              <table className="ending-table">
                <thead><tr><th scope="col">{t.tableLab}</th><th scope="col">{t.tableWith}</th><th scope="col">{t.tableBest}</th></tr></thead>
                <tbody>
                  {summerLabs.map((l, i) => {
                    const best = summer.best[i]
                    return (
                      <tr key={l.experimentId}>
                        <th scope="row">{i + 1}. {l.name}</th>
                        <td>{l.engineer}</td>
                        <td>{best ? t.best(best.points, best.stars) : t.labDone}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="voyage-row">
                <button type="button" className="voyage-go" onClick={() => go(1)}>{t.toJobs}</button>
              </div>
            </>
          ) : (
            <>
              <h2 id="voyage-talk-title" ref={headRef} tabIndex={-1}>{t.byeTitle}</h2>
              <p>{t.bye}</p>
              <p>{t.byeRoutes}</p>
              <p><strong>{t.byeFrom}</strong></p>
              <div className="voyage-row">
                <a className="voyage-go" href={home}>{t.toTown}</a>
                <button type="button" className="voyage-alt" onClick={() => go(1)}>{t.again}</button>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
