// Optional Exp1 application activity: stop corrosion by breaking one part of
// the ACME cell. Practice only: it writes no evidence and no completion.
import { useId, useState } from 'react'
import {
  acmeDefences,
  acmeLegs,
  acmeScenarios,
  compareText as c,
  type AcmeDefence,
  type AcmeLeg,
} from '../../content/exp1Compare'
import './fourCup.css'

const PLACES: Record<AcmeLeg, [number, number]> = { M: [190, 8], A: [6, 98], C: [374, 98], E: [190, 188] }

function CellDiagram({ broken }: { broken: AcmeLeg | null }) {
  const label = `${broken ? c.cellOff : c.cellOn}. ${(Object.keys(acmeLegs) as AcmeLeg[])
    .map((l) => `${acmeLegs[l].name}: ${broken === l ? acmeLegs[l].off : acmeLegs[l].on}`)
    .join('. ')}.`
  return (
    <svg viewBox="0 0 560 256" role="img" aria-label={label} className="acme-cell">
      <rect x="96" y="38" width="368" height="180" rx="22" className={`acme-loop${broken ? ' is-broken' : ''}`} />
      <text x="280" y="134" textAnchor="middle" className="acme-state">
        {broken ? c.cellOff : c.cellOn}
      </text>
      {(Object.keys(PLACES) as AcmeLeg[]).map((l) => {
        const [x, y] = PLACES[l]
        const off = broken === l
        return (
          <g key={l} className={off ? 'acme-leg is-broken' : 'acme-leg'}>
            <rect x={x} y={y} width="180" height="60" rx="10" />
            <text x={x + 90} y={y + 25} textAnchor="middle" className="acme-leg-name">
              {l} · {acmeLegs[l].name}
            </text>
            <text x={x + 90} y={y + 46} textAnchor="middle">
              {off ? `✓ ${acmeLegs[l].off}` : acmeLegs[l].on}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function BreakAcme({ won, onWin }: { won: readonly string[]; onWin: (id: string) => void }) {
  const uid = useId().replace(/:/g, '')
  const [index, setIndex] = useState(0)
  const [tried, setTried] = useState<AcmeDefence | null>(null)
  const scenario = acmeScenarios[index]!
  const works = tried !== null && tried.worksIn.includes(scenario.id)
  const go = (i: number) => {
    setIndex(i)
    setTried(null)
  }
  const use = (d: AcmeDefence) => {
    setTried(d)
    if (d.worksIn.includes(scenario.id)) onWin(scenario.id)
  }
  return (
    <section className="labframe-panel acme" aria-labelledby={`${uid}-acme`}>
      <h2 id={`${uid}-acme`}>{c.acmeTitle}</h2>
      <p className="labframe-panel-hint">{c.acmeIntro}</p>
      <p className="acme-review">{c.acmeReview}</p>
      <ol className="fourcup-clock">
        {acmeScenarios.map((s, i) => (
          <li key={s.id}>
            <button type="button" className="is-reached" aria-current={i === index ? 'step' : undefined} onClick={() => go(i)}>
              {won.includes(s.id) ? '✓ ' : ''}
              {s.title}
            </button>
          </li>
        ))}
      </ol>
      <div className="acme-columns">
        <div>
          <p>{scenario.story}</p>
          <CellDiagram broken={works ? tried.leg : null} />
          <p>
            <strong>{c.target}:</strong> {scenario.target}
          </p>
          <p>
            <strong>{c.hint}:</strong> {scenario.hint}
          </p>
        </div>
        <div>
          <h3>{c.pickDefence}</h3>
          <div className="acme-tools">
            {acmeDefences.map((d) => (
              <button key={d.id} type="button" className="fourcup-reagent" aria-pressed={tried?.id === d.id} onClick={() => use(d)}>
                <span>
                  {d.name}
                  <small>{d.note}</small>
                </span>
              </button>
            ))}
          </div>
          <div role="status">
            {tried && (
              <p className={`acme-result${works ? ' is-ok' : ''}`}>
                <strong>{works ? c.stopped : c.active}.</strong> {works ? tried.win : tried.fail}
              </p>
            )}
            {won.length === acmeScenarios.length && <p>{c.allDone}</p>}
          </div>
          {works && index < acmeScenarios.length - 1 && (
            <button type="button" className="labframe-primary" onClick={() => go(index + 1)}>
              {c.next}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
